import { isAbsolute, relative } from 'node:path';

export interface Diagnostic {
  /** Path as printed by the tool, relative to the project root unless absolute */
  file: string;
  text: string;
}

/** The output of one Nx task, split out of a multi-project run */
export interface TaskOutput {
  project: string;
  output: string;
}

const TASK_HEADER_PATTERN = /^> nx run (?<project>[^:\s]+):(?<target>\S+)/;
const TS_ERROR_PATTERN =
  /^(?<file>.+?)\((?<line>\d+),(?<column>\d+)\): error (?<code>TS\d+): (?<message>.+)$/;
const LINT_FILE_PATTERN = /^(?<file>\/\S+|[\w@.-]+\/\S+|[\w@.-]+\.\w+)$/;
const LINT_PROBLEM_PATTERN =
  /^\s+(?<line>\d+):(?<column>\d+)\s+error\s+(?<message>.+?)(?:\s{2,}(?<rule>[\w@/-]+))?$/;
const TEST_FAIL_PATTERN = /^\s*FAIL\s+(?<title>.+?)\s*$/;
const TEST_SEPARATOR_PATTERN = /^\s*⎯+/;
const TEST_ERROR_PATTERN = /^\s*(?<message>\w*Error\b.*)$/;
const TEST_LOCATION_PATTERN = /^\s*❯\s+(?<location>\S+:\d+:\d+)\s*$/;
const TEST_TITLE_SEPARATOR = ' > ';
const DEPENDENCY_DIRECTORY = 'node_modules';
const FALLBACK_TAIL_LINES = 20;
const MAX_LINE_LENGTH = 300;
const NX_FOOTER_PATTERN =
  /^\s*(NX\s|Hint:|Failed tasks:|- [\w-]+:[\w:-]+$|Run duration|Critical path|Recoverable time|Warning: command)/;

/** Splits the combined output of an `nx run-many`/`affected` run per task */
export function splitTasks(output: string): TaskOutput[] {
  const tasks: { project: string; lines: string[] }[] = [];
  for (const line of output.split('\n')) {
    const header = TASK_HEADER_PATTERN.exec(line);
    if (header?.groups) {
      tasks.push({ project: header.groups['project'], lines: [] });
    }
    tasks.at(-1)?.lines.push(line);
  }
  return tasks.map(({ project, lines }) => ({
    project,
    output: lines.join('\n'),
  }));
}

export function parseTypecheck(output: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  for (const line of output.split('\n')) {
    const match = TS_ERROR_PATTERN.exec(line.trim());
    if (match?.groups) {
      const { file, line: row, column, code, message } = match.groups;
      diagnostics.push({
        file,
        text: `${file}:${row}:${column} ${code} ${message}`,
      });
    }
  }
  return diagnostics;
}

/** Reads ESLint's default (stylish) output: a path line, then indented problems */
export function parseLint(output: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  let file: string | undefined;
  for (const line of output.split('\n')) {
    const fileMatch = LINT_FILE_PATTERN.exec(line);
    if (fileMatch?.groups) {
      file = fileMatch.groups['file'];
      continue;
    }
    const problem = LINT_PROBLEM_PATTERN.exec(line);
    if (file && problem?.groups) {
      const { line: row, column, message, rule } = problem.groups;
      diagnostics.push({
        file,
        text: `${file}:${row}:${column} ${rule ?? 'error'} ${message}`,
      });
    }
  }
  return diagnostics;
}

interface TestFailure {
  title: string;
  message?: string;
  location?: string;
}

/** Reads vitest's default reporter: `FAIL file > test`, the error, then `❯ file:line:col` */
export function parseTests(output: string): Diagnostic[] {
  const failures = new Map<string, TestFailure>();
  let current: TestFailure | undefined;
  for (const line of output.split('\n')) {
    const fail = TEST_FAIL_PATTERN.exec(line);
    if (fail?.groups) {
      const title = fail.groups['title'];
      current = failures.get(title) ?? { title };
      failures.set(title, current);
      continue;
    }
    if (TEST_SEPARATOR_PATTERN.test(line)) {
      current = undefined;
      continue;
    }
    if (!current) {
      continue;
    }
    current.message ??= TEST_ERROR_PATTERN.exec(line)?.groups?.['message'];
    const location = TEST_LOCATION_PATTERN.exec(line)?.groups?.['location'];
    if (location && !location.includes(DEPENDENCY_DIRECTORY)) {
      current.location ??= location;
    }
  }
  return [...failures.values()].map(({ title, message, location }) => {
    const [file, ...names] = title.split(TEST_TITLE_SEPARATOR);
    const testName = names.join(TEST_TITLE_SEPARATOR);
    return {
      file,
      text: `${location ?? file} "${testName}": ${message ?? 'failed'}`,
    };
  });
}

/** The last meaningful lines of an output, for failures the parsers could not read */
export function tailLines(
  output: string,
  count = FALLBACK_TAIL_LINES,
): string[] {
  return output
    .split('\n')
    .filter(
      (line) =>
        line.trim().length > 0 &&
        !line.includes(DEPENDENCY_DIRECTORY) &&
        !NX_FOOTER_PATTERN.test(line),
    )
    .map((line) =>
      line.length > MAX_LINE_LENGTH
        ? `${line.slice(0, MAX_LINE_LENGTH)}…`
        : line,
    )
    .slice(-count);
}

/** Paths in diagnostics are made relative to the workspace root where possible */
export function toWorkspacePath(
  workspaceRoot: string,
  projectRoot: string | undefined,
  file: string,
): string {
  if (isAbsolute(file)) {
    return relative(workspaceRoot, file);
  }
  return projectRoot ? `${projectRoot}/${file}` : file;
}
