import { spawn } from 'node:child_process';

export interface CommandOptions {
  cwd: string;
  timeoutMs: number;
  env?: NodeJS.ProcessEnv;
}

export interface CommandResult {
  code: number | null;
  output: string;
  timedOut: boolean;
}

const KILL_SIGNAL = 'SIGKILL';
const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;

/** Plain output: no colors, so that the parsers see the text as printed */
export const PLAIN_OUTPUT_ENV: NodeJS.ProcessEnv = {
  NO_COLOR: '1',
  FORCE_COLOR: '0',
};

export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, '');
}

/**
 * Runs a command to completion. The command leads its own process group, so a
 * timeout kills it together with everything it spawned (nx, vitest, ...).
 */
export function runCommand(
  command: string,
  args: string[],
  { cwd, timeoutMs, env }: CommandOptions,
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const chunks: string[] = [];
    let timedOut = false;
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...PLAIN_OUTPUT_ENV, ...env },
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      timedOut = true;
      if (child.pid !== undefined) {
        process.kill(-child.pid, KILL_SIGNAL);
      }
    }, timeoutMs);

    const collect = (chunk: Buffer): void => {
      chunks.push(chunk.toString());
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ code: null, output: error.message, timedOut });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, output: stripAnsi(chunks.join('')), timedOut });
    });
  });
}
