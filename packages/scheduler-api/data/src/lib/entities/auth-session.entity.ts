import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

const SESSIONS_TABLE = 'auth_sessions';
const SESSION_MFA_STATE_ENUM_NAME = 'session_mfa_state';
const USER_ID_COLUMN = 'user_id';

/** The values stored in the `session_mfa_state` enum; changing them takes a migration. */
export enum DBSessionMFAState {
  Pending = 'pending',
  Verified = 'verified',
}

/** A signed-in browser: one row per live session cookie. Deleted with its user. */
@Entity(SESSIONS_TABLE)
export class AuthSessionEntity {
  /** SHA-256 of the cookie token; the token itself is never stored. */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  @Index()
  @Column({ name: USER_ID_COLUMN, type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: USER_ID_COLUMN })
  user?: UserEntity;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  /** Absolute expiry: activity never extends a session past it. */
  @Index()
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  /** Last activity, for the idle timeout. */
  @Column({ name: 'last_active_at', type: 'timestamptz' })
  lastActiveAt!: Date;

  @Column({
    type: 'enum',
    enum: DBSessionMFAState,
    enumName: SESSION_MFA_STATE_ENUM_NAME,
    nullable: true,
  })
  mfa!: DBSessionMFAState | null;

  /** App data kept with the session, such as the user agent and IP address. */
  @Column({ type: 'jsonb', nullable: true })
  metadata!: Record<string, unknown> | null;
}
