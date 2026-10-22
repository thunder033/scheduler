import { TypeOrmModuleOptions } from '@nestjs/typeorm';

const DB_HOST_VARIABLE = 'DB_HOST';
const DB_PORT_VARIABLE = 'DB_PORT';
const DB_USER_VARIABLE = 'DB_USER';
const DB_PASSWORD_VARIABLE = 'DB_PASSWORD';
const DB_NAME_VARIABLE = 'DB_NAME';

// Local development defaults, matching the POSTGRES_* defaults in docker-compose.yml
const DEFAULT_DB_HOST = 'localhost';
const DEFAULT_DB_PORT = 5432;
const DEFAULT_DB_USER = 'scheduler';
const DEFAULT_DB_PASSWORD = 'scheduler';
const DEFAULT_DB_NAME = 'scheduler';

/** TypeORM connection options for the Postgres database, read from `DB_*` environment variables. */
export const getDatabaseOptions = (env: NodeJS.ProcessEnv) =>
  ({
    type: 'postgres' as const,
    host: env[DB_HOST_VARIABLE] || DEFAULT_DB_HOST,
    port: Number(env[DB_PORT_VARIABLE]) || DEFAULT_DB_PORT,
    username: env[DB_USER_VARIABLE] || DEFAULT_DB_USER,
    password: env[DB_PASSWORD_VARIABLE] || DEFAULT_DB_PASSWORD,
    database: env[DB_NAME_VARIABLE] || DEFAULT_DB_NAME,
    autoLoadEntities: true,
    // Schema changes go through migrations, never implicit synchronization
    synchronize: false,
  }) satisfies TypeOrmModuleOptions;
