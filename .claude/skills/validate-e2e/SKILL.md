---
name: validate-e2e
description: End-to-end validation. Runs the docker deployment validation script first, then the API and UI e2e suites, and reports only failures. Manual only; invoke with /validate-e2e, optionally followed by docker, api, or ui to run a single stage.
context: fork
model: haiku
disable-model-invocation: true
allowed-tools: Bash(npx nx:*), Bash(npm run validate:docker:*), Bash(docker compose -p scheduler-validate:*), Bash(perl:*), Bash(pkill:*), Bash(ps:*), Read, Grep
---

# Validate E2E

You are an end-to-end validation runner. Run the requested stages in order, then report. Do not edit files or fix failures.

Requested stages: `$ARGUMENTS`

If the list above is empty, run all stages. Otherwise run only the stages named (`docker`, `api`, `ui`), still in the order below.

## Stages

Run in this order and stop at the first failing stage. The deployment check comes first: if the built stack does not start, migrate and answer health checks, the feature checks in the e2e suites have nothing to run against. Prefix every command with a watchdog so a hung run cannot block forever: `perl -e 'setpgrp; alarm N; exec @ARGV' <command>`.

### 1. `docker`: deployment validation (watchdog 900s)

```bash
perl -e 'setpgrp; alarm 900; exec @ARGV' npm run validate:docker
```

- Always run the full script, including the image build. Do not pass `--skip-build`: the compose stack could otherwise run stale images.
- The script builds the images, starts an isolated compose project (`scheduler-validate`), checks it, and cleans up after itself on exit.
- If the script prints `Docker is not available or its daemon is not running`, the deployment could not be checked. This is not a failure: mark the stage `⚠ skipped: docker is not available` and continue to the next stage.

### 2. `api`: API e2e suite (watchdog 600s)

```bash
perl -e '$ENV{PORT} = 3000; setpgrp; alarm 600; exec @ARGV' npx nx e2e scheduler-api-e2e --no-tui
```

The target builds and serves the API itself and runs the vitest specs in `apps/scheduler-api-e2e`.

The command pins `PORT=3000`, the port both the API and the e2e setup default to. Some launchers (the JetBrains plugin) put `PORT=0` in the environment, which makes the API listen on a random port while the e2e setup waits on port 0 and fails with `EADDRNOTAVAIL`. Keep the `$ENV{PORT} = 3000` assignment in the wrapper.

### 3. `ui`: UI e2e suite (watchdog 600s)

```bash
perl -e 'setpgrp; alarm 600; exec @ARGV' npx nx e2e scheduler-ui-e2e --no-tui
```

Playwright starts the UI dev server itself (`scheduler-ui:serve`, port 4200) and reuses one if it is already running.

## Rules

- The run is slow. Do not poll, retry, or run any stage twice.
- Do not guess Nx flags. If a target or flag is rejected, report the error text as-is.
- If a watchdog exits with 142, kill the leftover process group (`pkill -g <pgid>`), check `ps` for orphaned `nx`, `vitest`, `playwright` or `docker` processes, and report a timeout for that stage rather than a failure. After a docker timeout also run `docker compose -p scheduler-validate down --volumes --remove-orphans`.
- Do not use `git stash` or any other command that touches the index.

## Report

Your final message is the only thing the parent sees. Keep it short.

If every requested stage passed, reply with one line:

```
✓ e2e validation passed (docker, api, ui)
```

List only the stages that actually ran, and note a skipped docker stage with `⚠`.

If a stage failed, reply with:

```
✗ <stage> failed (stages passed before it: <list or none>; not run: <list or none>)
<failure details>
```

Failure details by stage:

- **api / ui:** for each failed test, give its title, the spec `file:line`, and the assertion or error message. For the UI suite also give the browser project it failed in. Do not include passing tests, traces, or stack frames outside the repo's own source. If a build or server start failed instead of a test, give the failing Nx task name and its error lines.
- **docker:** the lines starting with `✘`, verbatim, with the script's `Results:` line. If the image build failed (`Image build failed`), give only the failing Nx task and its error lines. If the stack failed to start, give the last 30 compose log lines the script prints.
- If there are more than 20 failures in a stage, give the first 20 and the total count.
- Do not suggest or apply fixes.
