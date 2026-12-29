import mongoose from 'mongoose';
import { Artist } from '../models/Artist.js';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject, PROJECT_STATUSES } from '../models/MusicProject.js';
import { Payment } from '../models/Payment.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { computeProjectFinancials, toSantim } from '../utils/money.js';
import { getAddisAbabaDateStr } from '../utils/dateTime.js';
import { escapeRegex, normalizeText } from '../utils/phone.js';
import {
  buildNotificationIdempotencyKey,
  createNotificationIdempotent,
} from '../services/notificationService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../services/auditService.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function formatDuration(dur = {}) {
  const hours = Math.max(0, Number.parseInt(dur.hours, 10) || 0);
  const minutes = Math.max(0, Math.min(59, Number.parseInt(dur.minutes, 10) || 0));
  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
  };
}

async function resolveProjectByIdentifier(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  if (isValidObjectId(clean)) {
    return MusicProject.findById(clean);
  }
  return MusicProject.findOne({ projectId: clean.toUpperCase() });
}

async function resolveArtistForProject(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  if (isValidObjectId(clean)) {
    return Artist.findOne({ _id: clean, deletedAt: null });
  }
  return Artist.findOne({ artistId: clean.toUpperCase(), deletedAt: null });
}

async function buildTrackObjects(trackInputs, albumProjectId, albumGenre) {
  const tracks = [];
  for (let i = 0; i < trackInputs.length; i += 1) {
    const t = trackInputs[i];
    let genreDoc = albumGenre;
    if (t.genreId && isValidObjectId(t.genreId)) {
      const found = await MusicGenre.findById(t.genreId);
      if (!found) {
        throw new AppError(`Genre for track "${t.trackName}" was not found.`, 400, 'INVALID_GENRE');
      }
      if (found.status !== 'Active') {
        throw new AppError(
          `Genre "${found.name}" is inactive and cannot be assigned to new tracks.`,
          400,
          'INACTIVE_GENRE'
        );
      }
      genreDoc = found;
    }

    const num = i + 1;
    tracks.push({
      trackId: `${albumProjectId}-T${String(num).padStart(2, '0')}`,
      trackNumber: num,
      trackName: t.trackName.trim(),
      genreId: genreDoc._id,
      genreName: genreDoc.name,
      estimatedDuration: formatDuration(t.estimatedDuration),
      notes: t.notes || '',
      status: t.status || 'Pending',
    });
  }
  return tracks;
}

function nextTrackIdForAlbum(album) {
  const maxNum = album.tracks.reduce((max, t) => {
    const match = /-T(\d+)$/.exec(t.trackId || '');
    const n = match ? Number.parseInt(match[1], 10) : 0;
    return Math.max(max, n);
  }, 0);
  return `${album.projectId}-T${String(maxNum + 1).padStart(2, '0')}`;
}

