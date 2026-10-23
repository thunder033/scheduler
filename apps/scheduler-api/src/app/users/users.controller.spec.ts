import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UsersService } from '@scheduler/api/data';
import { createUser, createUsersService } from '@scheduler/api/data/testing';
import { ContactMethod, User, UserRole } from '@scheduler/models';
import { validationProvider } from '../validation.provider';
import { UsersController } from './users.controller';

const STATUS = {
  ok: 200,
  created: 201,
  noContent: 204,
  badRequest: 400,
  notFound: 404,
} as const;

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const NOT_AN_ID = 'not-an-id';

const apps: INestApplication[] = [];

afterAll(() => Promise.all(apps.map((app) => app.close())));

async function setup(seededUsers: User[] = [createUser(), createUser()]) {
  const users = createUsersService(seededUsers);
  const moduleRef = await Test.createTestingModule({
    controllers: [UsersController],
    providers: [{ provide: UsersService, useValue: users }, validationProvider],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.listen(0);
  apps.push(app);
  const baseUrl = await app.getUrl();

  async function request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : undefined) as T,
    };
  }

  return { users, seededUsers, request };
}

const createDraft = () => {
  const { displayName, contact, roles } = createUser({
    displayName: 'New User',
  });
  return { displayName, contact, roles };
};

describe('UsersController', () => {
  describe('GET /users', () => {
    it('lists every user', async () => {
      const { request, seededUsers } = await setup();

      const response = await request('GET', '/users');

      expect(response.status).toBe(STATUS.ok);
      expect(response.body).toEqual(seededUsers);
    });

    it('lists the users that have the requested role', async () => {
      const { request, users, seededUsers } = await setup();
      const [first] = seededUsers;
      const findByRole = vi
        .spyOn(users, 'findByRole')
        .mockResolvedValue([first]);

      const response = await request(
        'GET',
        `/users?role=${UserRole.Coordinator}`,
      );

      expect(findByRole).toHaveBeenCalledWith(UserRole.Coordinator);
      expect(response.body).toEqual([first]);
    });

    it('rejects a role that does not exist', async () => {
      const { request } = await setup();

      const response = await request('GET', '/users?role=wizard');

      expect(response.status).toBe(STATUS.badRequest);
    });
  });

  describe('GET /users/:id', () => {
    it('returns the user', async () => {
      const { request, seededUsers } = await setup();
      const [first] = seededUsers;

      const response = await request('GET', `/users/${first.id}`);

      expect(response.status).toBe(STATUS.ok);
      expect(response.body).toEqual(first);
    });

    it('answers not found for an unknown user', async () => {
      const { request } = await setup();

      const response = await request('GET', `/users/${UNKNOWN_ID}`);

      expect(response.status).toBe(STATUS.notFound);
    });

    it('rejects an id that is not a uuid', async () => {
      const { request } = await setup();

      const response = await request('GET', `/users/${NOT_AN_ID}`);

      expect(response.status).toBe(STATUS.badRequest);
    });
  });

  describe('POST /users', () => {
    it('creates the user under a new id', async () => {
      const { request, seededUsers } = await setup();
      const draft = createDraft();

      const response = await request<User>('POST', '/users', draft);

      expect(response.status).toBe(STATUS.created);
      expect(response.body).toMatchObject(draft);
      expect(seededUsers.map((user) => user.id)).not.toContain(
        response.body.id,
      );
      expect((await request('GET', `/users/${response.body.id}`)).body).toEqual(
        response.body,
      );
    });

    it.each([
      ['an empty name', { displayName: '' }],
      ['an unknown role', { roles: ['wizard'] }],
      [
        'an unknown contact method',
        { contact: [{ method: 'pigeon', value: 'coo' }] },
      ],
      ['a chosen id', { id: UNKNOWN_ID }],
      ['an unknown property', { nickname: 'nick' }],
    ])('rejects a user with %s', async (_, invalid) => {
      const { request, seededUsers } = await setup();

      const response = await request('POST', '/users', {
        ...createDraft(),
        ...invalid,
      });

      expect(response.status).toBe(STATUS.badRequest);
      expect((await request<User[]>('GET', '/users')).body).toHaveLength(
        seededUsers.length,
      );
    });

    it('rejects a user without a name', async () => {
      const { request } = await setup();
      const { contact, roles } = createDraft();

      const response = await request('POST', '/users', { contact, roles });

      expect(response.status).toBe(STATUS.badRequest);
    });
  });

  describe('PATCH /users/:id', () => {
    it('changes the given fields and keeps the rest', async () => {
      const { request, seededUsers } = await setup();
      const [first] = seededUsers;
      const changes = { displayName: 'Renamed' };

      const response = await request('PATCH', `/users/${first.id}`, changes);

      expect(response.status).toBe(STATUS.ok);
      expect(response.body).toEqual({ ...first, ...changes });
      expect((await request('GET', `/users/${first.id}`)).body).toEqual({
        ...first,
        ...changes,
      });
    });

    it('can replace the contacts', async () => {
      const { request, seededUsers } = await setup();
      const [first] = seededUsers;
      const contact = [{ method: ContactMethod.Phone, value: 'new-phone' }];

      const response = await request('PATCH', `/users/${first.id}`, {
        contact,
      });

      expect(response.body).toEqual({ ...first, contact });
    });

    it.each([
      ['an empty name', { displayName: '' }],
      ['an unknown role', { roles: ['wizard'] }],
      ['a chosen id', { id: UNKNOWN_ID }],
    ])('rejects changes with %s', async (_, invalid) => {
      const { request, seededUsers } = await setup();
      const [first] = seededUsers;

      const response = await request('PATCH', `/users/${first.id}`, invalid);

      expect(response.status).toBe(STATUS.badRequest);
      expect((await request('GET', `/users/${first.id}`)).body).toEqual(first);
    });

    it('answers not found for an unknown user', async () => {
      const { request } = await setup();

      const response = await request('PATCH', `/users/${UNKNOWN_ID}`, {});

      expect(response.status).toBe(STATUS.notFound);
    });

    it('rejects an id that is not a uuid', async () => {
      const { request } = await setup();

      const response = await request('PATCH', `/users/${NOT_AN_ID}`, {});

      expect(response.status).toBe(STATUS.badRequest);
    });
  });

  describe('DELETE /users/:id', () => {
    it('removes the user without returning anything', async () => {
      const { request, seededUsers } = await setup();
      const [first, second] = seededUsers;

      const response = await request('DELETE', `/users/${first.id}`);

      expect(response.status).toBe(STATUS.noContent);
      expect(response.body).toBeUndefined();
      expect((await request('GET', '/users')).body).toEqual([second]);
    });

    it('answers not found for an unknown user', async () => {
      const { request } = await setup();

      const response = await request('DELETE', `/users/${UNKNOWN_ID}`);

      expect(response.status).toBe(STATUS.notFound);
    });

    it('rejects an id that is not a uuid', async () => {
      const { request } = await setup();

      const response = await request('DELETE', `/users/${NOT_AN_ID}`);

      expect(response.status).toBe(STATUS.badRequest);
    });
  });
});
