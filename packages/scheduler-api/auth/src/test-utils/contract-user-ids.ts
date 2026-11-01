import type {
  RefreshTokenRecord,
  RefreshTokenStore,
  SessionRecord,
  SessionStore,
} from '@nestjs/authentication';
import { UserEntity } from '@scheduler/api/data';
import { DataSource } from 'typeorm';

const TEST_EMAIL_DOMAIN = 'example.com';

/**
 * The store contract suite identifies users with ids like `user-<uuid>`, but
 * the stores keep real users: a uuid with a foreign key to the users table.
 * This gives each contract id a user row the first time it is used, and
 * translates ids on the way in and out, so the real schema stays under test.
 */
export class ContractUserIds {
  private readonly uuids = new Map<string, Promise<string>>();
  private readonly contractIds = new Map<string, string>();

  constructor(private readonly dataSource: DataSource) {}

  /** The user row for a contract id, created on first use (once, however many calls race). */
  toUuid(contractId: string): Promise<string> {
    let uuid = this.uuids.get(contractId);
    if (!uuid) {
      uuid = this.createUser(contractId);
      this.uuids.set(contractId, uuid);
    }
    return uuid;
  }

  fromUuid(uuid: string): string {
    return this.contractIds.get(uuid) ?? uuid;
  }

  private async createUser(contractId: string): Promise<string> {
    const { identifiers } = await this.dataSource
      .getRepository(UserEntity)
      .insert({
        displayName: contractId,
        email: `${contractId}@${TEST_EMAIL_DOMAIN}`,
        contact: [],
        roles: [],
      });
    const uuid = String(identifiers[0]?.['id']);
    this.contractIds.set(uuid, contractId);
    return uuid;
  }
}

/** The session store, seen with contract user ids. */
export function withContractUserIds(
  sessions: SessionStore,
  ids: ContractUserIds,
): SessionStore {
  const forContract = (record: SessionRecord): SessionRecord => ({
    ...record,
    userId: ids.fromUuid(record.userId),
  });

  return {
    getSession: async (id) => {
      const record = await sessions.getSession(id);
      return record && forContract(record);
    },
    createSession: async (record) =>
      sessions.createSession({
        ...record,
        userId: await ids.toUuid(record.userId),
      }),
    touchSession: (id, lastActiveAt) => sessions.touchSession(id, lastActiveAt),
    deleteSession: (id) => sessions.deleteSession(id),
    listUserSessions: async (userId) =>
      (await sessions.listUserSessions(await ids.toUuid(userId))).map(
        forContract,
      ),
    deleteUserSessions: async (userId) =>
      sessions.deleteUserSessions(await ids.toUuid(userId)),
  };
}

/** The refresh token store, seen with contract user ids. */
export function withContractUserIdsForTokens(
  tokens: RefreshTokenStore,
  ids: ContractUserIds,
): RefreshTokenStore {
  const forContract = (record: RefreshTokenRecord): RefreshTokenRecord => ({
    ...record,
    userId: ids.fromUuid(record.userId),
  });

  return {
    getRefreshToken: async (id) => {
      const record = await tokens.getRefreshToken(id);
      return record && forContract(record);
    },
    saveRefreshToken: async (record) =>
      tokens.saveRefreshToken({
        ...record,
        userId: await ids.toUuid(record.userId),
      }),
    markRefreshTokenUsed: (id, at) => tokens.markRefreshTokenUsed(id, at),
    revokeRefreshTokenFamily: (familyId) =>
      tokens.revokeRefreshTokenFamily(familyId),
    isRefreshTokenFamilyRevoked: (familyId) =>
      tokens.isRefreshTokenFamilyRevoked(familyId),
    revokeUserRefreshTokens: async (userId) =>
      tokens.revokeUserRefreshTokens(await ids.toUuid(userId)),
  };
}