export const createProject = asyncHandler(async (req, res) => {
  const data = req.validatedBody;

  const artist = await resolveArtistForProject(data.artistId);
  if (!artist) {
    throw new AppError(
      'Selected artist was not found. Please select a registered artist.',
      404,
      'ARTIST_NOT_FOUND'
    );
  }

  if (!isValidObjectId(data.genreId)) {
    throw new AppError('Invalid music genre selection.', 400, 'INVALID_GENRE');
  }
  const genre = await MusicGenre.findById(data.genreId);
  if (!genre) {
    throw new AppError('Selected music genre was not found.', 404, 'GENRE_NOT_FOUND');
  }
  if (genre.status !== 'Active') {
    throw new AppError(
      `Genre "${genre.name}" is inactive and cannot be selected for new projects.`,
      400,
      'INACTIVE_GENRE'
    );
  }

  const totalProjectPrice = roundMoney(data.totalProjectPrice);
  const initialPayment = roundMoney(data.initialPayment || 0);
  if (totalProjectPrice <= 0) {
    throw new AppError('Total project price must be greater than zero.', 400, 'INVALID_PRICE');
  }
  if (initialPayment < 0 || initialPayment > totalProjectPrice) {
    throw new AppError(
      'Initial payment must be between 0 ETB and the total project price.',
      400,
      'INVALID_PAYMENT'
    );
  }

  const isAlbum = data.projectType === 'Album';
  const projectId = isAlbum
    ? await getNextSequenceId('project_album', 'ADS-ALB', 4)
    : await getNextSequenceId('project_single', 'ADS-PRJ', 4);

  const tracks =
    isAlbum && data.tracks?.length
      ? await buildTrackObjects(data.tracks, projectId, genre)
      : [];

  const finInit = computeProjectFinancials({
    totalProjectPrice,
    totalPaymentsReceived: initialPayment,
    totalRefunds: 0,
  });

  const project = await MusicProject.create({
    projectId,
    artistObjectId: artist._id,
    artistId: artist.artistId,
    projectName: data.projectName,
    normalizedProjectName: normalizeText(data.projectName),
    projectType: data.projectType,
    genreId: genre._id,
    genreName: genre.name,
    priority: data.priority || 'Normal',
    estimatedDuration: formatDuration(data.estimatedDuration),
    totalProjectPrice: finInit.totalProjectPrice,
    initialPayment,
    totalPaymentsReceived: finInit.totalPaymentsReceived,
    totalRefunds: 0,
    remainingBalance: finInit.remainingBalance,
    paymentStatus: finInit.paymentStatus,
    description: data.description,
    notes: data.notes || '',
    referenceSong: data.referenceSong || '',
    musicalStyle: data.musicalStyle || '',
    producerNotes: data.producerNotes || '',
    status: 'Registered',
    statusHistory: [
      {
        previousStatus: null,
        status: 'Registered',
        changedAt: new Date(),
        note: 'Project registered',
        changedBy: req.admin?.username || 'admin',
      },
    ],
    tracks,
    // Must ALWAYS remain unset at project registration
    finalRecordingAppointmentDate: null,
    registrationDate: new Date(),
  });

  // Record initial deposit in the authoritative payments ledger so receipts work without double counting
  if (initialPayment > 0) {
    const paymentId = await getNextSequenceId('payment', 'ADS-PAY', 4);
    const receiptNumber = await getNextSequenceId('receipt', 'ADS-RCP', 4);
    await Payment.create({
      paymentId,
      receiptNumber,
      idempotencyKey: `prj-init:${project.projectId}`,
      artistObjectId: artist._id,
      artistId: artist.artistId,
      artistNameSnapshot: artist.fullName,
      artistPhoneSnapshot: artist.phoneNumber,
      projectObjectId: project._id,
      projectId: project.projectId,
      projectNameSnapshot: project.projectName,
      projectType: project.projectType,
      amount: initialPayment,
      amountSantim: toSantim(initialPayment),
      agreedProjectPrice: finInit.totalProjectPrice,
      previousPaidAmount: 0,
      previousBalance: finInit.totalProjectPrice,
      totalPaidAfter: initialPayment,
      remainingBalanceAfter: finInit.remainingBalance,
      paymentDate: getAddisAbabaDateStr(project.registrationDate),
      paymentMethod: 'Cash',
      notes: 'Initial deposit recorded at project registration',
      isInitialDeposit: true,
      status: 'Completed',
      createdBy: req.admin?.username || 'admin',
    });
  }

  const populated = await MusicProject.findById(project._id).populate(
    'artistObjectId',
    'artistId fullName phoneNumber preferredGenre status'
  );

  if (project.priority === 'Urgent') {
    await createNotificationIdempotent({
      idempotencyKey: buildNotificationIdempotencyKey({
        scope: 'prj',
        entityId: project.projectId,
        version: 1,
        event: 'urgent_attention',
      }),
      type: 'urgent_project_attention',
      severity: 'urgent',
      title: `Urgent Project Registered: ${project.projectName}`,
      message: `${project.projectType} project ${project.projectId} for ${artist.fullName} is marked Urgent and needs attention.`,
      relatedArtistId: artist.artistId,
      relatedProjectId: project.projectId,
    });
  }

  await logActivity({
    req,
    action: 'project_created',
    module: 'projects',
    targetId: project.projectId,
    details: `Created ${project.projectType} project ${project.projectName} for ${artist.artistId}`,
  });

  return res.status(201).json({
    success: true,
    message: `${data.projectType} project ${project.projectId} created successfully.`,
    data: {
      project: serializeProject(populated),
    },
  });
});

