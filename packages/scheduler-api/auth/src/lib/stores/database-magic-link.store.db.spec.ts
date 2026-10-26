import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { AuthMagicLinkEntity } from '@scheduler/api/data';
import { DataSource } from 'typeorm';
import {
  connectTestDatabase,
  resetTestDatabase,
} from '../../test-utils/test-database';
import { DatabaseMagicLinkStore } from './database-magic-link.store';

// Small, so that the contract suite can check what happens past the cap
const MAX_PENDING = 5;

let dataSource: DataSource;

beforeAll(async () => {
  dataSource = await connectTestDatabase();
});

afterAll(() => dataSource.destroy());

describe('DatabaseMagicLinkStore', () => {
  const cases = authenticationStoreContract(
    async () => {
      await resetTestDatabase(dataSource);
      return {
        magicLinks: new DatabaseMagicLinkStore(
          dataSource.getRepository(AuthMagicLinkEntity),
          MAX_PENDING,
        ),
      };
    },
    { contracts: ['magicLinks'], concurrent: true, maxPending: MAX_PENDING },
  );

  it.each(cases)('$name', ({ run }) => run());
});
