import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { PaginationMeta } from '../types/artist';
import type { MusicProject } from '../types/project';
import type {
  Appointment,
  AppointmentStatus,
  ContactStatus,
  CreateAppointmentPayload,
  QueueSummaryCounts,
  UpdateAppointmentPayload,
} from '../types/appointment';

export interface ListAppointmentsParams {
  page?: number;
  limit?: number;
  search?: string;
  date?: string;
  fromDate?: string;
  toDate?: string;
  artistId?: string;
  projectId?: string;
  genreId?: string;
  projectType?: 'Single' | 'Album' | '';
  priority?: 'Normal' | 'Urgent' | '';
  appointmentStatus?: AppointmentStatus | '';
  contactStatus?: ContactStatus | '';
  includeSummary?: 'true' | 'false';
  sort?: string;
}

function toQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  return qs.toString() ? `?${qs.toString()}` : '';
}

export const appointmentService = {
  async list(params: ListAppointmentsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{
        items: Appointment[];
        summary?: QueueSummaryCounts;
        pagination: PaginationMeta;
      }>
    >(`/api/appointments${toQuery({ ...params })}`);
    return res.data;
  },

  async getToday() {
    const res = await apiRequest<
      ApiSuccess<{ date: string; timezone: string; items: Appointment[] }>
    >('/api/appointments/today');
    return res.data;
  },

  async getDailyQueue() {
    const res = await apiRequest<
      ApiSuccess<{
        date: string;
        tomorrow: string;
        nextWeekEnd: string;
        timezone: string;
        generatedAt: string;
        today: Appointment[];
        upcoming: Appointment[];
        unconfirmed: Appointment[];
        missed: Appointment[];
        inProgress: Appointment[];
        counts?: {
          today: number;
          upcoming: number;
          unconfirmed: number;
          missed: number;
          inProgress: number;
        };
      }>
    >('/api/appointments/daily-queue');
    return res.data;
  },

  async addFollowUpNote(id: string, note: string) {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}/follow-up`,
      { method: 'POST', body: { note } }
    );
    return { appointment: res.data.appointment, message: res.message || 'Follow-up note added.' };
  },

  async getUpcoming(params: ListAppointmentsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{
        fromDate: string;
        toDate: string;
        items: Appointment[];
        pagination: PaginationMeta;
      }>
    >(`/api/appointments/upcoming${toQuery({ ...params })}`);
    return res.data;
  },

  async getCompleted(params: ListAppointmentsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: Appointment[]; pagination: PaginationMeta }>
    >(`/api/appointments/completed${toQuery({ ...params })}`);
    return res.data;
  },

  async getUnscheduledProjects(params: {
    page?: number;
    limit?: number;
    search?: string;
    priority?: string;
    projectType?: string;
  } = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: MusicProject[]; pagination: PaginationMeta }>
    >(`/api/appointments/unscheduled-projects${toQuery({ ...params })}`);
    return res.data;
  },

  async getById(id: string): Promise<Appointment> {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}`
    );
    return res.data.appointment;
  },

  async create(payload: CreateAppointmentPayload) {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      '/api/appointments',
      { method: 'POST', body: payload }
    );
    return { appointment: res.data.appointment, message: res.message || 'Appointment scheduled.' };
  },

  async update(id: string, payload: UpdateAppointmentPayload) {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}`,
      { method: 'PUT', body: payload }
    );
    return { appointment: res.data.appointment, message: res.message || 'Appointment updated.' };
  },

  async reschedule(
    id: string,
    payload: {
      appointmentDate: string;
      startTime: string;
      endTime: string;
      studioRoom?: string;
      priority?: 'Normal' | 'Urgent';
      reason?: string;
    }
  ) {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}/reschedule`,
      { method: 'PATCH', body: payload }
    );
    return { appointment: res.data.appointment, message: res.message || 'Appointment rescheduled.' };
  },

  async updateStatus(id: string, status: AppointmentStatus, note = '') {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { status, note } }
    );
    return { appointment: res.data.appointment, message: res.message || 'Status updated.' };
  },

  async updateContactStatus(id: string, contactStatus: ContactStatus, note = '') {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}/contact-status`,
      { method: 'PATCH', body: { contactStatus, note } }
    );
    return { appointment: res.data.appointment, message: res.message || 'Contact status updated.' };
  },

  async cancel(id: string, reason = 'Cancelled by producer') {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}`,
      { method: 'DELETE', body: { reason } }
    );
    return { appointment: res.data.appointment, message: res.message || 'Appointment cancelled.' };
  },

  async acknowledgeArrival(id: string) {
    const res = await apiRequest<ApiSuccess<{ appointment: Appointment }>>(
      `/api/appointments/${encodeURIComponent(id)}/acknowledge`,
      { method: 'PATCH' }
    );
    return { appointment: res.data.appointment, message: res.message || 'Notification acknowledged.' };
  },
};
