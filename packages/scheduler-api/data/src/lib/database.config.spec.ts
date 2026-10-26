import { getDataSourceOptions } from './database.config';
import { AuthMagicLinkEntity } from './entities/auth-magic-link.entity';
import { AuthRefreshTokenEntity } from './entities/auth-refresh-token.entity';
import { AuthRevokedRefreshTokenFamilyEntity } from './entities/auth-revoked-refresh-token-family.entity';
import { AuthSessionEntity } from './entities/auth-session.entity';
import { UserEntity } from './entities/user.entity';
import { migrations } from './migrations';

function setup(env: NodeJS.ProcessEnv = {}) {
  return { env, options: getDataSourceOptions(env) };
}

const CONFIGURED_ENV: NodeJS.ProcessEnv = {
  DB_HOST: 'db.internal',
  DB_PORT: '6543',
  DB_USER: 'configured-user',
  DB_PASSWORD: 'configured-password',
  DB_NAME: 'configured-database',
};

describe('getDataSourceOptions', () => {
  it('connects to postgres with the configured settings', () => {
    const { options } = setup(CONFIGURED_ENV);

    expect(options).toMatchObject({
      type: 'postgres',
      host: CONFIGURED_ENV['DB_HOST'],
      username: CONFIGURED_ENV['DB_USER'],
      password: CONFIGURED_ENV['DB_PASSWORD'],
      database: CONFIGURED_ENV['DB_NAME'],
    });
  });

  it('reads the port as a number', () => {
    const { options } = setup(CONFIGURED_ENV);

    expect(options.port).toBe(Number(CONFIGURED_ENV['DB_PORT']));
  });

  it('falls back to usable defaults for unset settings', () => {
    const { options } = setup();

    expect(options.host).toBeTruthy();
    expect(options.port).toBeGreaterThan(0);
    expect(options.username).toBeTruthy();
    expect(options.password).toBeTruthy();
    expect(options.database).toBeTruthy();
  });

  it('falls back to the default port when it is not a number', () => {
    const { options } = setup({ DB_PORT: 'not-a-port' });

    expect(options.port).toBe(setup().options.port);
  });

  it('treats empty settings as unset', () => {
    const { options } = setup({ DB_HOST: '', DB_USER: '' });

    expect(options.host).toBe(setup().options.host);
    expect(options.username).toBe(setup().options.username);
  });

  it('includes the user and authentication entities', () => {
    expect(setup().options.entities).toEqual(
      expect.arrayContaining([
        UserEntity,
        AuthSessionEntity,
        AuthMagicLinkEntity,
        AuthRefreshTokenEntity,
        AuthRevokedRefreshTokenFamilyEntity,
      ]),
    );
  });

  it('includes every registered migration', () => {
    expect(setup().options.migrations).toBe(migrations);
  });

  it('never synchronizes the schema implicitly', () => {
    expect(setup().options.synchronize).toBe(false);
  });
});
