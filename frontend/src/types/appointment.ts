export type AppointmentType =
  | 'Single Recording'
  | 'Album Recording'
  | 'Vocal Recording'
  | 'Instrument Recording'
  | 'Other';

export type ContactStatus =
  | 'Not Contacted'
  | 'Contacted'
  | 'Confirmed'
  | 'Rescheduling Requested'
  | 'Cancelled';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'Artist Arrived'
  | 'Recording Started'
  | 'Recording Completed'
  | 'Rescheduled'
  | 'Cancelled'
  | 'No Show';

export const APPOINTMENT_TYPES: AppointmentType[] = [
  'Single Recording',
  'Album Recording',
  'Vocal Recording',
  'Instrument Recording',
  'Other',
];

export const CONTACT_STATUSES: ContactStatus[] = [
  'Not Contacted',
  'Contacted',
  'Confirmed',
  'Rescheduling Requested',
  'Cancelled',
];

export const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Artist Arrived',
  'Recording Started',
  'Recording Completed',
  'Rescheduled',
  'Cancelled',
  'No Show',
];

export interface AppointmentStatusHistoryEntry {
  previousStatus: string | null;
  status: string;
  changedAt: string;
  note: string;
  changedBy: string;
}

export interface RescheduleHistoryEntry {
  previousDate: string;
  previousStartTime: string;
  previousEndTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  reason: string;
  changedAt: string;
  changedBy: string;
}

export interface Appointment {
  id: string;
  appointmentId: string;
  artistObjectId: string;
  artistId: string;
  artistNameSnapshot: string;
  artistPhoneSnapshot: string;
  projectObjectId: string;
  projectId: string;
  projectNameSnapshot: string;
  projectType: 'Single' | 'Album';
  genreId: string;
  genreName: string;
  appointmentDate: string; // canonical YYYY-MM-DD in Africa/Addis_Ababa
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  startDateTime: string; // UTC ISO
  endDateTime: string; // UTC ISO
  durationMinutes: number;
  timezone: string;
  appointmentType: AppointmentType;
  priority: 'Normal' | 'Urgent';
  studioRoom: string;
  contactStatus: ContactStatus;
  appointmentStatus: AppointmentStatus;
  producerNotes: string;
  reminderSettings: {
    enabled: boolean;
    minutesBefore: number;
  };
  statusHistory: AppointmentStatusHistoryEntry[];
  rescheduleHistory: RescheduleHistoryEntry[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  recordingStartedAt?: string | null;
  missedDetectedAt?: string | null;
  followUpNotes?: Array<{ note: string; addedBy: string; addedAt: string }>;
  paymentStatus?: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overpaid' | 'Refunded' | null;
  remainingBalance?: number | null;
  totalProjectPrice?: number | null;
  totalPaymentsReceived?: number | null;
}

export interface QueueSummaryCounts {
  today: number;
  upcoming: number;
  urgent: number;
  overdue: number;
  completed: number;
  cancelled: number;
}

export interface CreateAppointmentPayload {
  artistId: string;
  projectId: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  appointmentType: AppointmentType;
  priority?: 'Normal' | 'Urgent';
  studioRoom?: string;
  contactStatus?: ContactStatus;
  producerNotes?: string;
  reminderSettings?: { enabled: boolean; minutesBefore: number };
}

export interface UpdateAppointmentPayload {
  appointmentDate: string;
  startTime: string;
  endTime: string;
  appointmentType: AppointmentType;
  priority: 'Normal' | 'Urgent';
  studioRoom: string;
  contactStatus: ContactStatus;
  producerNotes?: string;
  reminderSettings?: { enabled: boolean; minutesBefore: number };
}
