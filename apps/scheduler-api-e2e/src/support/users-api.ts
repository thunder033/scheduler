import { ContactMethod, User, UserDraft, UserRole } from '@scheduler/models';

import { api } from './api-client';

export const USERS_PATH = '/api/users';

const STATUS_CREATED = 201;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isUuid = (value: unknown): boolean =>
  typeof value === 'string' && UUID_PATTERN.test(value);

/** Marks the users made by these tests, so they can be told apart from other data and swept up. */
const E2E_NAME_PREFIX = 'e2e-';

/**
 * A user with every contact method and a unique name, so that tests can tell
 * their users apart from whatever else is in the database.
 */
export const createUserDraft = (
  overrides: Partial<UserDraft> = {},
): UserDraft => {
  const displayName = `${E2E_NAME_PREFIX}${crypto.randomUUID()}`;
  return {
    displayName,
    email: `${displayName}@example.com`,
    contact: Object.values(ContactMethod).map((method) => ({
      method,
      value: `${method}-value`,
    })),
    roles: [UserRole.Member],
    ...overrides,
  };
};

/** Creates a user through the API; {@link deleteCreatedUsers} removes it again. */
export async function createUserViaApi(
  draft: UserDraft = createUserDraft(),
): Promise<User> {
  const response = await api.post<User>(USERS_PATH, draft);
  assert.equal(
    response.status,
    STATUS_CREATED,
    'the test user was not created',
  );
  return response.data;
}

/**
 * Removes every user these tests made. It sweeps by name rather than tracking
 * ids, so it also removes users that a failing test created by mistake or that
 * an aborted run left behind.
 */
export async function deleteCreatedUsers(): Promise<void> {
  const { data: users } = await api.get<User[]>(USERS_PATH);
  await Promise.all(
    users
      .filter((user) => user.displayName.startsWith(E2E_NAME_PREFIX))
      .map((user) => api.delete(`${USERS_PATH}/${user.id}`)),
  );
}
