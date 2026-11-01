import { ContactMethod, User, UserRole } from '@scheduler/models';

import { api } from '../support/api-client';
import {
  createUserDraft,
  createUserViaApi,
  deleteCreatedUsers,
  isUuid,
  USERS_PATH,
} from '../support/users-api';

const STATUS = {
  ok: 200,
  created: 201,
  noContent: 204,
  badRequest: 400,
  notFound: 404,
  conflict: 409,
} as const;

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';
const NOT_AN_ID = 'not-an-id';

afterAll(deleteCreatedUsers);

const pathOf = (id: string) => `${USERS_PATH}/${id}`;

const listUsers = async (role?: UserRole) =>
  (await api.get<User[]>(USERS_PATH, { params: { role } })).data;

async function setup() {
  const user = await createUserViaApi();
  return { user, path: pathOf(user.id) };
}

describe('POST /api/users', () => {
  it('creates the user under a generated id', async () => {
    const draft = createUserDraft();

    const response = await api.post<User>(USERS_PATH, draft);

    expect(response.status).toBe(STATUS.created);
    expect(response.data).toEqual({ ...draft, id: response.data.id });
    expect(isUuid(response.data.id)).toBe(true);
    await api.delete(pathOf(response.data.id));
  });

  it('stores the contacts and roles as given', async () => {
    const draft = createUserDraft({
      contact: Object.values(ContactMethod).map((method) => ({
        method,
        value: `${method}-value`,
      })),
      roles: Object.values(UserRole),
    });
    const user = await createUserViaApi(draft);

    const response = await api.get<User>(pathOf(user.id));

    expect(response.data).toEqual({ ...draft, id: user.id });
  });

  it('stores a user without contacts or roles', async () => {
    const draft = createUserDraft({ contact: [], roles: [] });
    const user = await createUserViaApi(draft);

    const response = await api.get<User>(pathOf(user.id));

    expect(response.data).toEqual({ ...draft, id: user.id });
  });

  it.each([
    ['an empty name', { displayName: '' }],
    ['an invalid e-mail', { email: 'not-an-email' }],
    ['an unknown role', { roles: ['wizard'] }],
    [
      'an unknown contact method',
      { contact: [{ method: 'pigeon', value: 'coo' }] },
    ],
    ['a contact without a value', { contact: [{ method: 'phone' }] }],
    ['a chosen id', { id: UNKNOWN_ID }],
    ['an unknown property', { nickname: 'nick' }],
  ])('rejects a user with %s', async (_, invalid) => {
    const draft = { ...createUserDraft(), ...invalid };

    const response = await api.post(USERS_PATH, draft);

    expect(response.status).toBe(STATUS.badRequest);
    expect((await listUsers()).map((user) => user.displayName)).not.toContain(
      draft.displayName,
    );
  });

  it('rejects a user whose e-mail another user has, whatever its case', async () => {
    const { user } = await setup();
    const draft = createUserDraft({ email: user.email.toUpperCase() });

    const response = await api.post(USERS_PATH, draft);

    expect(response.status).toBe(STATUS.conflict);
  });

  it('rejects a user without a name', async () => {
    const { email, contact, roles } = createUserDraft();

    const response = await api.post(USERS_PATH, { email, contact, roles });

    expect(response.status).toBe(STATUS.badRequest);
  });

  it('rejects a user without an e-mail', async () => {
    const { displayName, contact, roles } = createUserDraft();

    const response = await api.post(USERS_PATH, {
      displayName,
      contact,
      roles,
    });

    expect(response.status).toBe(STATUS.badRequest);
  });
});

describe('GET /api/users', () => {
  it('lists the users', async () => {
    const first = await createUserViaApi();
    const second = await createUserViaApi();

    const users = await listUsers();

    expect(users).toEqual(expect.arrayContaining([first, second]));
  });

  it('lists only the users that have the requested role', async () => {
    const member = await createUserViaApi(
      createUserDraft({ roles: [UserRole.Member] }),
    );
    const prospect = await createUserViaApi(
      createUserDraft({ roles: [UserRole.Prospect] }),
    );
    const both = await createUserViaApi(
      createUserDraft({ roles: [UserRole.Member, UserRole.Prospect] }),
    );

    const prospects = await listUsers(UserRole.Prospect);

    expect(prospects.map((user) => user.id)).toEqual(
      expect.arrayContaining([prospect.id, both.id]),
    );
    expect(prospects.map((user) => user.id)).not.toContain(member.id);
    expect(
      prospects.every((user) => user.roles.includes(UserRole.Prospect)),
    ).toBe(true);
  });

  it('rejects a role that does not exist', async () => {
    const response = await api.get(USERS_PATH, { params: { role: 'wizard' } });

    expect(response.status).toBe(STATUS.badRequest);
  });
});

