import { ContactMethod, User, UserRole } from '@scheduler/models';

// The shared user factories belong to the UI scope, which the API cannot depend on

/** A user with every contact method and role, so that a missing conversion shows up. */
export const createUser = (overrides: Partial<User> = {}): User => {
  const id = overrides.id ?? crypto.randomUUID();
  return {
    id,
    displayName: 'Display Name',
    email: `${id}@example.com`,
    contact: Object.values(ContactMethod).map((method) => ({
      method,
      value: `${method}-value`,
    })),
    roles: Object.values(UserRole),
    ...overrides,
  };
};
