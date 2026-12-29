import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { GenrePayload, GenreStatus, MusicGenre } from '../types/genre';

export const genreService = {
  async list(params: { status?: GenreStatus; q?: string } = {}): Promise<MusicGenre[]> {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    const res = await apiRequest<ApiSuccess<{ items: MusicGenre[] }>>(`/api/genres${query}`);
    return res.data.items;
  },

  async create(payload: GenrePayload) {
    const res = await apiRequest<ApiSuccess<{ genre: MusicGenre }>>('/api/genres', {
      method: 'POST',
      body: payload,
    });
    return { genre: res.data.genre, message: res.message || 'Genre created.' };
  },

  async update(id: string, payload: GenrePayload) {
    const res = await apiRequest<ApiSuccess<{ genre: MusicGenre }>>(
      `/api/genres/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: payload,
      }
    );
    return { genre: res.data.genre, message: res.message || 'Genre updated.' };
  },

  async setStatus(id: string, status: GenreStatus) {
    const res = await apiRequest<ApiSuccess<{ genre: MusicGenre }>>(
      `/api/genres/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: { status },
      }
    );
    return { genre: res.data.genre, message: res.message || 'Genre status updated.' };
  },
};
