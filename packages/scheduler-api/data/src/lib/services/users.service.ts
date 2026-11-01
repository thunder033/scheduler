import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User, UserChanges, UserDraft, UserRole } from '@scheduler/models';
import { QueryFailedError, Raw, Repository } from 'typeorm';
import {
  toDBUserRole,
  USERS_EMAIL_UNIQUE_CONSTRAINT,
  UserEntity,
} from '../entities/user.entity';

export function userNotFoundMessage(id: string): string {
  return `User not found: ${id}`;
}

export function emailTakenMessage(email: string): string {
  return `E-mail already in use: ${email}`;
}

/** The Postgres error code for a violated unique constraint. */
const UNIQUE_VIOLATION_CODE = '23505';

interface UniqueViolationDetails {
  code?: string;
  constraint?: string;
}

const isEmailTaken = (error: unknown): boolean => {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const { code, constraint } = error.driverError as UniqueViolationDetails;
  return (
    code === UNIQUE_VIOLATION_CODE &&
    constraint === USERS_EMAIL_UNIQUE_CONSTRAINT
  );
};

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
    const saved = await this.save(UserEntity.fromDraft(draft));
    return saved.toModel();
  }

  async update(id: string, changes: UserChanges): Promise<User> {
    const existing = await this.users.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException(userNotFoundMessage(id));
    }

    // Fields that are absent or explicitly undefined keep their value
    const current = existing.toModel();
    const saved = await this.save(
      UserEntity.fromModel({
        id,
        displayName: changes.displayName ?? current.displayName,
        email: changes.email ?? current.email,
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

  private async save(entity: UserEntity): Promise<UserEntity> {
    try {
      return await this.users.save(entity);
    } catch (error) {
      if (isEmailTaken(error)) {
        throw new ConflictException(emailTakenMessage(entity.email));
      }
      throw error;
    }
  }
}
