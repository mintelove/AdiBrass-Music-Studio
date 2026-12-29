export type ArtistStatus = 'Active' | 'Inactive' | 'Archived';

export interface ArtistLatestProject {
  id: string;
  projectId: string;
  projectName: string;
  projectType: 'Single' | 'Album';
  genreName: string;
  priority: 'Normal' | 'Urgent';
  status: string;
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Refunded';
  totalProjectPrice: number;
  totalPaymentsReceived: number;
  remainingBalance: number;
  sampleRecordingDate: string | null;
  expectedNextVisitDate: string | null;
  finalRecordingAppointmentDate: string | null;
  activeAppointmentId: string | null;
}

export interface Artist {
  id: string;
  artistId: string;
  fullName: string;
  normalizedFullName: string;
  phoneNumber: string;
  normalizedPhoneNumber: string;
  secondaryPhoneNumber: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  email: string;
  city: string;
  preferredLanguage: string;
  preferredGenreId: string | null;
  preferredGenre: string;
  profilePicture: string;
  notes: string;
  status: ArtistStatus;
  totalProjects: number;
  totalProjectValue: number;
  totalAmountPaid: number;
  outstandingBalance: number;
  latestProject?: ArtistLatestProject | null;
  lastRecordingDate?: string | null;
  firstScheduleDate?: string | null;
  nextScheduledVisit?: string | null;
  nextAppointment?: {
    appointmentId: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    appointmentStatus: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuickRegisterPayload {
  fullName: string;
  phoneNumber: string;
  preferredGenreId?: string | null;
  preferredGenre?: string;
  recordingType: 'Single' | 'Album';
  priority: 'Normal' | 'Urgent';
  totalProjectPrice: number;
  initialPayment: number;
  paymentMethod?: 'Cash' | 'Bank Transfer' | 'Telebirr' | 'Other';
  sampleRecordingDate?: string;
  expectedNextVisitDate?: string;
  finalRecordingAppointmentDate?: string;
  startTime?: string;
  endTime?: string;
  scheduleNote?: string;
  notes?: string;
}

export interface ArtistSearchResult {
  id: string;
  artistId: string;
  fullName: string;
  phoneNumber: string;
  preferredGenre: string;
  preferredGenreId: string | null;
  status: ArtistStatus;
  totalProjects: number;
  outstandingBalance: number;
}

export interface ArtistPayload {
  fullName: string;
  phoneNumber: string;
  preferredGenreId?: string | null;
  preferredGenre?: string;
  gender?: 'Male' | 'Female' | 'Other' | '';
  email?: string;
  city?: string;
  secondaryPhoneNumber?: string;
  profilePicture?: string;
  preferredLanguage?: string;
  notes?: string;
  status?: ArtistStatus;
}

export interface ArtistPaymentRecord {
  id: string;
  paymentDate: string;
  projectObjectId: string;
  projectId: string;
  projectName: string;
  amountPaid: number;
  paymentMethod: string;
  receiptNumber: string | null;
  notes: string;
  source: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StudioOverviewData {
  activePhases: string[];
  todayDate?: string;
  tomorrowDate?: string;
  counts: {
    artists: number;
    singles: number;
    albums: number;
    totalProjects: number;
    activeGenres: number;
    todaySessions?: number;
    tomorrowSessions?: number;
    upcomingSessions?: number;
    overdueSessions?: number;
    urgentCount?: number;
    unscheduledProjects?: number;
  };
  todayQueue?: Array<{
    id: string;
    appointmentId: string;
    artistId: string;
    artistNameSnapshot: string;
    artistPhoneSnapshot: string;
    projectId: string;
    projectNameSnapshot: string;
    projectType: 'Single' | 'Album';
    genreName: string;
    startTime: string;
    endTime: string;
    priority: 'Normal' | 'Urgent';
    appointmentStatus: string;
    contactStatus: string;
    paymentStatus?: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Refunded';
    remainingBalance?: number;
    totalProjectPrice?: number;
    totalPaymentsReceived?: number;
    scheduleVersion?: number;
    arrivalAcknowledgedAt?: string | null;
    arrivalAcknowledgedBy?: string;
    arrivalAcknowledgedVersion?: number | null;
    isArrivalAcknowledged?: boolean;
  }>;
  financials: {
    currency: string;
    totalProjectValue: number;
    totalAmountPaid: number;
    outstandingBalance: number;
    outstandingArtistsCount?: number;
    fullyPaidArtistsCount?: number;
    partiallyPaidArtistsCount?: number;
    unpaidArtistsCount?: number;
  };
  income?: {
    today: number;
    thisWeek: number;
    thisMonth: number;
    totalPayments: number;
    totalRefunds: number;
    totalExpenses: number;
    netIncome: number;
  };
  trend7Days?: Array<{ date: string; income: number }>;
  dailySeries?: Array<{ label: string; income: number }>;
  monthlySeries?: Array<{ label: string; income: number }>;
  recentTransactions?: Array<{
    id: string;
    paymentId: string;
    receiptNumber: string;
    artistId: string;
    artistName: string;
    projectName: string;
    amount: number;
    paymentDate: string;
    paymentMethod: string;
    status: string;
  }>;
}
