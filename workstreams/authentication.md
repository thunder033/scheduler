# Authentication workstream

Goal: sign-in by e-mail magic link only. Auth stores (`scheduler-api-auth`) exist but are not wired into the API.

## Current task: add `email` to the user model/entity

API part done and validated (`validate_edits` incl. DB specs; `/validate-e2e api`: 36 tests pass). Ready to commit on top of `481d6b1`.

- Model: `user.schema.ts` adds `email` (trim, lowercase, then `z.email()`), required on drafts, optional in changes
- Entity: `user.entity.ts` adds `email` text column, `UQ_users_email` unique and `CHK_users_email_normalized` check; `fromDraft`/`toModel` and `UsersService.update` carry it
- Migration: single `1793023313107-add-user-email` (column and both constraints); no data to migrate. The deletion of the folded-in tmp migration file is not staged
- Duplicate e-mail: `UsersService.save` maps the `UQ_users_email` violation (23505) to `ConflictException` (409) on create/update; `FakeUserRepository` enforces unique e-mails the same way
- Tests/support updated across models, data, controller, auth db specs, e2e and UI mock data
- Docs: README auth paragraph updated; CLAUDE.md reworked with a workstream workflow (unstaged)

## Open issues

- UI is not wired to the API yet, so its handling of `email` and the 409 is deferred

