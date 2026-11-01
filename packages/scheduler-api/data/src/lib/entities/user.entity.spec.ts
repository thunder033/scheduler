import { User } from '@scheduler/models';
import { getMetadataArgsStorage } from 'typeorm';
import { createUser } from '../../test-utils/create-user';
import { DBUserRole, toDBUserRole, UserEntity } from './user.entity';

function setup(user: User = createUser()) {
  const columns = getMetadataArgsStorage().filterColumns(UserEntity);
  const getColumn = (propertyName: string) =>
    columns.find((column) => column.propertyName === propertyName);

  return { user, entity: UserEntity.fromModel(user), getColumn };
}

describe('UserEntity', () => {
  describe('fromModel', () => {
    it('takes the identity and name from the model', () => {
      const { user, entity } = setup();

      expect(entity).toBeInstanceOf(UserEntity);
      expect(entity.id).toBe(user.id);
      expect(entity.displayName).toBe(user.displayName);
    });

    it('does not share its lists with the model', () => {
      const { user, entity } = setup();

      expect(entity.contact).not.toBe(user.contact);
      expect(entity.roles).not.toBe(user.roles);
    });
  });

  describe('fromDraft', () => {
    it('leaves the id to the database', () => {
      const { user } = setup();

      expect(UserEntity.fromDraft(user).id).toBeUndefined();
    });

    it('converts a draft like a model, without the id', () => {
      const { user } = setup();
      const draft = {
        displayName: user.displayName,
        email: user.email,
        contact: user.contact,
        roles: user.roles,
      };

      expect(UserEntity.fromDraft(draft).toModel()).toEqual({
        ...draft,
        id: undefined,
      });
    });
  });

  describe('toDBUserRole', () => {
    it('gives the role that entities store for every model role', () => {
      const { user } = setup();

      expect(user.roles.map(toDBUserRole)).toEqual(
        UserEntity.fromModel(user).roles,
      );
    });
  });

  describe('toModel', () => {
    it('restores the model it was created from', () => {
      const { user, entity } = setup();

      expect(entity.toModel()).toEqual(user);
    });

    it('restores a user without contacts or roles', () => {
      const { user, entity } = setup(createUser({ contact: [], roles: [] }));

      expect(entity.toModel()).toEqual(user);
    });

    it('does not share its lists with the entity', () => {
      const { entity } = setup();
      const model = entity.toModel();

      expect(model.contact).not.toBe(entity.contact);
      expect(model.roles).not.toBe(entity.roles);
    });
  });

  describe('storage', () => {
    it('identifies a user by its id', () => {
      const { getColumn } = setup();

      expect(getColumn('id')?.options.primary).toBe(true);
    });

    it('stores roles as a list restricted to the stored roles', () => {
      const { getColumn } = setup();
      const roles = getColumn('roles');

      expect(roles?.options.array).toBe(true);
      expect(roles?.options.enum).toBe(DBUserRole);
    });
  });
});
