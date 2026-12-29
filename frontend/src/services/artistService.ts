import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type {
  Artist,
  ArtistPayload,
  ArtistPaymentRecord,
  ArtistSearchResult,
  ArtistFinancialCorrectionPayload,
  CompleteArtistUpdatePayload,
  PaginationMeta,
  QuickRegisterPayload,
  StudioOverviewData,
} from '../types/artist';
import type { MusicProject } from '../types/project';

export interface ListArtistsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  genre?: string;
  sort?: string;
  dateFrom?: string;
  dateTo?: string;
  dateField?: 'any' | 'registration' | 'recording' | 'appointment';
  scheduleFilter?: '' | 'upcoming' | 'overdue' | 'completed' | 'rescheduled';
}

export const artistService = {
  async list(params: ListArtistsParams = {}) {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search) qs.set('search', params.search);
    if (params.status) qs.set('status', params.status);
    if (params.genre) qs.set('genre', params.genre);
    if (params.sort) qs.set('sort', params.sort);
    if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params.dateTo) qs.set('dateTo', params.dateTo);
    if (params.dateField) qs.set('dateField', params.dateField);
    if (params.scheduleFilter) qs.set('scheduleFilter', params.scheduleFilter);

    const res = await apiRequest<
      ApiSuccess<{ items: Artist[]; pagination: PaginationMeta }>
    >(`/api/artists?${qs.toString()}`);
    return res.data;
  },

  async search(q: string, signal?: AbortSignal): Promise<ArtistSearchResult[]> {
    const qs = new URLSearchParams({ q, limit: '12' });
    const res = await apiRequest<ApiSuccess<{ items: ArtistSearchResult[] }>>(
      `/api/artists/search?${qs.toString()}`,
      { signal }
    );
    return res.data.items;
  },

  async getById(id: string) {
    const res = await apiRequest<
      ApiSuccess<{
        artist: Artist;
        financialSummary: {
          totalProjects: number;
          totalProjectValue: number;
          totalAmountPaid: number;
          outstandingBalance: number;
        };
      }>
    >(`/api/artists/${encodeURIComponent(id)}`);
    return res.data;
  },

  async create(payload: ArtistPayload) {
    const res = await apiRequest<ApiSuccess<{ artist: Artist }>>('/api/artists', {
      method: 'POST',
      body: payload,
    });
    return { artist: res.data.artist, message: res.message || 'Artist registered.' };
  },

  async quickRegister(payload: QuickRegisterPayload) {
    const res = await apiRequest<
      ApiSuccess<{
        artist: Artist;
        project: MusicProject;
        payment: { paymentId: string; receiptNumber: string; amount: number } | null;
        appointment: { appointmentId: string; appointmentDate: string; startTime: string; endTime: string } | null;
      }>
    >('/api/artists/quick-register', {
      method: 'POST',
      body: payload,
    });
    return { ...res.data, message: res.message || 'Artist registered successfully.' };
  },

  async update(id: string, payload: ArtistPayload) {
    const res = await apiRequest<ApiSuccess<{ artist: Artist }>>(
      `/api/artists/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: payload,
      }
    );
    return { artist: res.data.artist, message: res.message || 'Artist updated.' };
  },

  async updateComplete(id: string, payload: CompleteArtistUpdatePayload) {
    const res = await apiRequest<
      ApiSuccess<{ artistId: string; changedFields: string[]; warnings: string[] }>
    >(`/api/artists/${encodeURIComponent(id)}/complete`, {
      method: 'PUT',
      body: payload,
    });
    return { ...res.data, message: res.message || 'Artist profile updated.' };
  },

  async correctFinancials(id: string, payload: ArtistFinancialCorrectionPayload) {
    const res = await apiRequest<
      ApiSuccess<{
        artistId: string;
        projectId: string;
        changedFields: string[];
        transactionMode: string;
        previousState: {
          totalProjectPrice: number;
          initialPayment: number;
          totalPaymentsReceived: number;
          remainingBalance: number;
          paymentStatus: string;
        };
        correctedState: {
          totalProjectPrice: number;
          initialPayment: number;
          totalPaymentsReceived: number;
          totalRefunds: number;
          remainingBalance: number;
          overpaidAmount: number;
          paymentStatus: string;
        };
      }>
    >(`/api/artists/${encodeURIComponent(id)}/financials`, {
      method: 'PUT',
      body: payload,
    });
    return { ...res.data, message: res.message || 'Financial values updated.' };
  },

  async markFullyPaid(id: string, payload: { projectId?: string; reason?: string } = {}) {
    const res = await apiRequest<
      ApiSuccess<{
        artistId: string;
        projectId: string;
        remainingBalance: number;
        paymentStatus: string;
        fakePaymentCreated: boolean;
        transactionMode: string;
      }>
    >(`/api/artists/${encodeURIComponent(id)}/mark-fully-paid`, {
      method: 'POST',
      body: payload,
    });
    return { ...res.data, message: res.message || 'Marked as Fully Paid.' };
  },

  async remove(id: string) {
    const res = await apiRequest<ApiSuccess<{ action: string; projectCount: number }>>(
      `/api/artists/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    return { message: res.message || 'Artist removed.', data: res.data };
  },

  async getProjects(id: string): Promise<MusicProject[]> {
    const res = await apiRequest<ApiSuccess<{ artistId: string; items: MusicProject[] }>>(
      `/api/artists/${encodeURIComponent(id)}/projects`
    );
    return res.data.items;
  },

  async getPayments(id: string) {
    const res = await apiRequest<
      ApiSuccess<{
        artistId: string;
        items: ArtistPaymentRecord[];
        totalAmountPaid: number;
      }>
    >(`/api/artists/${encodeURIComponent(id)}/payments`);
    return res.data;
  },

  async getStudioOverview(): Promise<StudioOverviewData> {
    const res = await apiRequest<ApiSuccess<StudioOverviewData>>('/api/studio/overview');
    return res.data;
  },
};
