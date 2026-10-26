import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

const MAGIC_LINKS_TABLE = 'auth_magic_links';

/** A magic link that was sent and not yet used. Rows are removed when consumed or expired. */
@Entity(MAGIC_LINKS_TABLE)
export class AuthMagicLinkEntity {
  /** SHA-256 of the link's token and of the secret that binds it to the requesting browser. */
  @PrimaryColumn({ type: 'text' })
  id!: string;

  @Column({ type: 'text' })
  email!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Index()
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'redirect_to', type: 'text', nullable: true })
  redirectTo!: string | null;
}
