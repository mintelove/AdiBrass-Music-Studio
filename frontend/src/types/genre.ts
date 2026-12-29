export type GenreStatus = 'Active' | 'Inactive';

export interface MusicGenre {
  id: string;
  name: string;
  normalizedName: string;
  description: string;
  status: GenreStatus;
  isSeeded: boolean;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GenrePayload {
  name: string;
  description?: string;
}
