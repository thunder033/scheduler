import type { MagicLinkRecord, MagicLinkStore } from '@nestjs/authentication';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AuthMagicLinkEntity } from '@scheduler/api/data';
import { LessThanOrEqual, Repository } from 'typeorm';

/** Injection token for the most pending magic links the store keeps. */
export const MAGIC_LINK_MAX_PENDING = Symbol('MAGIC_LINK_MAX_PENDING');

/** Anyone can request a link, so the store keeps at most this many pending ones. */
export const DEFAULT_MAX_PENDING_MAGIC_LINKS = 1000;

const KEPT_LINK_IDS_ALIAS = 'kept';

// Optional fields come back absent, never null
const toRecord = (entity: AuthMagicLinkEntity): MagicLinkRecord => ({
  id: entity.id,
  email: entity.email,
  createdAt: entity.createdAt,
  expiresAt: entity.expiresAt,
  ...(entity.redirectTo !== null && { redirectTo: entity.redirectTo }),
});

/** Pending magic links in Postgres, for the `magicLinks` contract of `@nestjs/authentication`. */
@Injectable()
export class DatabaseMagicLinkStore implements MagicLinkStore {
  constructor(
    @InjectRepository(AuthMagicLinkEntity)
    private readonly links: Repository<AuthMagicLinkEntity>,
    @Optional()
    @Inject(MAGIC_LINK_MAX_PENDING)
    private readonly maxPending: number = DEFAULT_MAX_PENDING_MAGIC_LINKS,
  ) {}

  async saveMagicLink(record: MagicLinkRecord): Promise<void> {
    await this.links.manager.transaction(async (manager) => {
      await manager.insert(
        AuthMagicLinkEntity,
        manager.create(AuthMagicLinkEntity, {
          id: record.id,
          email: record.email,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          redirectTo: record.redirectTo ?? null,
        }),
      );

      // Keeps the table bounded: links that had expired when this one was made...
      await manager.delete(AuthMagicLinkEntity, {
        expiresAt: LessThanOrEqual(record.createdAt),
      });

      // ...and, past the cap, those that expire first
      const kept = manager
        .createQueryBuilder(AuthMagicLinkEntity, KEPT_LINK_IDS_ALIAS)
        .select(`${KEPT_LINK_IDS_ALIAS}.id`)
        .orderBy(`${KEPT_LINK_IDS_ALIAS}.expiresAt`, 'DESC')
        .addOrderBy(`${KEPT_LINK_IDS_ALIAS}.id`)
        .limit(this.maxPending);
      await manager
        .createQueryBuilder()
        .delete()
        .from(AuthMagicLinkEntity)
        .where(`id NOT IN (${kept.getQuery()})`)
        .setParameters(kept.getParameters())
        .execute();
    });
  }

  async consumeMagicLink(id: string): Promise<MagicLinkRecord | undefined> {
    // Delete and return in one statement, so of concurrent calls exactly one gets the link
    const { raw } = await this.links
      .createQueryBuilder()
      .delete()
      .from(AuthMagicLinkEntity)
      .where('id = :id', { id })
      .returning('*')
      .execute();
    const [row] = raw as {
      id: string;
      email: string;
      created_at: Date;
      expires_at: Date;
      redirect_to: string | null;
    }[];

    return row
      ? {
          id: row.id,
          email: row.email,
          createdAt: row.created_at,
          expiresAt: row.expires_at,
          ...(row.redirect_to !== null && { redirectTo: row.redirect_to }),
        }
      : undefined;
  }
}