function serializeProject(doc) {
  if (!doc) return null;
  const obj = doc.toJSON();
  if (obj.artistObjectId && typeof obj.artistObjectId === 'object' && obj.artistObjectId.fullName) {
    obj.artist = {
      id: obj.artistObjectId._id || obj.artistObjectId.id,
      artistId: obj.artistObjectId.artistId,
      fullName: obj.artistObjectId.fullName,
      phoneNumber: obj.artistObjectId.phoneNumber,
      preferredGenre: obj.artistObjectId.preferredGenre,
      status: obj.artistObjectId.status,
    };
    obj.artistObjectId = obj.artist.id;
  }
  return obj;
}

async function queryProjects(req, res, forcedType = null) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 15));
  const skip = (page - 1) * limit;

  const filter = {};
  if (forcedType) {
    filter.projectType = forcedType;
  } else if (req.query.projectType && ['Single', 'Album'].includes(req.query.projectType)) {
    filter.projectType = req.query.projectType;
  }

  if (req.query.priority && ['Normal', 'Urgent'].includes(req.query.priority)) {
    filter.priority = req.query.priority;
  }

  if (req.query.status && PROJECT_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  if (req.query.genreId && isValidObjectId(req.query.genreId)) {
    filter.genreId = req.query.genreId;
  }

  if (req.query.artistId) {
    const cleanArtist = String(req.query.artistId).trim();
    if (isValidObjectId(cleanArtist)) {
      filter.artistObjectId = cleanArtist;
    } else {
      filter.artistId = cleanArtist.toUpperCase();
    }
  }

  if (req.query.fromDate || req.query.toDate) {
    filter.registrationDate = {};
    if (req.query.fromDate) {
      const from = new Date(req.query.fromDate);
      if (!Number.isNaN(from.getTime())) filter.registrationDate.$gte = from;
    }
    if (req.query.toDate) {
      const to = new Date(req.query.toDate);
      if (!Number.isNaN(to.getTime())) {
        to.setHours(23, 59, 59, 999);
        filter.registrationDate.$lte = to;
      }
    }
    if (Object.keys(filter.registrationDate).length === 0) {
      delete filter.registrationDate;
    }
  }

  const q = String(req.query.search || req.query.q || '').trim();
  if (q) {
    const escaped = escapeRegex(q);
    const matchedArtists = await Artist.find({
      deletedAt: null,
      $or: [
        { normalizedFullName: { $regex: escapeRegex(normalizeText(q)), $options: 'i' } },
        { artistId: { $regex: escaped, $options: 'i' } },
      ],
    }).select('_id');

    filter.$or = [
      { normalizedProjectName: { $regex: escapeRegex(normalizeText(q)), $options: 'i' } },
      { projectId: { $regex: escaped, $options: 'i' } },
      { artistId: { $regex: escaped, $options: 'i' } },
      { genreName: { $regex: escaped, $options: 'i' } },
      ...(matchedArtists.length
        ? [{ artistObjectId: { $in: matchedArtists.map((a) => a._id) } }]
        : []),
    ];
  }

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    priceHigh: { totalProjectPrice: -1 },
    priceLow: { totalProjectPrice: 1 },
    balanceHigh: { remainingBalance: -1 },
    name: { normalizedProjectName: 1 },
  };
  const sort = sortMap[req.query.sort] || { createdAt: -1 };

  const [items, total] = await Promise.all([
    MusicProject.find(filter)
      .populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    MusicProject.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map(serializeProject),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
}

export const listProjects = asyncHandler(async (req, res) => queryProjects(req, res, null));
export const listSingles = asyncHandler(async (req, res) => queryProjects(req, res, 'Single'));
export const listAlbums = asyncHandler(async (req, res) => queryProjects(req, res, 'Album'));

export const getProjectById = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Music project not found.', 404, 'PROJECT_NOT_FOUND');
  }
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  return res.status(200).json({
    success: true,
    data: {
      project: serializeProject(project),
    },
  });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Music project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const data = req.validatedBody;
  if (!isValidObjectId(data.genreId)) {
    throw new AppError('Invalid music genre selection.', 400, 'INVALID_GENRE');
  }
  const genre = await MusicGenre.findById(data.genreId);
  if (!genre) {
    throw new AppError('Selected music genre was not found.', 404, 'GENRE_NOT_FOUND');
  }
  // Allow retaining the project's existing genre even if later deactivated
  if (genre.status !== 'Active' && genre._id.toString() !== project.genreId.toString()) {
    throw new AppError(
      `Genre "${genre.name}" is inactive and cannot be assigned to this project.`,
      400,
      'INACTIVE_GENRE'
    );
  }

  const totalProjectPrice = roundMoney(data.totalProjectPrice);
  const newInitialPayment = roundMoney(data.initialPayment);
  const additionalPayments = Math.max(
    0,
    roundMoney(project.totalPaymentsReceived - project.initialPayment)
  );
  const newTotalReceived = roundMoney(newInitialPayment + additionalPayments);

  if (newTotalReceived > totalProjectPrice) {
    throw new AppError(
      'Total payments received cannot exceed the total project price.',
      400,
      'INVALID_PAYMENT'
    );
  }

  project.projectName = data.projectName;
  project.normalizedProjectName = normalizeText(data.projectName);
  project.genreId = genre._id;
  project.genreName = genre.name;
  project.priority = data.priority;
  project.estimatedDuration = formatDuration(data.estimatedDuration);
  project.totalProjectPrice = totalProjectPrice;
  project.initialPayment = newInitialPayment;
  project.totalPaymentsReceived = newTotalReceived;
  project.remainingBalance = roundMoney(totalProjectPrice - newTotalReceived);
  project.description = data.description;
  project.notes = data.notes || '';
  project.referenceSong = data.referenceSong || '';
  project.musicalStyle = data.musicalStyle || '';
  project.producerNotes = data.producerNotes || '';

  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  await logActivity({
    req,
    action: 'project_updated',
    module: 'projects',
    targetId: project.projectId,
    details: `Updated project ${project.projectName}`,
  });

  return res.status(200).json({
    success: true,
    message: `Project ${project.projectId} updated successfully.`,
    data: {
      project: serializeProject(project),
    },
  });
});

