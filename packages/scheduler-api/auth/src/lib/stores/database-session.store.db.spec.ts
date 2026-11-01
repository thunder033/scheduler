import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { AuthSessionEntity, UserEntity } from '@scheduler/api/data';
import { DataSource } from 'typeorm';
import {
  ContractUserIds,
  withContractUserIds,
} from '../../test-utils/contract-user-ids';
import {
  connectTestDatabase,
  resetTestDatabase,
} from '../../test-utils/test-database';
import { DatabaseSessionStore } from './database-session.store';

let dataSource: DataSource;

beforeAll(async () => {
  dataSource = await connectTestDatabase();
});

afterAll(() => dataSource.destroy());

const createStore = () =>
  new DatabaseSessionStore(dataSource.getRepository(AuthSessionEntity));

describe('DatabaseSessionStore', () => {
  const cases = authenticationStoreContract(
    async () => {
      await resetTestDatabase(dataSource);
      const sessions = withContractUserIds(
        createStore(),
        new ContractUserIds(dataSource),
      );
      return { sessions };
    },
    { contracts: ['sessions'], concurrent: true },
  );

  it.each(cases)('$name', ({ run }) => run());

  it('ends the sessions of a user that is deleted', async () => {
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
    await store.createSession({
      id: 'session-of-deleted-user',
      userId,
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
      lastActiveAt: now,
    });

    await dataSource.getRepository(UserEntity).delete({ id: userId });

    expect(await store.getSession('session-of-deleted-user')).toBeUndefined();
  });
});
