import type {
  RefreshTokenRecord,
  RefreshTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AuthRefreshTokenEntity,
  AuthRevokedRefreshTokenFamilyEntity,
} from '@scheduler/api/data';
import {
  IsNull,
  LessThanOrEqual,
  QueryDeepPartialEntity,
  Repository,
} from 'typeorm';

const EXPIRED_TOKEN_ALIAS = 'expired';

// Optional fields come back absent, never null
const toRecord = (entity: AuthRefreshTokenEntity): RefreshTokenRecord => ({
  id: entity.id,
  familyId: entity.familyId,
  userId: entity.userId,
  createdAt: entity.createdAt,
  expiresAt: entity.expiresAt,
  familyExpiresAt: entity.familyExpiresAt,
  ...(entity.usedAt && { usedAt: entity.usedAt }),
  ...(entity.claims && { claims: entity.claims }),
});

/** Refresh tokens in Postgres, for the `refreshTokens` contract of `@nestjs/authentication`. */
@Injectable()
export class DatabaseRefreshTokenStore implements RefreshTokenStore {
  constructor(
    @InjectRepository(AuthRefreshTokenEntity)
    private readonly tokens: Repository<AuthRefreshTokenEntity>,
    @InjectRepository(AuthRevokedRefreshTokenFamilyEntity)
    private readonly revokedFamilies: Repository<AuthRevokedRefreshTokenFamilyEntity>,
  ) {}

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const entity = await this.tokens.findOneBy({ id });
    return entity ? toRecord(entity) : undefined;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.tokens.manager.transaction(async (manager) => {
      const values: QueryDeepPartialEntity<AuthRefreshTokenEntity> = {
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        usedAt: record.usedAt ?? null,
        // TypeORM's insert typing cannot express an arbitrary object for a jsonb column
        claims: (record.claims ?? null) as QueryDeepPartialEntity<
          Record<string, unknown>
        > | null,
      };
      await manager.insert(AuthRefreshTokenEntity, values);

      // Keeps the table bounded: families that had expired when this token was made,
      // and with them their revocation, which no longer matters
      const expiredFamilies = manager
        .createQueryBuilder(AuthRefreshTokenEntity, EXPIRED_TOKEN_ALIAS)
        .select(`${EXPIRED_TOKEN_ALIAS}.familyId`)
        .where(`${EXPIRED_TOKEN_ALIAS}.familyExpiresAt <= :now`, {
          now: record.createdAt,
        });
      await manager
        .createQueryBuilder()
        .delete()
        .from(AuthRevokedRefreshTokenFamilyEntity)
        .where(`family_id IN (${expiredFamilies.getQuery()})`)
        .setParameters(expiredFamilies.getParameters())
        .execute();
      await manager.delete(AuthRefreshTokenEntity, {
        familyExpiresAt: LessThanOrEqual(record.createdAt),
      });
    });
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // One conditional write: of concurrent calls exactly one finds the token unused
    const { affected } = await this.tokens.update(
      { id, usedAt: IsNull() },
      { usedAt: at },
    );
    return affected === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.revokedFamilies
      .createQueryBuilder()
      .insert()
      .values({ familyId })
      .orIgnore()
      .execute();
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return this.revokedFamilies.existsBy({ familyId });
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    // Revokes the families the user has tokens in now; families started later are not affected
    const tokensTable = this.tokens.metadata.tablePath;
    const revokedTable = this.revokedFamilies.metadata.tablePath;
    await this.revokedFamilies.query(
      `INSERT INTO "${revokedTable}" ("family_id")
       SELECT DISTINCT "family_id" FROM "${tokensTable}" WHERE "user_id" = $1
       ON CONFLICT DO NOTHING`,
      [userId],
    );
  }
}
