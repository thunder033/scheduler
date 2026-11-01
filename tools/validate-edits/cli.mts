// Runs the validation from a terminal: progress goes to stderr, the report to stdout.
// Usage: node tools/validate-edits/cli.mts

import { fileURLToPath } from 'node:url';

import { validateEdits } from './validate.mts';

const WORKSPACE_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const FAILURE_EXIT_CODE = 1;

const { ok, report } = await validateEdits({
  root: WORKSPACE_ROOT,
  onProgress: (message) => process.stderr.write(`${message}\n`),
});
process.stdout.write(`${report}\n`);
process.exitCode = ok ? 0 : FAILURE_EXIT_CODE;
