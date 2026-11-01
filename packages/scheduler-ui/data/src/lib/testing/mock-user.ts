import { ContactMethod, User, UserRole } from '@scheduler/models';
import { UserDraft } from '../user/user.service';
import { nextMockId } from './mock-id';

const DEFAULT_DISPLAY_NAME = 'Mock User';
const EMAIL_DOMAIN = 'example.com';
const DEFAULT_EMAIL = `mock.user@${EMAIL_DOMAIN}`;
const DEFAULT_CONTACT_VALUE = '555-0100';

function createMockUserDraft(overrides: Partial<UserDraft> = {}): UserDraft {
  return {
    displayName: DEFAULT_DISPLAY_NAME,
    email: DEFAULT_EMAIL,
    contact: [{ method: ContactMethod.Phone, value: DEFAULT_CONTACT_VALUE }],
    roles: [UserRole.Member],
    ...overrides,
  };
}

function createMockUser(overrides: Partial<User> = {}): User {
  const id = nextMockId('user');
  return {
    id,
    // Unique per user, as e-mails identify users
    ...createMockUserDraft({ email: `${id}@${EMAIL_DOMAIN}` }),
    ...overrides,
  };
}

/** Creates a user without an id, as it is before the service creates it */
export const mockUserDraft = createMockUserDraft;

/** Creates a user; the seeded users, one per role, are properties of the factory */
export const mockUser = Object.assign(createMockUser, {
  COORDINATOR: createMockUser({
    displayName: 'Mock Coordinator',
    email: `coordinator@${EMAIL_DOMAIN}`,
    contact: [{ method: ContactMethod.Phone, value: '555-0100' }],
    roles: [UserRole.Coordinator],
  }),
  MEMBER: createMockUser({
    displayName: 'Mock Member',
    email: `member@${EMAIL_DOMAIN}`,
    contact: [{ method: ContactMethod.Signal, value: '555-0101' }],
    roles: [UserRole.Member],
  }),
  PROSPECT: createMockUser({
    displayName: 'Mock Prospect',
    email: `prospect@${EMAIL_DOMAIN}`,
    contact: [{ method: ContactMethod.WhatsApp, value: '555-0102' }],
    roles: [UserRole.Prospect],
  }),
});
