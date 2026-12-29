import { z } from 'zod';
import { PROJECT_STATUSES, TRACK_STATUSES } from '../models/MusicProject.js';

const optionalString = (max = 500) =>
  z.string().trim().max(max).optional().default('');

export const createArtistSchema = z.object({
  fullName: z
    .string({ required_error: 'Artist full name is required.' })
    .trim()
    .min(2, 'Artist full name must be at least 2 characters.')
    .max(120, 'Artist full name is too long.'),
  phoneNumber: z
    .string({ required_error: 'Phone number is required.' })
    .trim()
    .min(7, 'Please enter a valid Ethiopian phone number.')
    .max(30),
  preferredGenreId: z.string().trim().optional().nullable(),
  preferredGenre: z.string().trim().max(80).optional().default(''),
  gender: z.enum(['Male', 'Female', 'Other', '']).optional().default(''),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: 'Please enter a valid email address.',
    })
    .optional()
    .default(''),
  city: optionalString(80),
  secondaryPhoneNumber: optionalString(30),
  profilePicture: z
    .string()
    .trim()
    .max(500)
    .refine(
      (val) =>
        val === '' ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        val.startsWith('/'),
      { message: 'Profile picture must be a valid URL or path.' }
    )
    .optional()
    .default(''),
  preferredLanguage: optionalString(60),
  notes: optionalString(1500),
});

export const updateArtistSchema = createArtistSchema.extend({
  status: z.enum(['Active', 'Inactive', 'Archived']).optional(),
});

export const createGenreSchema = z.object({
  name: z
    .string({ required_error: 'Genre name is required.' })
    .trim()
    .min(2, 'Genre name must be at least 2 characters.')
    .max(60, 'Genre name is too long.'),
  description: optionalString(300),
});

export const updateGenreSchema = createGenreSchema;

export const updateGenreStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive']),
});

const durationSchema = z.object({
  hours: z.coerce.number().int().min(0, 'Hours cannot be negative.').max(500).default(0),
  minutes: z.coerce
    .number()
    .int()
    .min(0, 'Minutes cannot be negative.')
    .max(59, 'Minutes must be between 0 and 59.')
    .default(0),
});

const trackInputSchema = z.object({
  trackName: z
    .string({ required_error: 'Track name is required.' })
    .trim()
    .min(1, 'Track name cannot be empty.')
    .max(140),
  genreId: z.string().trim().optional().nullable(),
  estimatedDuration: durationSchema.optional().default({ hours: 0, minutes: 0 }),
  notes: optionalString(600),
  status: z.enum(TRACK_STATUSES).optional().default('Pending'),
});

export const createProjectSchema = z
  .object({
    artistId: z
      .string({ required_error: 'Please select a registered artist.' })
      .trim()
      .min(1, 'Please select a registered artist.'),
    projectName: z
      .string({ required_error: 'Project name is required.' })
      .trim()
      .min(2, 'Project name must be at least 2 characters.')
      .max(140),
    projectType: z.enum(['Single', 'Album']),
    genreId: z
      .string({ required_error: 'Please select a music genre.' })
      .trim()
      .min(1, 'Please select a music genre.'),
    priority: z.enum(['Normal', 'Urgent']).default('Normal'),
    estimatedDuration: durationSchema,
    totalProjectPrice: z.coerce
      .number({ required_error: 'Total project price is required.' })
      .positive('Total project price must be greater than zero.'),
    initialPayment: z.coerce
      .number()
      .min(0, 'Initial payment cannot be negative.')
      .default(0),
    description: z
      .string({ required_error: 'Project description is required.' })
      .trim()
      .min(3, 'Project description is required.')
      .max(1500),
    notes: optionalString(1500),
    referenceSong: optionalString(240),
    musicalStyle: optionalString(120),
    producerNotes: optionalString(1500),
    tracks: z.array(trackInputSchema).optional().default([]),
  })
  .refine((data) => data.initialPayment <= data.totalProjectPrice, {
    message: 'Initial payment cannot exceed the total project price.',
    path: ['initialPayment'],
  })
  .refine(
    (data) => data.estimatedDuration.hours > 0 || data.estimatedDuration.minutes > 0,
    {
      message: 'Estimated project duration must be greater than 0 minutes.',
      path: ['estimatedDuration'],
    }
  );

export const updateProjectSchema = z
  .object({
    projectName: z.string().trim().min(2).max(140),
    genreId: z.string().trim().min(1),
    priority: z.enum(['Normal', 'Urgent']),
    estimatedDuration: durationSchema,
    totalProjectPrice: z.coerce.number().positive('Total project price must be greater than zero.'),
    initialPayment: z.coerce.number().min(0, 'Initial payment cannot be negative.'),
    description: z.string().trim().min(3).max(1500),
    notes: optionalString(1500),
    referenceSong: optionalString(240),
    musicalStyle: optionalString(120),
    producerNotes: optionalString(1500),
  })
  .refine((data) => data.initialPayment <= data.totalProjectPrice, {
    message: 'Initial payment cannot exceed the total project price.',
    path: ['initialPayment'],
  });

export const updateProjectStatusSchema = z.object({
  status: z.enum(PROJECT_STATUSES),
  note: optionalString(300),
});

export const addTrackSchema = trackInputSchema;
export const updateTrackSchema = trackInputSchema;

export const reorderTracksSchema = z.object({
  orderedTrackIds: z
    .array(z.string().trim().min(1))
    .min(1, 'orderedTrackIds must contain at least one track ID.'),
});

const optionalDateStr = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), {
    message: 'Date must be YYYY-MM-DD.',
  })
  .optional()
  .default('');

const optionalTimeStr = z
  .string()
  .trim()
  .refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), {
    message: 'Time must be HH:mm.',
  })
  .optional()
  .default('');

export const quickRegisterSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Artist name is required.' })
      .trim()
      .min(2, 'Artist name must be at least 2 characters.')
      .max(120, 'Artist name is too long.'),
    phoneNumber: z
      .string({ required_error: 'Phone number is required.' })
      .trim()
      .min(7, 'Please enter a valid Ethiopian phone number.')
      .max(30),
    preferredGenreId: z.string().trim().optional().nullable(),
    preferredGenre: z.string().trim().max(80).optional().default(''),
    recordingType: z.enum(['Single', 'Album']).default('Single'),
    priority: z.enum(['Normal', 'Urgent']).default('Normal'),
    totalProjectPrice: z.coerce
      .number({ required_error: 'Total payment amount is required.' })
      .positive('Total payment must be greater than zero.'),
    initialPayment: z.coerce
      .number()
      .min(0, 'Initial payment cannot be negative.')
      .default(0),
    paymentMethod: z
      .enum(['Cash', 'Bank Transfer', 'Telebirr', 'Other'])
      .optional()
      .default('Cash'),
    sampleRecordingDate: optionalDateStr,
    expectedNextVisitDate: optionalDateStr,
    finalRecordingAppointmentDate: optionalDateStr,
    startTime: optionalTimeStr,
    endTime: optionalTimeStr,
    scheduleNote: optionalString(1000),
    notes: optionalString(1500),
  })
  .refine((data) => data.initialPayment <= data.totalProjectPrice, {
    message: 'Initial payment cannot exceed the total payment.',
    path: ['initialPayment'],
  })
  .refine(
    (data) => {
      if (!data.finalRecordingAppointmentDate) return true;
      const start = data.startTime || '10:00';
      const end = data.endTime || '11:30';
      return end > start;
    },
    {
      message: 'Appointment end time must be after start time.',
      path: ['endTime'],
    }
  );
