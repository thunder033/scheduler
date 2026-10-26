import { getDataSourceOptions } from '@scheduler/api/data';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The throwaway database, migrated, that the specs connect to. */
    testDatabaseName: string;
  }
}

const ADMIN_DATABASE = 'postgres';
const TEST_DATABASE_PREFIX = 'scheduler_auth_test_';

/**
 * Creates a database of its own on the Postgres the `DB_*` settings point at,
 * migrates it with the real migrations, and drops it when the run ends, so the
 * dev data is never touched.
 */
export default async function setup(project: TestProject) {
  const options = getDataSourceOptions(process.env);
  const databaseName = `${TEST_DATABASE_PREFIX}${randomUUID().replaceAll('-', '')}`;

  const admin = new DataSource({
    type: 'postgres',
    host: options.host,
    port: options.port,
    username: options.username,
    password: options.password,
    database: ADMIN_DATABASE,
  });
  await admin.initialize();
  await admin.query(`CREATE DATABASE "${databaseName}"`);

  const migrated = new DataSource({ ...options, database: databaseName });
  await migrated.initialize();
  await migrated.runMigrations();
  await migrated.destroy();

  project.provide('testDatabaseName', databaseName);

  return async function teardown() {
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    await admin.destroy();
  };
}
