import { getDataSourceOptions } from '@scheduler/api/data';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/** TypeORM options for the Nest module: the shared data source options plus Nest-specific behavior. */
export const getDatabaseOptions = (env: NodeJS.ProcessEnv) =>
  ({
    ...getDataSourceOptions(env),
    autoLoadEntities: true,
    // The deployed image has no other way to migrate, so pending migrations run at startup
    migrationsRun: true,
  }) satisfies TypeOrmModuleOptions;
