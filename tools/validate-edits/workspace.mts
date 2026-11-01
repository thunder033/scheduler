import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { runCommand } from './exec.mts';

export interface ProjectRef {
  name: string;
  /** Workspace-relative project directory */
  root: string;
}

const PROJECT_FILE = 'project.json';
const GIT_TIMEOUT_MS = 30_000;
const SHOW_PROJECTS_TIMEOUT_MS = 60_000;
const JSON_STRING_ARRAY_START_PATTERN = /\[\s*(?:"|\])/;
const CHANGED_TRACKED_ARGS = ['diff', '--name-only', 'HEAD'];
const CHANGED_UNTRACKED_ARGS = ['ls-files', '--others', '--exclude-standard'];

async function gitLines(root: string, args: string[]): Promise<string[]> {
  const { output } = await runCommand('git', args, {
    cwd: root,
    timeoutMs: GIT_TIMEOUT_MS,
  });
  return output.split('\n').filter((line) => line.length > 0);
}

/** Staged, unstaged and new files; deleted files are included */
export async function changedFiles(root: string): Promise<string[]> {
  const tracked = await gitLines(root, CHANGED_TRACKED_ARGS);
  const untracked = await gitLines(root, CHANGED_UNTRACKED_ARGS);
  return [...new Set([...tracked, ...untracked])].sort();
}

/** Finds the project owning a file: the nearest `project.json` above it */
export function createProjectResolver(
  root: string,
): (file: string) => ProjectRef | undefined {
  const cache = new Map<string, ProjectRef | undefined>();

  const resolveDirectory = (directory: string): ProjectRef | undefined => {
    if (cache.has(directory)) {
      return cache.get(directory);
    }
    let project: ProjectRef | undefined;
    if (existsSync(join(root, directory, PROJECT_FILE))) {
      const { name } = JSON.parse(
        readFileSync(join(root, directory, PROJECT_FILE), 'utf8'),
      ) as { name?: string };
      project = name ? { name, root: directory } : undefined;
    } else if (directory !== '.') {
      project = resolveDirectory(dirname(directory));
    }
    cache.set(directory, project);
    return project;
  };

  return (file) => resolveDirectory(dirname(file));
}

/** Names of the projects that define a target */
export async function projectsWithTarget(
  root: string,
  target: string,
): Promise<Set<string>> {
  const { output } = await runCommand(
    'npx',
    ['nx', 'show', 'projects', '--withTarget', target, '--json'],
    { cwd: root, timeoutMs: SHOW_PROJECTS_TIMEOUT_MS },
  );
  // Plugin warnings can precede the JSON and contain brackets of their own
  const start = output.search(JSON_STRING_ARRAY_START_PATTERN);
  const end = output.lastIndexOf(']');
  return new Set(
    start < 0 ? [] : (JSON.parse(output.slice(start, end + 1)) as string[]),
  );
}