describe('GET /api/users/:id', () => {
  it('returns the user', async () => {
    const { user, path } = await setup();

    const response = await api.get<User>(path);

    expect(response.status).toBe(STATUS.ok);
    expect(response.data).toEqual(user);
  });

  it('answers not found for an unknown user', async () => {
    const response = await api.get(pathOf(UNKNOWN_ID));

    expect(response.status).toBe(STATUS.notFound);
  });

  it('rejects an id that is not a uuid', async () => {
    const response = await api.get(pathOf(NOT_AN_ID));

    expect(response.status).toBe(STATUS.badRequest);
  });
});

describe('PATCH /api/users/:id', () => {
  it('changes the given fields and keeps the rest', async () => {
    const { user, path } = await setup();
    const changes = { displayName: `${user.displayName}-renamed` };

    const response = await api.patch<User>(path, changes);

    expect(response.status).toBe(STATUS.ok);
    expect(response.data).toEqual({ ...user, ...changes });
    expect((await api.get<User>(path)).data).toEqual({ ...user, ...changes });
  });

  it('changes the e-mail', async () => {
    const { user, path } = await setup();
    const email = `new-${user.email}`;

    const response = await api.patch<User>(path, { email });

    expect(response.data).toEqual({ ...user, email });
  });

  it('rejects an e-mail that another user has and keeps the user', async () => {
    const { user, path } = await setup();
    const other = await createUserViaApi();

    const response = await api.patch(path, { email: other.email });

    expect(response.status).toBe(STATUS.conflict);
    expect((await api.get<User>(path)).data).toEqual(user);
  });

  it('replaces the contacts', async () => {
    const { user, path } = await setup();
    const contact = [{ method: ContactMethod.Signal, value: 'new-signal' }];

    const response = await api.patch<User>(path, { contact });

    expect(response.data).toEqual({ ...user, contact });
  });

  it('replaces the roles, which the role filter then reflects', async () => {
    const { user, path } = await setup();

    await api.patch(path, { roles: [UserRole.Coordinator] });

    const coordinators = await listUsers(UserRole.Coordinator);
    const members = await listUsers(UserRole.Member);
    expect(coordinators.map((u) => u.id)).toContain(user.id);
    expect(members.map((u) => u.id)).not.toContain(user.id);
  });

  it('accepts an empty change', async () => {
    const { user, path } = await setup();

    const response = await api.patch<User>(path, {});

    expect(response.status).toBe(STATUS.ok);
    expect(response.data).toEqual(user);
  });

  it.each([
    ['an empty name', { displayName: '' }],
    ['an invalid e-mail', { email: 'not-an-email' }],
    ['an unknown role', { roles: ['wizard'] }],
    ['a chosen id', { id: UNKNOWN_ID }],
  ])('rejects changes with %s and keeps the user', async (_, invalid) => {
    const { user, path } = await setup();

    const response = await api.patch(path, invalid);

    expect(response.status).toBe(STATUS.badRequest);
    expect((await api.get<User>(path)).data).toEqual(user);
  });

  it('answers not found for an unknown user', async () => {
    const response = await api.patch(pathOf(UNKNOWN_ID), {});

    expect(response.status).toBe(STATUS.notFound);
  });

  it('rejects an id that is not a uuid', async () => {
    const response = await api.patch(pathOf(NOT_AN_ID), {});

    expect(response.status).toBe(STATUS.badRequest);
  });
});

describe('DELETE /api/users/:id', () => {
  it('removes the user without returning anything', async () => {
    const { path } = await setup();

    const response = await api.delete(path);

    expect(response.status).toBe(STATUS.noContent);
    expect(response.data).toBe('');
    expect((await api.get(path)).status).toBe(STATUS.notFound);
  });

  it('answers not found when the user is already gone', async () => {
    const { path } = await setup();
    await api.delete(path);

    const response = await api.delete(path);

    expect(response.status).toBe(STATUS.notFound);
  });

  it('answers not found for an unknown user', async () => {
    const response = await api.delete(pathOf(UNKNOWN_ID));

    expect(response.status).toBe(STATUS.notFound);
  });

  it('rejects an id that is not a uuid', async () => {
    const response = await api.delete(pathOf(NOT_AN_ID));

    expect(response.status).toBe(STATUS.badRequest);
  });
});
