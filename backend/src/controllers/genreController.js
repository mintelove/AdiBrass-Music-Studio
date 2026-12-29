import mongoose from 'mongoose';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject } from '../models/MusicProject.js';
import { escapeRegex, normalizeText } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

export const createGenre = asyncHandler(async (req, res) => {
  const { name, description } = req.validatedBody;
  const normalizedName = normalizeText(name);

  const existing = await MusicGenre.findOne({ normalizedName });
  if (existing) {
    throw new AppError(
      `A music genre named "${existing.name}" already exists.`,
      409,
      'DUPLICATE_GENRE'
    );
  }

  const genre = await MusicGenre.create({
    name,
    normalizedName,
    description: description || '',
    status: 'Active',
    isSeeded: false,
  });

  return res.status(201).json({
    success: true,
    message: `Genre "${genre.name}" created successfully.`,
    data: {
      genre: { ...genre.toJSON(), projectCount: 0 },
    },
  });
});

export const listGenres = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && ['Active', 'Inactive'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  const q = String(req.query.q || req.query.search || '').trim();
  if (q) {
    filter.normalizedName = { $regex: escapeRegex(normalizeText(q)), $options: 'i' };
  }

  const genres = await MusicGenre.find(filter).sort({ name: 1 });
  const counts = await MusicProject.aggregate([
    { $match: { genreId: { $in: genres.map((g) => g._id) } } },
    { $group: { _id: '$genreId', count: { $sum: 1 } } },
  ]);

  const countMap = new Map();
  for (const row of counts) {
    countMap.set(row._id.toString(), row.count);
  }

  return res.status(200).json({
    success: true,
    data: {
      items: genres.map((genre) => ({
        ...genre.toJSON(),
        projectCount: countMap.get(genre._id.toString()) || 0,
      })),
    },
  });
});

export const getGenreById = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid genre ID.', 400, 'INVALID_ID');
  }
  const genre = await MusicGenre.findById(req.params.id);
  if (!genre) {
    throw new AppError('Music genre not found.', 404, 'GENRE_NOT_FOUND');
  }
  const projectCount = await MusicProject.countDocuments({ genreId: genre._id });
  return res.status(200).json({
    success: true,
    data: {
      genre: { ...genre.toJSON(), projectCount },
    },
  });
});

export const updateGenre = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid genre ID.', 400, 'INVALID_ID');
  }
  const genre = await MusicGenre.findById(req.params.id);
  if (!genre) {
    throw new AppError('Music genre not found.', 404, 'GENRE_NOT_FOUND');
  }

  const { name, description } = req.validatedBody;
  const normalizedName = normalizeText(name);
  const duplicate = await MusicGenre.findOne({
    _id: { $ne: genre._id },
    normalizedName,
  });
  if (duplicate) {
    throw new AppError(
      `Another music genre named "${duplicate.name}" already exists.`,
      409,
      'DUPLICATE_GENRE'
    );
  }

  genre.name = name;
  genre.normalizedName = normalizedName;
  genre.description = description || '';
  await genre.save();

  const projectCount = await MusicProject.countDocuments({ genreId: genre._id });
  return res.status(200).json({
    success: true,
    message: 'Music genre updated successfully.',
    data: {
      genre: { ...genre.toJSON(), projectCount },
    },
  });
});

export const updateGenreStatus = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid genre ID.', 400, 'INVALID_ID');
  }
  const genre = await MusicGenre.findById(req.params.id);
  if (!genre) {
    throw new AppError('Music genre not found.', 404, 'GENRE_NOT_FOUND');
  }

  genre.status = req.validatedBody.status;
  await genre.save();

  const projectCount = await MusicProject.countDocuments({ genreId: genre._id });
  return res.status(200).json({
    success: true,
    message: `Genre "${genre.name}" is now ${genre.status}.`,
    data: {
      genre: { ...genre.toJSON(), projectCount },
    },
  });
});
