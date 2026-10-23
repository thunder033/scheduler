import type { z } from 'zod';
import type {
  AppointmentSchema,
  AvailabilitySchema,
  TimeslotSchema,
} from './timeslot.schema';

export enum AvailabilityStatus {
  Available = 'available',
  IfNeeded = 'if-needed',
  Unavailable = 'unavailable',
}

// The types are inferred from the schemas (type-only imports, so nothing of Zod is bundled)
export type Timeslot = z.infer<typeof TimeslotSchema>;

export type Availability = z.infer<typeof AvailabilitySchema>;

export type Appointment = z.infer<typeof AppointmentSchema>;
