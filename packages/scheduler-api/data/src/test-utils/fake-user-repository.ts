import { QueryFailedError } from 'typeorm';
import {
  USERS_EMAIL_UNIQUE_CONSTRAINT,
  UserEntity,
} from '../lib/entities/user.entity';

const UNIQUE_VIOLATION_CODE = '23505';

type UserId = Pick<UserEntity, 'id'>;

/**
 * In-memory stand-in for `Repository<UserEntity>`, with only what `UsersService` uses.
 * It ignores query options such as `where` and `order`, but fails a save the way Postgres
 * does when another user has the e-mail.
 */
export class FakeUserRepository {
  private readonly rows = new Map<string, UserEntity>();

  constructor(entities: UserEntity[] = []) {
    entities.forEach((entity) => this.rows.set(entity.id, entity));
  }

  async find(): Promise<UserEntity[]> {
    return [...this.rows.values()];
  }

  async findOneBy({ id }: UserId): Promise<UserEntity | null> {
    return this.rows.get(id) ?? null;
  }

  async save(entity: UserEntity): Promise<UserEntity> {
    if (!entity.id) {
      entity.id = crypto.randomUUID();
    }
    const taken = [...this.rows.values()].some(
      (row) => row.id !== entity.id && row.email === entity.email,
    );
    if (taken) {
      const driverError = Object.assign(new Error('duplicate key value'), {
        code: UNIQUE_VIOLATION_CODE,
        constraint: USERS_EMAIL_UNIQUE_CONSTRAINT,
      });
      throw new QueryFailedError('save', [], driverError);
    }
    this.rows.set(entity.id, entity);
    return entity;
  }

  async delete({ id }: UserId): Promise<{ affected: number }> {
    return { affected: this.rows.delete(id) ? 1 : 0 };
  }
}
