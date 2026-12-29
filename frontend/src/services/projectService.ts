import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { PaginationMeta } from '../types/artist';
import type {
  CreateProjectPayload,
  MusicProject,
  ProjectStatus,
  TrackPayload,
  UpdateProjectPayload,
} from '../types/project';

export interface ListProjectsParams {
  page?: number;
  limit?: number;
  search?: string;
  projectType?: 'Single' | 'Album';
  artistId?: string;
  genreId?: string;
  priority?: 'Normal' | 'Urgent';
  status?: ProjectStatus | '';
  fromDate?: string;
  toDate?: string;
  sort?: string;
}

function buildQuery(params: ListProjectsParams) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  return qs.toString() ? `?${qs.toString()}` : '';
}

export const projectService = {
  async list(params: ListProjectsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: MusicProject[]; pagination: PaginationMeta }>
    >(`/api/projects${buildQuery(params)}`);
    return res.data;
  },

  async listSingles(params: ListProjectsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: MusicProject[]; pagination: PaginationMeta }>
    >(`/api/projects/singles${buildQuery(params)}`);
    return res.data;
  },

  async listAlbums(params: ListProjectsParams = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: MusicProject[]; pagination: PaginationMeta }>
    >(`/api/projects/albums${buildQuery(params)}`);
    return res.data;
  },

  async getById(id: string): Promise<MusicProject> {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(id)}`
    );
    return res.data.project;
  },

  async create(payload: CreateProjectPayload) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>('/api/projects', {
      method: 'POST',
      body: payload,
    });
    return { project: res.data.project, message: res.message || 'Project created.' };
  },

  async update(id: string, payload: UpdateProjectPayload) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: payload,
      }
    );
    return { project: res.data.project, message: res.message || 'Project updated.' };
  },

  async updateStatus(id: string, status: ProjectStatus, note = '') {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: { status, note },
      }
    );
    return { project: res.data.project, message: res.message || 'Status updated.' };
  },

  async addTrack(projectId: string, payload: TrackPayload) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(projectId)}/tracks`,
      {
        method: 'POST',
        body: payload,
      }
    );
    return { project: res.data.project, message: res.message || 'Track added.' };
  },

  async updateTrack(projectId: string, trackId: string, payload: TrackPayload) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(projectId)}/tracks/${encodeURIComponent(trackId)}`,
      {
        method: 'PUT',
        body: payload,
      }
    );
    return { project: res.data.project, message: res.message || 'Track updated.' };
  },

  async deleteTrack(projectId: string, trackId: string) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(projectId)}/tracks/${encodeURIComponent(trackId)}`,
      {
        method: 'DELETE',
      }
    );
    return { project: res.data.project, message: res.message || 'Track removed.' };
  },

  async reorderTracks(projectId: string, orderedTrackIds: string[]) {
    const res = await apiRequest<ApiSuccess<{ project: MusicProject }>>(
      `/api/projects/${encodeURIComponent(projectId)}/tracks/reorder`,
      {
        method: 'PATCH',
        body: { orderedTrackIds },
      }
    );
    return { project: res.data.project, message: res.message || 'Track order updated.' };
  },
};
