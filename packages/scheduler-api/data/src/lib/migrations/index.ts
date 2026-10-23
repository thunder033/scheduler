import { MigrationInterface } from 'typeorm';
import { CreateUsers1792682130091 } from './1792682130091-create-users';

/**
 * Every migration, oldest first. Add new migrations here: they are listed
 * explicitly because the API is bundled, so TypeORM cannot find them by glob.
 * Each migration must set an explicit `name` (see migrations.spec.ts).
 */
export const migrations: (new () => MigrationInterface)[] = [
  CreateUsers1792682130091,
];
