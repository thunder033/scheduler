import { UserEntity } from '../lib/entities/user.entity';

type UserId = Pick<UserEntity, 'id'>;

/**
 * In-memory stand-in for `Repository<UserEntity>`, with only what `UsersService` uses.
 * It ignores query options such as `where` and `order`.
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
    this.rows.set(entity.id, entity);
    return entity;
  }

  async delete({ id }: UserId): Promise<{ affected: number }> {
    return { affected: this.rows.delete(id) ? 1 : 0 };
  }
}
