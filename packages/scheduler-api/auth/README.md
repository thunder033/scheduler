# scheduler-api-auth

The API's authentication library (`@scheduler/api/auth`), tagged `scope:scheduler-api`. Authentication is meant to be by e-mail magic link only, on [`@nestjs/authentication`](https://www.npmjs.com/package/@nestjs/authentication) (pinned, since it is pre-1.0).

So far it holds the storage: Postgres implementations of the package's store contracts, on the `auth_*` entities and migration of `scheduler-api-data`.

| Store                       | Contract        | Table                                                        |
| --------------------------- | --------------- | ------------------------------------------------------------ |
| `DatabaseSessionStore`      | `sessions`      | `auth_sessions`                                              |
| `DatabaseMagicLinkStore`    | `magicLinks`    | `auth_magic_links`                                           |
| `DatabaseRefreshTokenStore` | `refreshTokens` | `auth_refresh_tokens`, `auth_revoked_refresh_token_families` |

`SchedulerApiAuthModule` provides and exports them. They are not registered with the package's `AuthenticationStorage` yet; that happens when the module is wired into the API. Only these three contracts need a store: MFA, OIDC and e-mail tokens are not used, so the package's production guard (no in-memory storage) is satisfied without `allowInMemoryStorage`.

The stores convert between the package's records and the data library's entities themselves, so `scheduler-api-data` does not depend on the package. Magic links keep at most `DEFAULT_MAX_PENDING_MAGIC_LINKS` (1000) pending, which can be changed by providing `MAGIC_LINK_MAX_PENDING`.

## Tests

`nx test scheduler-api-auth` has no unit tests yet. The stores are tested by `nx test-db scheduler-api-auth` (the `*.db.spec.ts` files), which needs Postgres running (`docker compose up -d --wait postgres`). It creates a throwaway database on that Postgres, applies the real migrations, runs the package's `authenticationStoreContract()` suite with its concurrency cases against each store, and drops the database afterwards; the dev data is not touched.

The suite identifies users with ids like `user-<uuid>`, while the stores keep real users (a uuid with a foreign key). `ContractUserIds` in `src/test-utils` creates a user row for each contract id and translates the ids, so the real schema stays under test.
