import {
  AuthMagicLinkEntity,
  AuthRevokedRefreshTokenFamilyEntity,
  getDataSourceOptions,
  UserEntity,
} from '@scheduler/api/data';
import { DataSource } from 'typeorm';
import { inject } from 'vitest';

/** Connects to the migrated throwaway database that the global setup made. */
export function connectTestDatabase(): Promise<DataSource> {
  return new DataSource({
    ...getDataSourceOptions(process.env),
    database: inject('testDatabaseName'),
  }).initialize();
}

/** Empties the tables the specs write to. Truncating users cascades to the tables that reference them. */
export async function resetTestDatabase(dataSource: DataSource): Promise<void> {
  const tables = [
    UserEntity,
    AuthMagicLinkEntity,
    AuthRevokedRefreshTokenFamilyEntity,
  ].map((entity) => `"${dataSource.getMetadata(entity).tablePath}"`);
  await dataSource.query(`TRUNCATE ${tables.join(', ')} CASCADE`);
}
