import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto, UpdateUserDto } from './user.dto';
import { ContactMethod, UserRole } from './user.model';

const createPayload = (overrides: Record<string, unknown> = {}) => ({
  displayName: 'Display Name',
  contact: [{ method: ContactMethod.Phone, value: 'phone-value' }],
  roles: [UserRole.Member],
  ...overrides,
});

/** The names of the properties that fail validation for a payload. */
async function setup() {
  const failedProperties = async (
    type: typeof CreateUserDto | typeof UpdateUserDto,
    payload: Record<string, unknown>,
  ) => (await validate(plainToInstance(type, payload))).map((e) => e.property);

  return {
    failedOnCreate: (payload: Record<string, unknown>) =>
      failedProperties(CreateUserDto, payload),
    failedOnUpdate: (payload: Record<string, unknown>) =>
      failedProperties(UpdateUserDto, payload),
  };
}

describe('CreateUserDto', () => {
  it('accepts a complete user', async () => {
    const { failedOnCreate } = await setup();

    expect(await failedOnCreate(createPayload())).toEqual([]);
  });

  it('accepts a user without contacts or roles', async () => {
    const { failedOnCreate } = await setup();

    expect(
      await failedOnCreate(createPayload({ contact: [], roles: [] })),
    ).toEqual([]);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['not text', 42],
  ])('rejects a display name that is %s', async (_, displayName) => {
    const { failedOnCreate } = await setup();

    expect(await failedOnCreate(createPayload({ displayName }))).toEqual([
      'displayName',
    ]);
  });

  it.each([
    ['not a list', UserRole.Member],
    ['an unknown role', ['not-a-role']],
    ['partly unknown', [UserRole.Member, 'not-a-role']],
  ])('rejects roles that are %s', async (_, roles) => {
    const { failedOnCreate } = await setup();

    expect(await failedOnCreate(createPayload({ roles }))).toEqual(['roles']);
  });

  it.each([
    ['not a list', 'phone-value'],
    ['an unknown method', [{ method: 'pigeon', value: 'coo' }]],
    ['a missing value', [{ method: ContactMethod.Signal }]],
    ['an empty value', [{ method: ContactMethod.Signal, value: '' }]],
  ])('rejects contacts that are %s', async (_, contact) => {
    const { failedOnCreate } = await setup();

    expect(await failedOnCreate(createPayload({ contact }))).toEqual([
      'contact',
    ]);
  });
});

describe('UpdateUserDto', () => {
  it('accepts no changes', async () => {
    const { failedOnUpdate } = await setup();

    expect(await failedOnUpdate({})).toEqual([]);
  });

  it('accepts some of the fields', async () => {
    const { failedOnUpdate } = await setup();

    expect(await failedOnUpdate({ roles: [UserRole.Prospect] })).toEqual([]);
  });

  it('still validates the fields it is given', async () => {
    const { failedOnUpdate } = await setup();

    expect(
      await failedOnUpdate({ displayName: '', roles: ['not-a-role'] }),
    ).toEqual(['displayName', 'roles']);
  });
});
