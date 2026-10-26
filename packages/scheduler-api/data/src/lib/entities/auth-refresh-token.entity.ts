import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

const REFRESH_TOKENS_TABLE = 'auth_refresh_tokens';
const USER_ID_COLUMN = 'user_id';

/** A refresh token. Each rotation is a new row in the family of the original sign-in. Deleted with its user. */
@Entity(REFRESH_TOKENS_TABLE)
export class AuthRefreshTokenEntity {
  /** SHA-256 of the token. */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  @Index()
  @Column({ name: 'family_id', type: 'text' })
  familyId!: string;

  @Index()
  @Column({ name: USER_ID_COLUMN, type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: USER_ID_COLUMN })
  user?: UserEntity;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  /** The family cannot be extended past this, however often it rotates. */
  @Index()
  @Column({ name: 'family_expires_at', type: 'timestamptz' })
  familyExpiresAt!: Date;

  /** Set when the token is exchanged; a second use of it signals theft. */
  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  /** Claims fixed at sign-in that every token of the family carries. */
  @Column({ type: 'jsonb', nullable: true })
  claims!: Record<string, unknown> | null;
}
