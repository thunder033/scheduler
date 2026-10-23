import type { z } from 'zod';
import type {
  ContactSchema,
  UserChangesSchema,
  UserDraftSchema,
  UserSchema,
} from './user.schema';

export enum UserRole {
  Coordinator = 'coordinator',
  Member = 'member',
  Prospect = 'prospect',
}

export enum ContactMethod {
  Phone = 'phone',
  Signal = 'signal',
  WhatsApp = 'whatsapp',
}

// The types are inferred from the schemas (type-only imports, so nothing of Zod is bundled)
export type Contact = z.infer<typeof ContactSchema>;

export type User = z.infer<typeof UserSchema>;

export type UserDraft = z.infer<typeof UserDraftSchema>;

export type UserChanges = z.infer<typeof UserChangesSchema>;
