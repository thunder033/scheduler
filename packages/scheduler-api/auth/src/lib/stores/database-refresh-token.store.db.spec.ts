import { authenticationStoreContract } from '@nestjs/authentication/testing';
import {
  AuthRefreshTokenEntity,
  AuthRevokedRefreshTokenFamilyEntity,
  UserEntity,
} from '@scheduler/api/data';
import { DataSource } from 'typeorm';
import {
  ContractUserIds,
  withContractUserIdsForTokens,
} from '../../test-utils/contract-user-ids';
import {
  connectTestDatabase,
  resetTestDatabase,
} from '../../test-utils/test-database';
import { DatabaseRefreshTokenStore } from './database-refresh-token.store';

let dataSource: DataSource;

beforeAll(async () => {
  dataSource = await connectTestDatabase();
});

afterAll(() => dataSource.destroy());

const createStore = () =>
  new DatabaseRefreshTokenStore(
    dataSource.getRepository(AuthRefreshTokenEntity),
    dataSource.getRepository(AuthRevokedRefreshTokenFamilyEntity),
  );

describe('DatabaseRefreshTokenStore', () => {
  const cases = authenticationStoreContract(
    async () => {
      await resetTestDatabase(dataSource);
      const refreshTokens = withContractUserIdsForTokens(
        createStore(),
        new ContractUserIds(dataSource),
      );
      return { refreshTokens };
    },
    { contracts: ['refreshTokens'], concurrent: true },
  );

  it.each(cases)('$name', ({ run }) => run());

  it('removes the refresh tokens of a user that is deleted', async () => {
    await resetTestDatabase(dataSource);
    const store = createStore();
    const { identifiers } = await dataSource.getRepository(UserEntity).insert({
      displayName: 'Deleted User',
      email: 'deleted.user@example.com',
      contact: [],
      roles: [],
    });
    const userId = String(identifiers[0]?.['id']);
    const now = new Date();
    await store.saveRefreshToken({
      id: 'token-of-deleted-user',
      familyId: 'family-of-deleted-user',
      userId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      familyExpiresAt: new Date(now.getTime() + 120_000),
    });

    await dataSource.getRepository(UserEntity).delete({ id: userId });

    expect(
      await store.getRefreshToken('token-of-deleted-user'),
    ).toBeUndefined();
  });
});
