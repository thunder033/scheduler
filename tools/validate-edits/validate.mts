import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, relative } from 'node:path';

import { runCommand, type CommandResult } from './exec.mts';
import {
  parseLint,
  parseTests,
  parseTypecheck,
  splitTasks,
  tailLines,
  toWorkspacePath,
  type Diagnostic,
} from './parse.mts';
import { hasChecks, planChecks, type Plan } from './plan.mts';
import {
  changedFiles,
  createProjectResolver,
  projectsWithTarget,
} from './workspace.mts';

export interface ValidateOptions {
  root: string;
  /** Receives a one-line progress label before each command */
  onProgress?: (message: string) => void;
}

export interface ValidateResult {
  ok: boolean;
  report: string;
}

type Step = 'format' | 'typecheck' | 'lint' | 'test';

interface Failure {
  step: Step;
  project: string;
  lines: string[];
}

const PROGRESS_PREFIX = 'validate-edits';
const FORMAT_TIMEOUT_MS = 120_000;
const CHECK_TIMEOUT_MS = 300_000;
const DOCKER_INFO_TIMEOUT_MS = 30_000;
const DOCKER_UP_TIMEOUT_MS = 120_000;
const MS_PER_SECOND = 1000;
const MAX_LINES_PER_BLOCK = 20;
const DOC_PATTERN = /\.md$/;
const DATABASE_SPEC_PROJECT = 'scheduler-api-auth';
const DOCKER_DESKTOP_BIN = join(homedir(), '.docker', 'bin');
const NO_TUI = '--no-tui';
const WORKSPACE_PROJECT = 'workspace';

const PARSERS: Record<Exclude<Step, 'format'>, (o: string) => Diagnostic[]> = {
  typecheck: parseTypecheck,
  lint: parseLint,
  test: parseTests,
};

function hashFile(path: string): string {
  return createHash('sha1').update(readFileSync(path)).digest('hex');
}

export async function validateEdits({
  root,
  onProgress = () => undefined,
}: ValidateOptions): Promise<ValidateResult> {
  const files = await changedFiles(root);
  if (files.length === 0) {
    return { ok: true, report: '✓ nothing to validate' };
  }

  const resolveProject = createProjectResolver(root);
  const projectRoots = new Map<string, string>();
  const projectOf = (file: string): string | undefined => {
    const project = resolveProject(file);
    if (project) {
      projectRoots.set(project.name, project.root);
    }
    return project?.name;
  };
  const [typecheckable, lintable] = await Promise.all([
    projectsWithTarget(root, 'typecheck'),
    projectsWithTarget(root, 'lint'),
  ]);
  const plan = planChecks({
    files,
    projectOf,
    specExists: (file) => existsSync(join(root, file)),
    typecheckable,
    lintable,
  });

  const steps: Step[] = ['format'];
  if (plan.affected || plan.typecheckProjects.length > 0) {
    steps.push('typecheck');
  }
  if (plan.affected || plan.lintProjects.length > 0) {
    steps.push('lint');
  }
  if (plan.unitTests.length > 0 || plan.testDb) {
    steps.push('test');
  }
  const announce = (step: Step, detail: string): void =>
    onProgress(
      `${PROGRESS_PREFIX} [${steps.indexOf(step) + 1}/${steps.length}] ${step}: ${detail}`,
    );

  const notes: string[] = [];
  const failures: Failure[] = [];
  const ran: Step[] = [];

  // Format first, so the checks see the final file contents
  const existing = files.filter((file) => existsSync(join(root, file)));
  const before = new Map(
    existing.map((file) => [file, hashFile(join(root, file))]),
  );
  announce('format', `${existing.length} files`);
  const formatted = await runCommand(
    'npx',
    ['nx', 'format:write', `--files=${existing.join(',')}`, NO_TUI],
    { cwd: root, timeoutMs: FORMAT_TIMEOUT_MS },
  );
  if (formatted.code !== 0) {
    failures.push({
      step: 'format',
      project: WORKSPACE_PROJECT,
      lines: timeoutLines(formatted) ?? tailLines(formatted.output),
    });
    return finish(failures, notes, steps, ran, plan);
  }
  ran.push('format');
  const reformatted = existing.filter(
    (file) => hashFile(join(root, file)) !== before.get(file),
  );
  if (reformatted.length > 0) {
    notes.push(`formatted: ${reformatted.join(', ')}`);
  }

  if (!hasChecks(plan)) {
    const docsOnly = files.every((file) => DOC_PATTERN.test(file));
    notes.unshift(
      docsOnly
        ? '✓ formatted, docs only, no checks'
        : '✓ formatted, no checks needed for these files',
    );
    return { ok: true, report: notes.join('\n') };
  }

  const collect = (
    step: Exclude<Step, 'format'>,
    result: CommandResult,
    fallbackProject: string,
  ): Failure[] => {
    if (result.code === 0) {
      return [];
    }
    const timeout = timeoutLines(result);
    if (timeout) {
      return [{ step, project: fallbackProject, lines: timeout }];
    }
    const tasks = splitTasks(result.output);
    const sources = tasks.length
      ? tasks
      : [{ project: fallbackProject, output: result.output }];
    const found = sources.flatMap(({ project, output }) => {
      const lines = PARSERS[step](output).map((diagnostic) =>
        locate(root, projectRoots.get(project), diagnostic),
      );
      return lines.length > 0 ? [{ step, project, lines }] : [];
    });
    return found.length > 0
      ? found
      : [{ step, project: fallbackProject, lines: tailLines(result.output) }];
  };

  const runTarget = async (target: 'typecheck' | 'lint'): Promise<void> => {
    const projects =
      target === 'typecheck' ? plan.typecheckProjects : plan.lintProjects;
    announce(target, plan.affected ? 'affected projects' : projects.join(', '));
    const args = plan.affected
      ? ['nx', 'affected', '-t', target, NO_TUI]
      : ['nx', 'run-many', '-t', target, '-p', projects.join(','), NO_TUI];
    const result = await runCommand('npx', args, {
      cwd: root,
      timeoutMs: CHECK_TIMEOUT_MS,
    });
    ran.push(target);
    failures.push(...collect(target, result, projects.join(', ')));
  };

  if (steps.includes('typecheck')) {
    await runTarget('typecheck');
  }
  if (failures.length === 0 && steps.includes('lint')) {
    await runTarget('lint');
  }

  if (failures.length === 0 && steps.includes('test')) {
    // Every project runs, so that all failures are reported together
    for (const { project, specs } of plan.unitTests) {
      announce(
        'test',
        `${project}${specs.length > 0 ? ` (${specs.length} specs)` : ''}`,
      );
      const args = ['nx', 'test', project, NO_TUI];
      if (specs.length > 0) {
        // vitest runs from the project root and matches filters against paths in it
        const projectRoot = projectRoots.get(project) ?? '.';
        args.push('--', ...specs.map((spec) => relative(projectRoot, spec)));
      }
      const result = await runCommand('npx', args, {
        cwd: root,
        timeoutMs: CHECK_TIMEOUT_MS,
      });
      failures.push(...collect('test', result, project));
    }
    if (plan.unitTests.length > 0) {
      ran.push('test');
    }
    if (plan.testDb) {
      const database = await runDatabaseSpecs(root, announce, collect);
      failures.push(...database.failures);
      if (database.note) {
        notes.push(database.note);
      } else if (!ran.includes('test')) {
        ran.push('test');
      }
    }
  }

  return finish(failures, notes, steps, ran, plan);
}

