import { basename, dirname, join } from 'node:path';

export interface UnitTestRun {
  project: string;
  /** Spec files to run; empty runs the project's whole `test` target */
  specs: string[];
}

export interface Plan {
  /** True when a change is wide enough that `nx affected` decides the projects */
  affected: boolean;
  typecheckProjects: string[];
  lintProjects: string[];
  unitTests: UnitTestRun[];
  /** Runs the database specs of `scheduler-api-auth` */
  testDb: boolean;
}

export interface PlanInput {
  files: string[];
  projectOf: (file: string) => string | undefined;
  specExists: (file: string) => boolean;
  typecheckable: ReadonlySet<string>;
  lintable: ReadonlySet<string>;
}

const E2E_PATH_PATTERN = /^apps\/[^/]+-e2e\//;
const DOC_PATTERN = /\.md$/;
const DB_SPEC_PATTERN = /\.db\.spec\.[cm]?tsx?$/;
const SPEC_PATTERN = /\.spec\.[cm]?tsx?$/;
const SOURCE_PATTERN = /\.([cm]?tsx?|html)$/;
const SOURCE_EXTENSION_PATTERN = /\.([cm]?tsx?)$/;
const CONFIG_FILE_PATTERN = /^(tsconfig.*|eslint\.config\..*)$/;
const WIDE_ROOT_FILES: ReadonlySet<string> = new Set([
  'nx.json',
  'package.json',
]);
const TOOLS_PREFIX = 'tools/';
const DATABASE_PROJECT = 'scheduler-api-data';
const DATABASE_SOURCE_PATTERN =
  /^packages\/scheduler-api\/data\/src\/lib\/(entities|migrations|services)\//;
const AUTH_PREFIX = 'packages/scheduler-api/auth/';

function isWideChange(file: string): boolean {
  const isRootFile = !file.includes('/');
  return (
    file.startsWith(TOOLS_PREFIX) ||
    (isRootFile &&
      (WIDE_ROOT_FILES.has(file) || CONFIG_FILE_PATTERN.test(file)))
  );
}

/** The spec sitting next to a source file: `a.ts` -> `a.spec.ts` */
function siblingSpec(file: string): string {
  const extension = SOURCE_EXTENSION_PATTERN.exec(file)?.[0] ?? '';
  const stem = basename(file, extension);
  return join(dirname(file), `${stem}.spec${extension}`);
}

/** Chooses the cheapest checks that cover the changed files */
export function planChecks({
  files,
  projectOf,
  specExists,
  typecheckable,
  lintable,
}: PlanInput): Plan {
  const typecheckProjects = new Set<string>();
  const lintProjects = new Set<string>();
  const specsByProject = new Map<string, Set<string>>();
  const wholeTestProjects = new Set<string>();
  let affected = false;
  let testDb = false;

  const check = (project: string | undefined, targets: 'both' | 'lint') => {
    if (!project) {
      return;
    }
    if (lintable.has(project)) {
      lintProjects.add(project);
    }
    if (targets === 'both' && typecheckable.has(project)) {
      typecheckProjects.add(project);
    }
  };
  const addSpec = (project: string | undefined, spec: string) => {
    if (project) {
      specsByProject.set(
        project,
        (specsByProject.get(project) ?? new Set()).add(spec),
      );
    }
  };

  for (const file of files) {
    if (DOC_PATTERN.test(file)) {
      continue;
    }
    const project = projectOf(file);
    if (project === DATABASE_PROJECT || file.startsWith(AUTH_PREFIX)) {
      testDb = true;
    }
    if (isWideChange(file)) {
      affected = true;
    } else if (E2E_PATH_PATTERN.test(file)) {
      check(project, 'both');
    } else if (DB_SPEC_PATTERN.test(file)) {
      testDb = true;
      check(project, 'both');
    } else if (SPEC_PATTERN.test(file)) {
      check(project, 'both');
      addSpec(project, file);
    } else if (SOURCE_PATTERN.test(file)) {
      check(project, 'both');
      const spec = siblingSpec(file);
      if (specExists(spec) && !DB_SPEC_PATTERN.test(spec)) {
        addSpec(project, spec);
      }
      if (project && DATABASE_SOURCE_PATTERN.test(file)) {
        wholeTestProjects.add(project);
      }
    } else {
      check(
        project,
        CONFIG_FILE_PATTERN.test(basename(file)) ? 'both' : 'lint',
      );
    }
  }

  const testProjects = new Set([
    ...specsByProject.keys(),
    ...wholeTestProjects,
  ]);
  return {
    affected,
    typecheckProjects: [...typecheckProjects].sort(),
    lintProjects: [...lintProjects].sort(),
    unitTests: [...testProjects].sort().map((project) => ({
      project,
      specs: wholeTestProjects.has(project)
        ? []
        : [...(specsByProject.get(project) ?? [])].sort(),
    })),
    testDb,
  };
}

export function hasChecks(plan: Plan): boolean {
  return (
    plan.affected ||
    plan.typecheckProjects.length > 0 ||
    plan.lintProjects.length > 0 ||
    plan.unitTests.length > 0 ||
    plan.testDb
  );
}
