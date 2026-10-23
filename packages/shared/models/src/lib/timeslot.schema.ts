import { z } from 'zod';
import { AvailabilityStatus } from './timeslot.model';

/*
 * The schemas behind the timeslot types in `timeslot.model.ts`, exported from
 * `@scheduler/models/schemas`.
 */

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MONDAY = 1;
const SUNDAY = 7;
const FIRST_WEEK = 1;
const LAST_WEEK = 53;

const idSchema = z.string().min(1);

/** 24h time - 00:00 */
const timeSchema = z.string().regex(TIME_PATTERN);

export const TimeslotSchema = z.object({
  timeslotId: idSchema,
  start: timeSchema,
  end: timeSchema,
  /** ISO 8601 day of week - 1 (Monday) to 7 (Sunday) */
  dayOfWeek: z.number().int().min(MONDAY).max(SUNDAY),
});

export const AvailabilitySchema = z.object({
  participantId: idSchema,
  status: z.enum(AvailabilityStatus),
});

export const AppointmentSchema = z.object({
  appointmentId: idSchema,
  timeslotId: idSchema,

  /** ISO week-numbering year */
  year: z.number().int(),
  /** ISO week number 1 - 53 */
  week: z.number().int().min(FIRST_WEEK).max(LAST_WEEK),

  availabilities: z.array(AvailabilitySchema),
  /** A list of user IDs confirmed to be present at the appointment */
  confirmedUserIds: z.array(idSchema),
  prospectId: idSchema.optional(),
});
