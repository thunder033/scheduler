import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User, UserRole } from '@scheduler/models';
import { Raw, Repository } from 'typeorm';
import { toDBUserRole, UserEntity } from '../entities/user.entity';

export type UserDraft = Omit<User, 'id'>;

export type UserChanges = Partial<UserDraft>;

export function userNotFoundMessage(id: string): string {
  return `User not found: ${id}`;
}

const ORDER_BY_NAME = { displayName: 'ASC' } as const;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
  ) {}

  async findAll(): Promise<User[]> {
    const entities = await this.users.find({ order: ORDER_BY_NAME });
    return entities.map((entity) => entity.toModel());
  }

  async findByRole(role: UserRole): Promise<User[]> {
    const entities = await this.users.find({
      where: {
        roles: Raw((column) => `:role = ANY(${column})`, {
          role: toDBUserRole(role),
        }),
      },
      order: ORDER_BY_NAME,
    });
    return entities.map((entity) => entity.toModel());
  }

  async findById(id: string): Promise<User | null> {
    const entity = await this.users.findOneBy({ id });
    return entity?.toModel() ?? null;
  }

  async create(draft: UserDraft): Promise<User> {
    const saved = await this.users.save(UserEntity.fromDraft(draft));
    return saved.toModel();
  }

  async update(id: string, changes: UserChanges): Promise<User> {
    const existing = await this.users.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException(userNotFoundMessage(id));
    }

    // Fields that are absent or undefined (e.g. unset on a DTO instance) keep their value
    const current = existing.toModel();
    const saved = await this.users.save(
      UserEntity.fromModel({
        id,
        displayName: changes.displayName ?? current.displayName,
        contact: changes.contact ?? current.contact,
        roles: changes.roles ?? current.roles,
      }),
    );
    return saved.toModel();
  }

  async delete(id: string): Promise<void> {
    const { affected } = await this.users.delete({ id });
    if (!affected) {
      throw new NotFoundException(userNotFoundMessage(id));
    }
  }
}
