import { MigrationInterface } from 'typeorm';
import { CreateUsers1792682130091 } from './1792682130091-create-users';
import { CreateAuthStorage1793017822199 } from './1793017822199-create-auth-storage';
import { AddUserEmail1793023313107 } from './1793023313107-add-user-email';

/**
 * Every migration, oldest first. Add new migrations here: they are listed
 * explicitly because the API is bundled, so TypeORM cannot find them by glob.
 * Each migration must set an explicit `name` (see migrations.spec.ts).
 */
export const migrations: (new () => MigrationInterface)[] = [
  CreateUsers1792682130091,
  CreateAuthStorage1793017822199,
  AddUserEmail1793023313107,
];