export const updateProjectStatus = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Music project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const { status, note } = req.validatedBody;
  if (status === project.status) {
    await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');
    return res.status(200).json({
      success: true,
      message: `Project is already marked as ${status}.`,
      data: { project: serializeProject(project) },
    });
  }

  const previousStatus = project.status;
  project.status = status;
  project.statusHistory.push({
    previousStatus,
    status,
    changedAt: new Date(),
    note: note || '',
    changedBy: req.admin?.username || 'admin',
  });

  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  await logActivity({
    req,
    action: 'project_status_changed',
    module: 'projects',
    targetId: project.projectId,
    changes: { previousStatus, status },
    details: `Project status changed from ${previousStatus} to ${status}`,
  });

  return res.status(200).json({
    success: true,
    message: `Project status updated from ${previousStatus} to ${status}.`,
    data: {
      project: serializeProject(project),
    },
  });
});

export const addAlbumTrack = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Album project not found.', 404, 'PROJECT_NOT_FOUND');
  }
  if (project.projectType !== 'Album') {
    throw new AppError('Tracks can only be added to Album projects.', 400, 'NOT_AN_ALBUM');
  }

  const data = req.validatedBody;
  let genreId = project.genreId;
  let genreName = project.genreName;
  if (data.genreId && isValidObjectId(data.genreId)) {
    const genre = await MusicGenre.findById(data.genreId);
    if (!genre) {
      throw new AppError('Selected track genre was not found.', 404, 'GENRE_NOT_FOUND');
    }
    if (genre.status !== 'Active') {
      throw new AppError(`Genre "${genre.name}" is inactive.`, 400, 'INACTIVE_GENRE');
    }
    genreId = genre._id;
    genreName = genre.name;
  }

  const track = {
    trackId: nextTrackIdForAlbum(project),
    trackNumber: project.tracks.length + 1,
    trackName: data.trackName.trim(),
    genreId,
    genreName,
    estimatedDuration: formatDuration(data.estimatedDuration),
    notes: data.notes || '',
    status: data.status || 'Pending',
  };

  project.tracks.push(track);
  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  await logActivity({
    req,
    action: 'album_track_added',
    module: 'projects',
    targetId: project.projectId,
    details: `Added track "${track.trackName}" (${track.trackId})`,
  });

  return res.status(201).json({
    success: true,
    message: `Track "${track.trackName}" added to ${project.projectId}.`,
    data: {
      project: serializeProject(project),
    },
  });
});

