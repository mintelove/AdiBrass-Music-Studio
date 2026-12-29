export type ProjectType = 'Single' | 'Album';
export type ProjectPriority = 'Normal' | 'Urgent';

export type ProjectStatus =
  | 'Registered'
  | 'Planning'
  | 'Awaiting Artist Contact'
  | 'Appointment Scheduled'
  | 'Ready for Recording'
  | 'In Recording'
  | 'Recording Completed'
  | 'Mixing'
  | 'Mastering'
  | 'Completed'
  | 'Cancelled';

export type TrackStatus =
  | 'Pending'
  | 'In Recording'
  | 'Recording Completed'
  | 'Mixing'
  | 'Mastering'
  | 'Completed';

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Registered',
  'Planning',
  'Awaiting Artist Contact',
  'Appointment Scheduled',
  'Ready for Recording',
  'In Recording',
  'Recording Completed',
  'Mixing',
  'Mastering',
  'Completed',
  'Cancelled',
];

export const TRACK_STATUSES: TrackStatus[] = [
  'Pending',
  'In Recording',
  'Recording Completed',
  'Mixing',
  'Mastering',
  'Completed',
];

export interface DurationValue {
  hours: number;
  minutes: number;
  totalMinutes?: number;
}

export interface AlbumTrack {
  trackId: string;
  trackNumber: number;
  trackName: string;
  genreId: string | null;
  genreName: string;
  estimatedDuration: DurationValue;
  notes: string;
  status: TrackStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface StatusHistoryEntry {
  previousStatus: string | null;
  status: ProjectStatus;
  changedAt: string;
  note: string;
  changedBy: string;
}

export interface ProjectArtistRef {
  id: string;
  artistId: string;
  fullName: string;
  phoneNumber: string;
  preferredGenre: string;
  status: string;
}

export interface MusicProject {
  id: string;
  projectId: string;
  artistObjectId: string;
  artistId: string;
  artist?: ProjectArtistRef;
  projectName: string;
  projectType: ProjectType;
  genreId: string;
  genreName: string;
  priority: ProjectPriority;
  estimatedDuration: DurationValue;
  totalProjectPrice: number;
  initialPayment: number;
  totalPaymentsReceived: number;
  remainingBalance: number;
  paymentStatus?: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overpaid' | 'Refunded';
  manualFinancialOverride?: boolean;
  description: string;
  notes: string;
  referenceSong: string;
  musicalStyle: string;
  producerNotes: string;
  status: ProjectStatus;
  statusHistory: StatusHistoryEntry[];
  tracks: AlbumTrack[];
  finalRecordingAppointmentDate: string | null;
  activeAppointmentId?: string | null;
  registrationDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackPayload {
  trackName: string;
  genreId?: string | null;
  estimatedDuration?: { hours: number; minutes: number };
  notes?: string;
  status?: TrackStatus;
}

export interface CreateProjectPayload {
  artistId: string;
  projectName: string;
  projectType: ProjectType;
  genreId: string;
  priority: ProjectPriority;
  estimatedDuration: { hours: number; minutes: number };
  totalProjectPrice: number;
  initialPayment: number;
  description: string;
  notes?: string;
  referenceSong?: string;
  musicalStyle?: string;
  producerNotes?: string;
  tracks?: TrackPayload[];
}

export interface UpdateProjectPayload {
  projectName: string;
  genreId: string;
  priority: ProjectPriority;
  estimatedDuration: { hours: number; minutes: number };
  totalProjectPrice: number;
  initialPayment: number;
  description: string;
  notes?: string;
  referenceSong?: string;
  musicalStyle?: string;
  producerNotes?: string;
}
