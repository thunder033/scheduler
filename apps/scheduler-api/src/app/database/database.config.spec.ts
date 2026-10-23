import { getDataSourceOptions } from '@scheduler/api/data';
import { getDatabaseOptions } from './database.config';

function setup(env: NodeJS.ProcessEnv = { DB_HOST: 'db.internal' }) {
  return { env, options: getDatabaseOptions(env) };
}

describe('getDatabaseOptions', () => {
  it('connects with the shared data source options', () => {
    const { env, options } = setup();

    expect(options).toMatchObject(getDataSourceOptions(env));
  });

  it('registers entities from feature modules', () => {
    expect(setup().options.autoLoadEntities).toBe(true);
  });

  it('runs pending migrations at startup', () => {
    expect(setup().options.migrationsRun).toBe(true);
  });
});