/** Runs the `scheduler-api-auth` database specs against the compose Postgres */
async function runDatabaseSpecs(
  root: string,
  announce: (step: Step, detail: string) => void,
  collect: (
    step: Exclude<Step, 'format'>,
    result: CommandResult,
    fallbackProject: string,
  ) => Failure[],
): Promise<{ failures: Failure[]; note?: string }> {
  // Docker Desktop installs the CLI outside the default PATH on some setups
  const env = {
    PATH: [DOCKER_DESKTOP_BIN, process.env['PATH']].join(delimiter),
  };
  announce('test', 'docker info');
  const info = await runCommand('docker', ['info'], {
    cwd: root,
    timeoutMs: DOCKER_INFO_TIMEOUT_MS,
    env,
  });
  if (info.code !== 0) {
    return {
      failures: [],
      note: '⚠ test-db skipped: docker is not available',
    };
  }

  announce('test', 'starting postgres');
  const up = await runCommand(
    'docker',
    ['compose', 'up', '-d', '--wait', 'postgres'],
    { cwd: root, timeoutMs: DOCKER_UP_TIMEOUT_MS, env },
  );
  if (up.code !== 0) {
    return {
      failures: [
        {
          step: 'test',
          project: DATABASE_SPEC_PROJECT,
          lines: timeoutLines(up) ?? tailLines(up.output),
        },
      ],
    };
  }

  announce('test', `${DATABASE_SPEC_PROJECT} test-db`);
  const result = await runCommand(
    'npx',
    ['nx', 'test-db', DATABASE_SPEC_PROJECT, NO_TUI],
    { cwd: root, timeoutMs: CHECK_TIMEOUT_MS, env },
  );
  return { failures: collect('test', result, DATABASE_SPEC_PROJECT) };
}

function timeoutLines(result: CommandResult): string[] | undefined {
  return result.timedOut
    ? [`timed out after ${CHECK_TIMEOUT_MS / MS_PER_SECOND}s`]
    : undefined;
}

/** Rewrites the path a tool printed (project-relative or absolute) to a workspace path */
function locate(
  root: string,
  projectRoot: string | undefined,
  { file, text }: Diagnostic,
): string {
  return text.startsWith(file)
    ? toWorkspacePath(root, projectRoot, file) + text.slice(file.length)
    : text;
}

function finish(
  failures: Failure[],
  notes: string[],
  steps: Step[],
  ran: Step[],
  plan: Plan,
): ValidateResult {
  if (failures.length === 0) {
    const projects = [
      ...new Set([
        ...plan.typecheckProjects,
        ...plan.lintProjects,
        ...plan.unitTests.map(({ project }) => project),
      ]),
    ].sort();
    const scope = plan.affected ? 'affected projects' : projects.join(', ');
    return {
      ok: true,
      report: [`✓ ${ran.join(', ')} passed (${scope})`, ...notes].join('\n'),
    };
  }

  const failedSteps = [...new Set(failures.map(({ step }) => step))];
  // Capped per project, so that one noisy project cannot hide the others
  const blocks = failures.map(({ step, project, lines }) => {
    const shown = lines.slice(0, MAX_LINES_PER_BLOCK);
    const more =
      lines.length > shown.length
        ? [`(showing ${shown.length} of ${lines.length})`]
        : [];
    return [`✗ ${step} failed in ${project}`, ...shown, ...more].join('\n');
  });
  const skipped = steps.filter(
    (step) => !ran.includes(step) && !failedSteps.includes(step),
  );
  if (skipped.length > 0) {
    notes.push(
      `skipped: ${skipped.join(', ')} (${failedSteps.join(', ')} failed)`,
    );
  }
  return { ok: false, report: [...blocks, ...notes].join('\n') };
}
