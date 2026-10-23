import { User } from '@scheduler/models';
import { Repository } from 'typeorm';
import { UserEntity } from '../lib/entities/user.entity';
import { UsersService } from '../lib/services/users.service';
import { FakeUserRepository } from './fake-user-repository';

/** The real `UsersService`, backed by an in-memory repository holding `users`. */
export const createUsersService = (users: User[] = []): UsersService =>
  new UsersService(
    new FakeUserRepository(
      users.map((user) => UserEntity.fromModel(user)),
    ) as unknown as Repository<UserEntity>,
  );
