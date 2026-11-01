// MCP server exposing the edit validation as the `validate_edits` tool. The checks run
// in this process without a model; the tool result is the short report only.
// Registered in .mcp.json.

import { appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

import { validateEdits } from './validate.mts';

const WORKSPACE_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SERVER_NAME = 'validate-edits';
const SERVER_VERSION = '1.0.0';
const TOOL_NAME = 'validate_edits';
const TOOL_TITLE = 'Validate edits';
const TOOL_DESCRIPTION =
  'Validates the uncommitted changes: formats them with Nx, then runs the minimum ' +
  'typecheck, lint, unit tests and database specs the changes call for. Returns a ' +
  'short pass line, or only the failing diagnostics. Call it after editing files.';

const DEBUG_DESCRIPTION =
  'Writes progress to a log file and adds the command to follow it to the result, ' +
  'for clients that do not show progress while a tool runs.';
const PROGRESS_LOG = join(tmpdir(), 'validate-edits-progress.log');
const TAIL_COMMAND = `tail -f '${PROGRESS_LOG}'`;

function logProgress(message: string): void {
  appendFileSync(PROGRESS_LOG, `${new Date().toISOString()} ${message}\n`);
}

const server = new McpServer(
  { name: SERVER_NAME, version: SERVER_VERSION },
  { capabilities: { logging: {} } },
);

server.registerTool(
  TOOL_NAME,
  {
    title: TOOL_TITLE,
    description: TOOL_DESCRIPTION,
    inputSchema: { debug: z.boolean().optional().describe(DEBUG_DESCRIPTION) },
  },
  async ({ debug = false }, extra) => {
    // Progress goes to the user's client only; it is not part of the tool result
    const log = debug ? logProgress : () => undefined;
    let progress = 0;
    const progressToken = extra._meta?.progressToken;
    log(
      `${SERVER_NAME} started (client progress token: ${progressToken === undefined ? 'absent' : 'present'})`,
    );
    const { ok, report } = await validateEdits({
      root: WORKSPACE_ROOT,
      onProgress: (message) => {
        progress += 1;
        log(message);
        void server.sendLoggingMessage({ level: 'info', data: message });
        if (progressToken !== undefined) {
          void extra.sendNotification({
            method: 'notifications/progress',
            params: { progressToken, progress, message },
          });
        }
      },
    });
    const text = debug ? `${report}\nprogress log: ${TAIL_COMMAND}` : report;
    return { content: [{ type: 'text', text }], isError: !ok };
  },
);

await server.connect(new StdioServerTransport());
