import { DataSourceOptions } from 'typeorm';
import { AuthMagicLinkEntity } from './entities/auth-magic-link.entity';
import { AuthRefreshTokenEntity } from './entities/auth-refresh-token.entity';
import { AuthRevokedRefreshTokenFamilyEntity } from './entities/auth-revoked-refresh-token-family.entity';
import { AuthSessionEntity } from './entities/auth-session.entity';
import { UserEntity } from './entities/user.entity';
import { migrations } from './migrations';

const DB_HOST_VARIABLE = 'DB_HOST';
const DB_PORT_VARIABLE = 'DB_PORT';
const DB_USER_VARIABLE = 'DB_USER';
const DB_PASSWORD_VARIABLE = 'DB_PASSWORD';
const DB_NAME_VARIABLE = 'DB_NAME';

// Local development defaults, matching the DB_* defaults in docker-compose.yml
const DEFAULT_DB_HOST = 'localhost';
const DEFAULT_DB_PORT = 5432;
const DEFAULT_DB_USER = 'scheduler';
const DEFAULT_DB_PASSWORD = 'scheduler';
const DEFAULT_DB_NAME = 'scheduler';

/**
 * TypeORM data source options for the Postgres database, read from `DB_*` environment variables.
 * Shared by the API and the migration CLI (`src/data-source.ts`).
 */
export const getDataSourceOptions = (env: NodeJS.ProcessEnv) =>
  ({
    type: 'postgres' as const,
    host: env[DB_HOST_VARIABLE] || DEFAULT_DB_HOST,
    port: Number(env[DB_PORT_VARIABLE]) || DEFAULT_DB_PORT,
    username: env[DB_USER_VARIABLE] || DEFAULT_DB_USER,
    password: env[DB_PASSWORD_VARIABLE] || DEFAULT_DB_PASSWORD,
    database: env[DB_NAME_VARIABLE] || DEFAULT_DB_NAME,
    // Explicit lists rather than globs: the API is bundled, so there are no files to match
    entities: [
      UserEntity,
      AuthSessionEntity,
      AuthMagicLinkEntity,
      AuthRefreshTokenEntity,
      AuthRevokedRefreshTokenFamilyEntity,
    ],
    migrations,
    // Schema changes go through migrations, never implicit synchronization
    synchronize: false,
  }) satisfies DataSourceOptions;
