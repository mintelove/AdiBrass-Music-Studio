import { MusicGenre } from '../models/MusicGenre.js';
import { normalizeText } from './phone.js';
import { logger } from './logger.js';

export const INITIAL_GENRES = [
  { name: 'Disco', description: 'Upbeat dance and groove-driven productions.' },
  { name: 'Afrobeat', description: 'Contemporary African rhythms and percussion-forward arrangements.' },
  { name: 'Wello', description: 'Traditional Ethiopian Wello musical style and vocal styling.' },
  { name: 'Chichika', description: 'High-energy Ethiopian rhythmic dance music.' },
  { name: 'Waltz', description: 'Classic triple-meter melodic arrangements.' },
  { name: 'Reggae', description: 'Roots, dub, and modern off-beat reggae productions.' },
  { name: 'Wolaitic', description: 'Traditional and contemporary Wolaita music.' },
  { name: 'Other', description: 'Custom or cross-genre studio productions.' },
];

export async function seedInitialGenres() {
  try {
    let inserted = 0;
    for (const genre of INITIAL_GENRES) {
      const normalizedName = normalizeText(genre.name);
      const res = await MusicGenre.updateOne(
        { normalizedName },
        {
          $setOnInsert: {
            name: genre.name,
            normalizedName,
            description: genre.description,
            status: 'Active',
            isSeeded: true,
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount > 0) inserted += 1;
    }
    if (inserted > 0) {
      logger.info(`Seeded ${inserted} initial music genre(s) into MongoDB`);
    }
  } catch (err) {
    logger.error('Failed to seed initial music genres', { reason: err.message });
  }
}