export const updateAlbumTrack = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Album project not found.', 404, 'PROJECT_NOT_FOUND');
  }
  if (project.projectType !== 'Album') {
    throw new AppError('Tracks can only be edited on Album projects.', 400, 'NOT_AN_ALBUM');
  }

  const trackId = String(req.params.trackId || '').trim().toUpperCase();
  const track = project.tracks.find((t) => t.trackId === trackId);
  if (!track) {
    throw new AppError('Track not found in this album.', 404, 'TRACK_NOT_FOUND');
  }

  const data = req.validatedBody;
  if (data.genreId && isValidObjectId(data.genreId)) {
    const genre = await MusicGenre.findById(data.genreId);
    if (!genre) {
      throw new AppError('Selected track genre was not found.', 404, 'GENRE_NOT_FOUND');
    }
    if (genre.status !== 'Active' && genre._id.toString() !== String(track.genreId)) {
      throw new AppError(`Genre "${genre.name}" is inactive.`, 400, 'INACTIVE_GENRE');
    }
    track.genreId = genre._id;
    track.genreName = genre.name;
  }

  track.trackName = data.trackName.trim();
  track.estimatedDuration = formatDuration(data.estimatedDuration);
  track.notes = data.notes || '';
  if (data.status) track.status = data.status;

  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  return res.status(200).json({
    success: true,
    message: `Track ${track.trackId} updated successfully.`,
    data: {
      project: serializeProject(project),
    },
  });
});

export const deleteAlbumTrack = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Album project not found.', 404, 'PROJECT_NOT_FOUND');
  }
  if (project.projectType !== 'Album') {
    throw new AppError('Tracks can only be removed from Album projects.', 400, 'NOT_AN_ALBUM');
  }

  const trackId = String(req.params.trackId || '').trim().toUpperCase();
  const index = project.tracks.findIndex((t) => t.trackId === trackId);
  if (index === -1) {
    throw new AppError('Track not found in this album.', 404, 'TRACK_NOT_FOUND');
  }

  const removedName = project.tracks[index].trackName;
  project.tracks.splice(index, 1);
  // Resequence track numbers cleanly
  project.tracks.forEach((t, idx) => {
    t.trackNumber = idx + 1;
  });

  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  return res.status(200).json({
    success: true,
    message: `Track "${removedName}" removed and remaining tracks renumbered.`,
    data: {
      project: serializeProject(project),
    },
  });
});

export const reorderAlbumTracks = asyncHandler(async (req, res) => {
  const project = await resolveProjectByIdentifier(req.params.id);
  if (!project) {
    throw new AppError('Album project not found.', 404, 'PROJECT_NOT_FOUND');
  }
  if (project.projectType !== 'Album') {
    throw new AppError('Tracks can only be reordered on Album projects.', 400, 'NOT_AN_ALBUM');
  }

  const incomingIds = req.validatedBody.orderedTrackIds.map((id) => id.trim().toUpperCase());
  const currentIds = project.tracks.map((t) => t.trackId);

  if (
    incomingIds.length !== currentIds.length ||
    new Set(incomingIds).size !== currentIds.length ||
    !incomingIds.every((id) => currentIds.includes(id))
  ) {
    throw new AppError(
      'orderedTrackIds must include every existing track ID exactly once.',
      400,
      'INVALID_TRACK_ORDER'
    );
  }

  const trackMap = new Map(project.tracks.map((t) => [t.trackId, t]));
  project.tracks = incomingIds.map((id, idx) => {
    const track = trackMap.get(id);
    track.trackNumber = idx + 1;
    return track;
  });

  await project.save();
  await project.populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status');

  return res.status(200).json({
    success: true,
    message: 'Album track order updated.',
    data: {
      project: serializeProject(project),
    },
  });
});
