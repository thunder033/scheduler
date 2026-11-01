# Scheduler

An [Nx](https://nx.dev) monorepo for a scheduling app. Coordinators plan recurring weekly timeslots; each week's appointment tracks which members are available (available, if needed or unavailable), who is confirmed to attend, and an optional prospect. Users are coordinators, members or prospects.

- **`scheduler-ui`** is an Angular app. It currently runs against stubbed in-memory services (`AuthService`, `UserService`, `TimeslotService`) that start from seed data.
- **`scheduler-api`** is a [NestJS](https://nestjs.com) app backed by Postgres through TypeORM. It serves `/api/users` (CRUD) and `GET /api/health`; the UI does not call it yet.

Everything is built and tested with [Vite](https://vite.dev) and [Vitest](https://vitest.dev).

## Quick start

```bash
npm install

# Postgres on 127.0.0.1:5432, which the API needs (see "Working in the API")
docker compose up -d --wait postgres

# Angular app on http://localhost:4200 (proxies /api to http://localhost:3000)
npx nx serve scheduler-ui

# Nest API on http://localhost:3000/api
npx nx serve scheduler-api
```

Run the same checks CI runs:

```bash
npx nx run-many -t lint test build typecheck e2e
```

Run one target for one project:

```bash
npx nx test scheduler-ui-state
npx nx typecheck scheduler-api
```

Use `npx nx affected -t <target>` to limit a run to what changed.

## Projects

| Project                             | Path                                         | Tags                                 |
| ----------------------------------- | -------------------------------------------- | ------------------------------------ |
| `scheduler-ui`                      | `apps/scheduler-ui`                          | `scope:scheduler-ui`                 |
| `scheduler-ui-e2e`                  | `apps/scheduler-ui-e2e`                      |                                      |
| `scheduler-ui-feature-auth`         | `packages/scheduler-ui/feature-auth`         | `scope:scheduler-ui`, `type:feature` |
| `scheduler-ui-feature-dashboard`    | `packages/scheduler-ui/feature-dashboard`    | `scope:scheduler-ui`, `type:feature` |
| `scheduler-ui-feature-timeslots`    | `packages/scheduler-ui/feature-timeslots`    | `scope:scheduler-ui`, `type:feature` |
| `scheduler-ui-feature-appointments` | `packages/scheduler-ui/feature-appointments` | `scope:scheduler-ui`, `type:feature` |
| `scheduler-ui-state`                | `packages/scheduler-ui/state`                | `scope:scheduler-ui`, `type:state`   |
| `scheduler-ui-data`                 | `packages/scheduler-ui/data`                 | `scope:scheduler-ui`, `type:data`    |
| `scheduler-ui-core-ui`              | `packages/scheduler-ui/core-ui`              | `scope:scheduler-ui`, `type:ui`      |
| `scheduler-ui-test-utils`           | `packages/scheduler-ui/test-utils`           | `scope:scheduler-ui`, `type:util`    |
| `scheduler-api`                     | `apps/scheduler-api`                         | `scope:scheduler-api`                |
| `scheduler-api-auth`                | `packages/scheduler-api/auth`                | `scope:scheduler-api`                |
| `scheduler-api-data`                | `packages/scheduler-api/data`                | `scope:scheduler-api`, `type:data`   |
| `scheduler-api-e2e`                 | `apps/scheduler-api-e2e`                     | `scope:scheduler-api`                |
| `shared-models`                     | `packages/shared/models`                     | `scope:shared`, `type:data`          |

`packages/scheduler-ui/styles` is not a project: it holds the shared Tailwind and SCSS utilities, variables and mixins.

### Module boundaries

ESLint enforces the dependency rules from the tags (`eslint.config.mjs`):

- `scope:shared` can only depend on `scope:shared`.
- `scope:scheduler-ui` can depend on `scope:scheduler-ui` and `scope:shared`.
- `scope:scheduler-api` can depend on `scope:scheduler-api` and `scope:shared`.
- `type:data` can only depend on `type:data`.

`shared-models` holds the types and enums used by both sides (`User`, `Timeslot`, `Appointment`) from `@scheduler/models`. Those types are inferred from Zod schemas, which are exported separately from `@scheduler/models/schemas`; the inference uses type-only imports, so the UI does not bundle Zod. The API validates request bodies with the schemas.

## Working in the UI

- Mock and seed data come from `@scheduler/ui/data/testing`, never from the main `@scheduler/ui/data` entry point. The app registers it with `provideSeedData()`; tests provide only the entities they need with `provideTestState(...)`.
- Specs drive components through harnesses (`*.harness.ts` next to each component) rather than `screen` or `fireEvent`; shared helpers are in `@scheduler/ui/test-utils`.
- Conventions for code, tests and test data are in [`CLAUDE.md`](CLAUDE.md), and the Angular-specific ones are in [`.claude/rules/ui-patterns.md`](.claude/rules/ui-patterns.md).

### E2E

```bash
npx playwright install   # once
npx nx e2e scheduler-ui-e2e
```

Playwright starts `scheduler-ui` itself (`BASE_URL` overrides `http://localhost:4200`).

## Working in the API

```bash
docker compose up -d --wait postgres   # the API needs a database
npx nx serve scheduler-api      # builds, then runs dist/main.js
npx nx build scheduler-api      # SSR build to apps/scheduler-api/dist
npx nx e2e scheduler-api-e2e    # serves the API, then runs the Vitest e2e specs against it
```

Routes, under the `/api` prefix:

- `GET /api` is a greeting.
- `GET /api/health` answers 200 with `{ "status": "ok", "database": "up" }`, or 503 while the database is unreachable.
- `/api/users` lists users (`GET`, with an optional `?role=`), creates one (`POST`), and reads, changes or removes one (`GET`, `PATCH`, `DELETE` on `/api/users/:id`).

Request bodies are validated against the Zod schemas from `@scheduler/models/schemas` by a `ZodValidationPipe`. A 400 answers anything invalid, including an unknown property (such as a client-chosen `id`) and an `:id` that is not a UUID.

### Configuration

| Variable              | Used by                                        | Default                 |
| --------------------- | ---------------------------------------------- | ----------------------- |
| `PORT`                | API, API e2e                                   | `3000`                  |
| `SCHEDULER_UI_ORIGIN` | API (the CORS origin)                          | `http://localhost:4200` |
| `HOST`                | API e2e (where it connects)                    | `localhost`             |
| `DB_HOST`             | API, migration targets                         | `localhost`             |
| `DB_PORT`             | API, migration targets, the published DB port  | `5432`                  |
| `DB_USER`             | API, migration targets, the Postgres container | `scheduler`             |
| `DB_PASSWORD`         | API, migration targets, the Postgres container | `scheduler`             |
| `DB_NAME`             | API, migration targets, the Postgres container | `scheduler`             |
| `SCHEDULER_UI_PORT`   | the UI container's published port (compose)    | `8080`                  |

`PORT` and `HOST` are read from the shell, so a value already exported there is picked up by the API and the e2e (a `PORT=0`, for example, makes Nest pick a random port). Set them explicitly when in doubt, e.g. `PORT=3000 HOST=localhost npx nx e2e scheduler-api-e2e`.

`.env` holds the shared local defaults for the `DB_*` variables, and `.env.local` (gitignored) holds personal overrides. Nx loads both for its tasks, preferring `.env.local`. Docker compose reads only `.env` unless both files are named: `docker compose --env-file .env --env-file .env.local up`. The defaults are for local use only.

### Database

Postgres runs in docker compose. `docker-compose.override.yml` is merged automatically and publishes it on `127.0.0.1:${DB_PORT}` only, so the API served by Nx can reach it. The API applies pending migrations when it starts.

`scheduler-api-data` holds the TypeORM entities, `UsersService` and the migrations. Entities keep their own `DB…` types and convert to and from the shared models with `toModel()` and `fromModel()`. The `migration:generate`, `migration:create`, `migration:run`, `migration:revert` and `migration:show` targets (and why each migration sets an explicit `name`) are described in [its README](packages/scheduler-api/data/README.md).

Test helpers for the API (`createUser`, `createUsersService`, `FakeUserRepository`) come from `@scheduler/api/data/testing`.

The same package holds the tables for authentication: sessions, magic links, refresh tokens and revoked refresh token families (`auth_*`; sessions and refresh tokens are deleted with their user). `scheduler-api-auth` implements the storage contracts of [`@nestjs/authentication`](https://www.npmjs.com/package/@nestjs/authentication) on them (`DatabaseSessionStore`, `DatabaseMagicLinkStore`, `DatabaseRefreshTokenStore`). Sign-in is meant to be by e-mail magic link only, which is why every user has a required `email` (a validated address in the model, trimmed and lowercased; a `NOT NULL`, unique column in the database, with a check that it is stored normalized). The users API answers 409 when another user already has the e-mail. These stores are not wired into the API yet. Their specs run the package's contract suite, including its concurrency cases, against a throwaway database made on the same Postgres, so they live in a separate target rather than in `nx test`:

```bash
docker compose up -d --wait postgres
npx nx test-db scheduler-api-auth
```

`npx nx e2e scheduler-api-e2e` runs against the real database, so Postgres must be up first. Its specs cover the users endpoints; the users they create are named `e2e-…` and are deleted at the end, along with any left behind by an earlier run.

### Docker

Both apps have a `Dockerfile` that copies the output of their Nx `build` target, so the images are built through Nx and not by compose:

```bash
npx nx run-many -t docker:build -p scheduler-api scheduler-ui   # tags: scheduler-api, scheduler-ui
docker compose up -d --wait                                      # postgres, API and UI (UI on http://localhost:8080)
npm run validate:docker                                          # add -- --skip-build to reuse the images
```

- `docker:build` and `docker:run` are inferred by `@nx/docker`; the apps' `project.json` sets the image names. The API's `docker:build` also depends on `prune-lockfile`, which writes a pruned `package.json` and lockfile next to the bundle. Its runtime dependencies are listed in `apps/scheduler-api/package.json`, so add a runtime package there too.
- The UI image serves the build with nginx and proxies `/api` to `API_UPSTREAM` (default `http://scheduler-api:3000`), which is set when the container starts.
- Deployments should use `docker compose -f docker-compose.yml`, which leaves the override out and does not publish Postgres.
- `npm run validate:docker` builds the images, starts the stack in an isolated compose project on port 18080 (`SCHEDULER_UI_PORT` overrides it), and checks the UI, the `/api` proxy, the health endpoint, migrations, hardening and what happens when the database or the API goes down.

### Build notes

The API build emits a CommonJS bundle. Nest relies on decorator metadata, which the Vite build keeps through the `experimentalDecorators` and `emitDecoratorMetadata` options in `tsconfig`.

The API runs on Nest 12, whose packages (like `@nestjs/typeorm`) are ESM-only. The CommonJS bundle loads them with `require()` of ES modules, which needs Node.js 20.19+ or 22.12+ (the Docker image uses Node 22). Import from a package's public entry point: Nest 12 no longer exposes deep paths such as `@nestjs/common/interfaces`.

## Shared configuration

Per-project configs are thin wrappers around shared ones in `tools/`, so a change is made once.

**Vite and Vitest** (`tools/vite.config.base.ts`)

- `getViteBaseConfig({ dirName })` configures Node tests (the API and `shared-models`).
- `getViteAngularConfig({ dirName })` adds the Angular plugin, jsdom and the Angular test setup.
- The project name, cache directory and coverage directory are derived from the project's location, so a project's `vite.config.mts` is usually one line plus its extras (the API adds its SSR build).

**TypeScript** (`tools/tsconfig/`)

- `strict.json`, `angular.json` and `node.json` hold compiler options.
- `source.json` and `spec.json` hold the `include` and `exclude` lists (using `${configDir}`) for non-test and test code.
- Each project keeps a solution-style `tsconfig.json` that references a `tsconfig.lib.json` (or `tsconfig.app.json`) and a `tsconfig.spec.json`. Those two are one-line `extends` of the shared files.
- Harnesses, `test-utils/` and `test-setup.ts` are type-checked as specs, so they stay excluded from the lib or app config.

**Typecheck** is one workspace-wide default in `nx.json`: `tsc --build tsconfig.json --noEmit`. It checks the sources and then the specs. Build info is written to a gitignored `tmp/` folder in each project.

**API-only Nx config** lives in each API project's `project.json`: the explicit `build` target, the `prune-lockfile` and Docker overrides, the migration targets of `scheduler-api-data`, and the opt-out from the UI styles input (`"namedInputs": { "uiStyles": [] }`), so UI style changes don't invalidate API caches.

## Adding projects

Use the generators, then move the new project onto the shared configs above.

```bash
npx nx g @nx/angular:lib my-lib
npx nx g @nx/nest:lib my-api-lib
```

`npx nx list` shows installed plugins, and `npx nx list <plugin>` shows a plugin's generators.

`@nx/nest` still declares Nest `<12` in its peer dependencies (up to Nx 24.0.1), so the root `package.json` has an `overrides` entry that lets it install next to Nest 12. Its generators were written for Nest 11, so review what `@nx/nest:lib` produces. Remove the override once an Nx release supports Nest 12.

## CI

`.github/workflows/ci.yml` checks formatting against `main` (`npx nx format:check`), then runs lint, test, build, typecheck and e2e for every project, using [Nx Cloud](https://nx.dev/nx-cloud) for caching and distribution. Fix formatting with `npx nx format:write`.

The workflow has no Postgres service yet, so `scheduler-api-e2e` cannot pass there until one is added, and it does not run `scheduler-api-auth:test-db` or build and validate the Docker images (`npm run validate:docker`). These are left for later.

## Useful commands

```bash
npx nx graph                          # interactive project graph
npx nx show project scheduler-api     # resolved targets and config for a project
npx nx run-many -t test --parallel=3  # run a target everywhere
npx nx affected -t lint test          # only what changed
npx nx format:write                   # format the workspace
```

### Validating edits

`tools/validate-edits/` formats the uncommitted changes with Nx, then runs only the checks they call for: typecheck and lint on the owning projects, the changed specs (and the specs next to changed sources), and the `scheduler-api-auth` database specs (`test-db`) when the data or auth packages change. Docs-only changes need no checks. A failing step skips the later ones, but every project within a step runs, and the output is reduced to the failing diagnostics.

```bash
node tools/validate-edits/cli.mts   # progress on stderr, the report on stdout
```

The same code is exposed to Claude Code as the `validate_edits` tool by a local MCP server (`tools/validate-edits/server.mts`, registered in `.mcp.json`). The database specs need Docker; without it they are reported as skipped.
