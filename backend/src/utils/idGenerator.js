import { Counter } from '../models/Counter.js';

export async function getNextSequenceId(key, prefix, padLength = 4) {
  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  const padded = String(counter.seq).padStart(padLength, '0');
  return `${prefix}-${padded}`;
}
