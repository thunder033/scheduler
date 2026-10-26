import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AuthMagicLinkEntity,
  AuthRefreshTokenEntity,
  AuthRevokedRefreshTokenFamilyEntity,
  AuthSessionEntity,
} from '@scheduler/api/data';
import { DatabaseMagicLinkStore } from './stores/database-magic-link.store';
import { DatabaseRefreshTokenStore } from './stores/database-refresh-token.store';
import { DatabaseSessionStore } from './stores/database-session.store';

const STORES = [
  DatabaseSessionStore,
  DatabaseMagicLinkStore,
  DatabaseRefreshTokenStore,
];

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AuthSessionEntity,
      AuthMagicLinkEntity,
      AuthRefreshTokenEntity,
      AuthRevokedRefreshTokenFamilyEntity,
    ]),
  ],
  providers: STORES,
  exports: STORES,
})
export class SchedulerApiAuthModule {}
