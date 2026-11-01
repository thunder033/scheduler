import { failedProperties } from '../test-utils/failed-properties';
import { ContactMethod, UserRole } from './user.model';
import { UserChangesSchema, UserDraftSchema, UserSchema } from './user.schema';

const createDraft = (overrides: Record<string, unknown> = {}) => ({
  displayName: 'Display Name',
  email: 'person@example.com',
  contact: [{ method: ContactMethod.Phone, value: 'phone-value' }],
  roles: [UserRole.Member],
  ...overrides,
});

const createUser = (overrides: Record<string, unknown> = {}) =>
  createDraft({ id: 'user-1', ...overrides });

describe('UserDraftSchema', () => {
  it('accepts a complete draft as it is', () => {
    const draft = createDraft();

    expect(UserDraftSchema.parse(draft)).toEqual(draft);
  });

  it('accepts a draft without contacts or roles', () => {
    const draft = createDraft({ contact: [], roles: [] });

    expect(failedProperties(UserDraftSchema, draft)).toEqual([]);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['not text', 42],
  ])('rejects a display name that is %s', (_, displayName) => {
    const draft = createDraft({ displayName });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['displayName']);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['not an address', 'not-an-email'],
    ['without a domain', 'person@'],
    ['not text', 42],
  ])('rejects an e-mail that is %s', (_, email) => {
    const draft = createDraft({ email });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['email']);
  });

  it.each([
    ['not a list', UserRole.Member],
    ['an unknown role', ['not-a-role']],
    ['partly unknown', [UserRole.Member, 'not-a-role']],
  ])('rejects roles that are %s', (_, roles) => {
    const draft = createDraft({ roles });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['roles']);
  });

  it.each([
    ['not a list', 'phone-value'],
    ['an unknown method', [{ method: 'pigeon', value: 'coo' }]],
    ['a missing value', [{ method: ContactMethod.Signal }]],
    ['an empty value', [{ method: ContactMethod.Signal, value: '' }]],
    [
      'an unknown property',
      [{ method: ContactMethod.Signal, value: 'x', verified: true }],
    ],
  ])('rejects contacts that are %s', (_, contact) => {
    const draft = createDraft({ contact });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['contact']);
  });

  it('rejects an id, which is generated rather than chosen', () => {
    const draft = createDraft({ id: 'chosen-id' });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['id']);
  });

  it('rejects a property it does not know', () => {
    const draft = createDraft({ nickname: 'nick' });

    expect(failedProperties(UserDraftSchema, draft)).toEqual(['nickname']);
  });
});

describe('UserChangesSchema', () => {
  it('accepts no changes', () => {
    expect(failedProperties(UserChangesSchema, {})).toEqual([]);
  });

  it('accepts some of the fields', () => {
    const changes = { roles: [UserRole.Prospect] };

    expect(UserChangesSchema.parse(changes)).toEqual(changes);
  });

  it('accepts a new e-mail', () => {
    const changes = { email: 'new-person@example.com' };

    expect(UserChangesSchema.parse(changes)).toEqual(changes);
  });

  it('still validates the fields it is given', () => {
    const changes = {
      displayName: '',
      email: 'not-an-email',
      roles: ['not-a-role'],
    };

    expect(failedProperties(UserChangesSchema, changes)).toEqual([
      'displayName',
      'email',
      'roles',
    ]);
  });

  it('rejects an id', () => {
    expect(failedProperties(UserChangesSchema, { id: 'other-id' })).toEqual([
      'id',
    ]);
  });
});

describe('UserSchema', () => {
  it('accepts a complete user as it is', () => {
    const user = createUser();

    expect(UserSchema.parse(user)).toEqual(user);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('rejects an id that is %s', (_, id) => {
    const user = createUser({ id });

    expect(failedProperties(UserSchema, user)).toEqual(['id']);
  });

  it('accepts ids that are not uuids', () => {
    const user = createUser({ id: 'user-17' });

    expect(failedProperties(UserSchema, user)).toEqual([]);
  });
});
