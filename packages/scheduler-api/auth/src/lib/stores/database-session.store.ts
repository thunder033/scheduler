import type {
  MfaState,
  SessionRecord,
  SessionStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthSessionEntity, DBSessionMFAState } from '@scheduler/api/data';
import {
  LessThan,
  LessThanOrEqual,
  QueryDeepPartialEntity,
  Repository,
} from 'typeorm';

const MFA_STATE_TO_DB: Record<MfaState, DBSessionMFAState> = {
  pending: DBSessionMFAState.Pending,
  verified: DBSessionMFAState.Verified,
};

const MFA_STATE_FROM_DB: Record<DBSessionMFAState, MfaState> = {
  [DBSessionMFAState.Pending]: 'pending',
  [DBSessionMFAState.Verified]: 'verified',
};

// Optional fields come back absent, never null
const toRecord = (entity: AuthSessionEntity): SessionRecord => ({
  id: entity.id,
  userId: entity.userId,
  createdAt: entity.createdAt,
  expiresAt: entity.expiresAt,
  lastActiveAt: entity.lastActiveAt,
  ...(entity.mfa && { mfa: MFA_STATE_FROM_DB[entity.mfa] }),
  ...(entity.metadata && { metadata: entity.metadata }),
});

/** Sessions in Postgres, for the `sessions` contract of `@nestjs/authentication`. */
@Injectable()
export class DatabaseSessionStore implements SessionStore {
  constructor(
    @InjectRepository(AuthSessionEntity)
    private readonly sessions: Repository<AuthSessionEntity>,
  ) {}

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const entity = await this.sessions.findOneBy({ id });
    return entity ? toRecord(entity) : undefined;
  }

  async createSession(record: SessionRecord): Promise<void> {
    const values: QueryDeepPartialEntity<AuthSessionEntity> = {
      id: record.id,
      userId: record.userId,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      lastActiveAt: record.lastActiveAt,
      mfa: record.mfa ? MFA_STATE_TO_DB[record.mfa] : null,
      // TypeORM's insert typing cannot express an arbitrary object for a jsonb column
      metadata: (record.metadata ?? null) as QueryDeepPartialEntity<
        Record<string, unknown>
      > | null,
    };
    await this.sessions.insert(values);
    // Keeps the table bounded: sessions that had expired when this one began
    await this.sessions.delete({
      expiresAt: LessThanOrEqual(record.createdAt),
    });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // One conditional write, so a session deleted meanwhile stays deleted and time only moves forward
    await this.sessions.update(
      { id, lastActiveAt: LessThan(lastActiveAt) },
      { lastActiveAt },
    );
  }

  async deleteSession(id: string): Promise<boolean> {
    const { affected } = await this.sessions.delete({ id });
    return (affected ?? 0) > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const entities = await this.sessions.findBy({ userId });
    return entities.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessions.delete({ userId });
  }
}
