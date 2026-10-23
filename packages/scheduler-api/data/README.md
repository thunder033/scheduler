# scheduler-api-data

This library was generated with [Nx](https://nx.dev).

It holds the API's TypeORM entities, the migrations, and the shared connection options (`DB_*` environment variables, see `.env`).

## Entities and models

The entities are not the shared models (`@scheduler/models`) and do not implement them. The database layer keeps its own enums and interfaces (the `Db…` types next to each entity), and each entity converts to and from the model with `toModel()` and `UserEntity.fromModel(model)`.

The conversions between enums are lookup tables typed `Record<From, To>`, so adding a value on either side fails to compile until it is mapped. Changing a stored value (a `Db…` enum) also takes a migration.

## Running unit tests

Run `nx test scheduler-api-data` to execute the unit tests via [Vitest](https://vitest.dev/).

## Migrations

Migrations live in `src/lib/migrations`. The API runs pending migrations when it starts. The targets below use the TypeORM CLI against the database from `.env`, so start it first (`docker compose up -d --wait postgres`).

| Target                                                       | Does                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| `nx run scheduler-api-data:migration:generate --name=<name>` | Writes a migration from the difference between entities and database |
| `nx run scheduler-api-data:migration:create --name=<name>`   | Writes an empty migration                                            |
| `nx run scheduler-api-data:migration:run`                    | Applies pending migrations                                           |
| `nx run scheduler-api-data:migration:revert`                 | Reverts the last applied migration                                   |
| `nx run scheduler-api-data:migration:show`                   | Lists migrations, `[X]` for applied ones                             |

After writing a migration:

1. Register it in `src/lib/migrations/index.ts`. It is an explicit list, because the API is bundled and TypeORM cannot find migrations by glob.
2. Make sure the class sets an explicit `name` equal to the class name (`name = 'AddFoo1700000000000'`). `migration:generate` does this, `migration:create` does not.

### Why the `name` is explicit

TypeORM reads a migration's timestamp from the last 13 characters of `migration.name ?? migration.constructor.name`, and fails with "migration name is wrong" otherwise. Bundlers rename classes (when minifying, or with a `$1` suffix on a clash), so the class name cannot be relied on in the built API. See the [TypeORM Vite guide](https://typeorm.io/docs/migrations/vite), whose workarounds change minification instead. A literal `name` does not depend on the bundler. `src/lib/migrations/index.spec.ts` enforces it, and `npm run validate:docker` checks the recorded names in the built image.

### Entities and entity changes

After changing an entity, run `migration:generate`. If the entities and the migrations agree it reports that no changes were found.
