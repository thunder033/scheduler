import { CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

const REVOKED_REFRESH_TOKEN_FAMILIES_TABLE =
  'auth_revoked_refresh_token_families';

/**
 * A refresh token family that was revoked. It lives apart from the tokens
 * because a revocation must also cover tokens of the family saved afterwards.
 * Removed together with the family's tokens once they expire.
 */
@Entity(REVOKED_REFRESH_TOKEN_FAMILIES_TABLE)
export class AuthRevokedRefreshTokenFamilyEntity {
  @PrimaryColumn({ name: 'family_id', type: 'text' })
  familyId!: string;

  @CreateDateColumn({ name: 'revoked_at', type: 'timestamptz' })
  revokedAt!: Date;
}
