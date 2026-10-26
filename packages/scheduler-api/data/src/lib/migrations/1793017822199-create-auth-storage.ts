import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthStorage1793017822199 implements MigrationInterface {
  name = 'CreateAuthStorage1793017822199';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "auth_magic_links" ("id" text NOT NULL, "email" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "redirect_to" text, CONSTRAINT "PK_facf2d489a7ab23d47ae6a33d96" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_413624f0e30701cb898cbc0158" ON "auth_magic_links"  ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "auth_refresh_tokens" ("id" text NOT NULL, "family_id" text NOT NULL, "user_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "family_expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "used_at" TIMESTAMP WITH TIME ZONE, "claims" jsonb, CONSTRAINT "PK_df6893d2063a4ea7bbf1eda31e5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_044c20745eff448cbd0738cc4e" ON "auth_refresh_tokens"  ("family_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f795ad14f31838e3ddc663ee15" ON "auth_refresh_tokens"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b3cd3614a01cab90355940306b" ON "auth_refresh_tokens"  ("family_expires_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "auth_revoked_refresh_token_families" ("family_id" text NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_28831d0772103371458f7ff3b37" PRIMARY KEY ("family_id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."session_mfa_state" AS ENUM('pending', 'verified')`,
    );
    await queryRunner.query(
      `CREATE TABLE "auth_sessions" ("id" text NOT NULL, "user_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_active_at" TIMESTAMP WITH TIME ZONE NOT NULL, "mfa" "public"."session_mfa_state", "metadata" jsonb, CONSTRAINT "PK_641507381f32580e8479efc36cd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_50ccaa6440288a06f0ba693ccc" ON "auth_sessions"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a4a11809dcf8cdd5fcceec774e" ON "auth_sessions"  ("expires_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_refresh_tokens" ADD CONSTRAINT "FK_f795ad14f31838e3ddc663ee150" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_sessions" ADD CONSTRAINT "FK_50ccaa6440288a06f0ba693ccc6" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "auth_sessions" DROP CONSTRAINT "FK_50ccaa6440288a06f0ba693ccc6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "auth_refresh_tokens" DROP CONSTRAINT "FK_f795ad14f31838e3ddc663ee150"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a4a11809dcf8cdd5fcceec774e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_50ccaa6440288a06f0ba693ccc"`,
    );
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
    await queryRunner.query(`DROP TYPE "public"."session_mfa_state"`);
    await queryRunner.query(`DROP TABLE "auth_revoked_refresh_token_families"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b3cd3614a01cab90355940306b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f795ad14f31838e3ddc663ee15"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_044c20745eff448cbd0738cc4e"`,
    );
    await queryRunner.query(`DROP TABLE "auth_refresh_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_413624f0e30701cb898cbc0158"`,
    );
    await queryRunner.query(`DROP TABLE "auth_magic_links"`);
  }
}
