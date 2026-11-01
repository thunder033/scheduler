import { z } from 'zod';
import { ContactMethod, UserRole } from './user.model';

/*
 * The schemas behind the user types in `user.model.ts`, exported from
 * `@scheduler/models/schemas` (not the main entry, so the UI does not bundle
 * Zod until it needs to validate). The request schemas are strict: a property
 * they do not know, such as a client-chosen `id`, is rejected.
 */

export const ContactSchema = z.strictObject({
  method: z.enum(ContactMethod),
  value: z.string().min(1),
});

const userFields = {
  displayName: z.string().min(1),
  // Trimmed and lowercased first, so that one address has one form: e-mails identify users
  email: z.string().trim().toLowerCase().pipe(z.email()),
  contact: z.array(ContactSchema),
  roles: z.array(z.enum(UserRole)),
};

export const UserSchema = z.object({
  id: z.string().min(1),
  ...userFields,
});

/** A user to create: everything but the id, which is generated. */
export const UserDraftSchema = z.strictObject(userFields);

/** Changes to a user: any of the draft's fields. */
export const UserChangesSchema = UserDraftSchema.partial();
