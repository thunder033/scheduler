import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User, UserDraft } from '@scheduler/models';
import { createUser } from '../../test-utils/create-user';
import { FakeUserRepository } from '../../test-utils/fake-user-repository';
import { UserEntity } from '../entities/user.entity';
import {
  emailTakenMessage,
  UsersService,
  userNotFoundMessage,
} from './users.service';

async function setup(seededUsers: User[] = [createUser(), createUser()]) {
  const repository = new FakeUserRepository(
    seededUsers.map((user) => UserEntity.fromModel(user)),
  );
  const moduleRef = await Test.createTestingModule({
    providers: [
      UsersService,
      { provide: getRepositoryToken(UserEntity), useValue: repository },
    ],
  }).compile();

  return { service: moduleRef.get(UsersService), seededUsers };
}

const createDraft = (): UserDraft => {
  const { displayName, email, contact, roles } = createUser({
    displayName: 'New User',
  });
  return { displayName, email, contact, roles };
};

describe('UsersService', () => {
  describe('findAll', () => {
    it('lists the stored users as models', async () => {
      const { service, seededUsers } = await setup();

      expect(await service.findAll()).toEqual(seededUsers);
    });

    it('lists nobody when there are no users', async () => {
      const { service } = await setup([]);

      expect(await service.findAll()).toEqual([]);
    });
  });

  describe('findById', () => {
    it('finds a stored user as a model', async () => {
      const { service, seededUsers } = await setup();
      const [first] = seededUsers;

      expect(await service.findById(first.id)).toEqual(first);
    });

    it('finds nobody for an unknown id', async () => {
      const { service } = await setup();

      expect(await service.findById('unknown-id')).toBeNull();
    });
  });

  describe('create', () => {
    it('stores the draft under a new id and returns it', async () => {
      const { service, seededUsers } = await setup();
      const draft = createDraft();

      const created = await service.create(draft);

      expect(created).toMatchObject(draft);
      expect(seededUsers.map((user) => user.id)).not.toContain(created.id);
      expect(await service.findById(created.id)).toEqual(created);
    });

    it('does not let a draft choose its own id', async () => {
      const { service } = await setup();
      const chosen = createUser({ id: 'chosen-id' });

      const created = await service.create(chosen);

      expect(created.id).not.toBe(chosen.id);
    });
  });

  describe('create with a taken e-mail', () => {
    it('rejects the draft and stores nothing', async () => {
      const { service, seededUsers } = await setup();
      const [first] = seededUsers;
      const draft = { ...createDraft(), email: first.email };

      await expect(service.create(draft)).rejects.toThrow(
        new ConflictException(emailTakenMessage(first.email)),
      );
      expect(await service.findAll()).toEqual(seededUsers);
    });
  });

  describe('update', () => {
    it('applies the changes and keeps the rest', async () => {
      const { service, seededUsers } = await setup();
      const [first] = seededUsers;
      const changes = { displayName: 'Renamed' };

      const updated = await service.update(first.id, changes);

      expect(updated).toEqual({ ...first, ...changes });
      expect(await service.findById(first.id)).toEqual(updated);
    });

    it('treats changes that are undefined as no change', async () => {
      const { service, seededUsers } = await setup();
      const [first] = seededUsers;

      const updated = await service.update(first.id, {
        displayName: 'Renamed',
        contact: undefined,
        roles: undefined,
      });

      expect(updated).toEqual({ ...first, displayName: 'Renamed' });
    });

    it('leaves the other users alone', async () => {
      const { service, seededUsers } = await setup();
      const [first, second] = seededUsers;

      await service.update(first.id, { displayName: 'Renamed' });

      expect(await service.findById(second.id)).toEqual(second);
    });

    it('rejects an e-mail that another user has and keeps the user', async () => {
      const { service, seededUsers } = await setup();
      const [first, second] = seededUsers;

      await expect(
        service.update(first.id, { email: second.email }),
      ).rejects.toThrow(new ConflictException(emailTakenMessage(second.email)));
      expect(await service.findById(first.id)).toEqual(first);
    });

    it('accepts the e-mail the user already has', async () => {
      const { service, seededUsers } = await setup();
      const [first] = seededUsers;

      const updated = await service.update(first.id, { email: first.email });

      expect(updated).toEqual(first);
    });

    it('rejects an unknown user', async () => {
      const { service } = await setup();

      await expect(service.update('unknown-id', {})).rejects.toThrow(
        new NotFoundException(userNotFoundMessage('unknown-id')),
      );
    });
  });

  describe('delete', () => {
    it('removes the user', async () => {
      const { service, seededUsers } = await setup();
      const [first, second] = seededUsers;

      await service.delete(first.id);

      expect(await service.findAll()).toEqual([second]);
    });

    it('rejects an unknown user', async () => {
      const { service } = await setup();

      await expect(service.delete('unknown-id')).rejects.toThrow(
        new NotFoundException(userNotFoundMessage('unknown-id')),
      );
    });
  });
});
