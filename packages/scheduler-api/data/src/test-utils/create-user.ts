import { ContactMethod, User, UserRole } from '@scheduler/models';

// The shared user factories belong to the UI scope, which the API cannot depend on

/** A user with every contact method and role, so that a missing conversion shows up. */
export const createUser = (overrides: Partial<User> = {}): User => ({
  id: crypto.randomUUID(),
  displayName: 'Display Name',
  contact: Object.values(ContactMethod).map((method) => ({
    method,
    value: `${method}-value`,
  })),
  roles: Object.values(UserRole),
  ...overrides,
});
