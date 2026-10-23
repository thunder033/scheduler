import { failedProperties } from '../test-utils/failed-properties';
import { AvailabilityStatus } from './timeslot.model';
import {
  AppointmentSchema,
  AvailabilitySchema,
  TimeslotSchema,
} from './timeslot.schema';

const createTimeslot = (overrides: Record<string, unknown> = {}) => ({
  timeslotId: 'timeslot-1',
  start: '09:00',
  end: '10:30',
  dayOfWeek: 1,
  ...overrides,
});

const createAppointment = (overrides: Record<string, unknown> = {}) => ({
  appointmentId: 'appointment-1',
  timeslotId: 'timeslot-1',
  year: 2026,
  week: 43,
  availabilities: [
    { participantId: 'user-1', status: AvailabilityStatus.Available },
  ],
  confirmedUserIds: ['user-1'],
  ...overrides,
});

describe('TimeslotSchema', () => {
  it('accepts a complete timeslot as it is', () => {
    const timeslot = createTimeslot();

    expect(TimeslotSchema.parse(timeslot)).toEqual(timeslot);
  });

  it.each(['00:00', '09:30', '23:59'])('accepts the time %s', (time) => {
    const timeslot = createTimeslot({ start: time, end: time });

    expect(failedProperties(TimeslotSchema, timeslot)).toEqual([]);
  });

  it.each(['24:00', '9:00', '12:60', '12:5', 'noon', '', 900])(
    'rejects the time %s',
    (time) => {
      const timeslot = createTimeslot({ start: time });

      expect(failedProperties(TimeslotSchema, timeslot)).toEqual(['start']);
    },
  );

  it('validates the end time like the start time', () => {
    const timeslot = createTimeslot({ end: '25:00' });

    expect(failedProperties(TimeslotSchema, timeslot)).toEqual(['end']);
  });

  it.each([1, 4, 7])('accepts the day of the week %s', (dayOfWeek) => {
    const timeslot = createTimeslot({ dayOfWeek });

    expect(failedProperties(TimeslotSchema, timeslot)).toEqual([]);
  });

  it.each([0, 8, -1, 1.5, '1'])(
    'rejects the day of the week %s',
    (dayOfWeek) => {
      const timeslot = createTimeslot({ dayOfWeek });

      expect(failedProperties(TimeslotSchema, timeslot)).toEqual(['dayOfWeek']);
    },
  );

  it('rejects an empty id', () => {
    const timeslot = createTimeslot({ timeslotId: '' });

    expect(failedProperties(TimeslotSchema, timeslot)).toEqual(['timeslotId']);
  });
});

describe('AvailabilitySchema', () => {
  it.each(Object.values(AvailabilityStatus))(
    'accepts the status %s',
    (status) => {
      const availability = { participantId: 'user-1', status };

      expect(failedProperties(AvailabilitySchema, availability)).toEqual([]);
    },
  );

  it('rejects an unknown status', () => {
    const availability = { participantId: 'user-1', status: 'maybe' };

    expect(failedProperties(AvailabilitySchema, availability)).toEqual([
      'status',
    ]);
  });
});

describe('AppointmentSchema', () => {
  it('accepts a complete appointment as it is', () => {
    const appointment = createAppointment({ prospectId: 'user-2' });

    expect(AppointmentSchema.parse(appointment)).toEqual(appointment);
  });

  it('accepts an appointment without a prospect or confirmations', () => {
    const appointment = createAppointment({ confirmedUserIds: [] });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual([]);
  });

  it.each([1, 53])('accepts the week %s', (week) => {
    const appointment = createAppointment({ week });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual([]);
  });

  it.each([0, 54, 1.5, '10'])('rejects the week %s', (week) => {
    const appointment = createAppointment({ week });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual(['week']);
  });

  it.each([2026.5, '2026'])('rejects the year %s', (year) => {
    const appointment = createAppointment({ year });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual(['year']);
  });

  it('rejects an availability with an unknown status', () => {
    const appointment = createAppointment({
      availabilities: [{ participantId: 'user-1', status: 'maybe' }],
    });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual([
      'availabilities',
    ]);
  });

  it('rejects an empty prospect id', () => {
    const appointment = createAppointment({ prospectId: '' });

    expect(failedProperties(AppointmentSchema, appointment)).toEqual([
      'prospectId',
    ]);
  });
});
