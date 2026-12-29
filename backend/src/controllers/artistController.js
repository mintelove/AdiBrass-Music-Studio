import mongoose from 'mongoose';
import crypto from 'crypto';
import { Artist } from '../models/Artist.js';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject } from '../models/MusicProject.js';
import { Payment } from '../models/Payment.js';
import { Appointment, BLOCKING_APPOINTMENT_STATUSES } from '../models/Appointment.js';
import { StudioSettings } from '../models/StudioSettings.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { scheduleRemindersForAppointment } from '../services/notificationService.js';
import { computeProjectFinancials, toSantim } from '../utils/money.js';
import {
  buildAddisAbabaDateTime,
  getAddisAbabaDateStr,
  minutesBetweenTimes,
  STUDIO_TIMEZONE,
} from '../utils/dateTime.js';
import {
  escapeRegex,
  extractPhoneSearchTokens,
  normalizeEthiopianPhone,
  normalizeText,
} from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../services/auditService.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

async function resolveArtistByIdentifier(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  if (isValidObjectId(clean)) {
    return Artist.findOne({ _id: clean, deletedAt: null });
  }
  return Artist.findOne({ artistId: clean.toUpperCase(), deletedAt: null });
}

async function buildArtistFinancialMap(artistObjectIds) {
  if (!artistObjectIds.length) return new Map();
  const stats = await MusicProject.aggregate([
    { $match: { artistObjectId: { $in: artistObjectIds } } },
    {
      $group: {
        _id: '$artistObjectId',
        totalProjects: { $sum: 1 },
        totalProjectValue: { $sum: '$totalProjectPrice' },
        totalAmountPaid: { $sum: '$totalPaymentsReceived' },
        outstandingBalance: { $sum: '$remainingBalance' },
      },
    },
  ]);

  const map = new Map();
  for (const row of stats) {
    map.set(row._id.toString(), {
      totalProjects: row.totalProjects,
      totalProjectValue: Math.round(row.totalProjectValue * 100) / 100,
      totalAmountPaid: Math.round(row.totalAmountPaid * 100) / 100,
      outstandingBalance: Math.round(row.outstandingBalance * 100) / 100,
    });
  }
  return map;
}

function buildSearchFilter(rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return null;

  const escaped = escapeRegex(q);
  const normalizedName = normalizeText(q);
  const escapedNormName = escapeRegex(normalizedName);
  const orConditions = [
    { normalizedFullName: { $regex: escapedNormName, $options: 'i' } },
    { artistId: { $regex: escaped, $options: 'i' } },
    { phoneNumber: { $regex: escaped, $options: 'i' } },
    { email: { $regex: escaped, $options: 'i' } },
  ];

  const phoneTokens = extractPhoneSearchTokens(q);
  for (const token of phoneTokens) {
    orConditions.push({
      normalizedPhoneNumber: { $regex: escapeRegex(token) },
    });
    orConditions.push({
      normalizedSecondaryPhoneNumber: { $regex: escapeRegex(token) },
    });
  }

  return { $or: orConditions };
}

async function resolvePreferredGenre({ preferredGenreId, preferredGenre }) {
  if (preferredGenreId && isValidObjectId(preferredGenreId)) {
    const genre = await MusicGenre.findById(preferredGenreId);
    if (!genre) {
      throw new AppError('Selected preferred music genre was not found.', 400, 'INVALID_GENRE');
    }
    return { genreId: genre._id, genreName: genre.name };
  }
  const cleanName = String(preferredGenre || '').trim();
  if (!cleanName) {
    throw new AppError('Preferred music genre is required.', 400, 'GENRE_REQUIRED');
  }
  const match = await MusicGenre.findOne({ normalizedName: normalizeText(cleanName) });
  return { genreId: match ? match._id : null, genreName: match ? match.name : cleanName };
}

export const createArtist = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const phone = normalizeEthiopianPhone(data.phoneNumber);
  if (!phone.isValid) {
    throw new AppError(
      'Invalid Ethiopian phone number. Use 0912345678, 912345678, 251912345678, or +251912345678.',
      400,
      'INVALID_PHONE'
    );
  }

  let secondaryDisplay = '';
  let secondaryNormalized = '';
  if (data.secondaryPhoneNumber) {
    const sec = normalizeEthiopianPhone(data.secondaryPhoneNumber);
    if (!sec.isValid) {
      throw new AppError(
        'Secondary phone number is not a valid Ethiopian mobile number.',
        400,
        'INVALID_SECONDARY_PHONE'
      );
    }
    secondaryDisplay = sec.display;
    secondaryNormalized = sec.normalized;
  }

  const duplicate = await Artist.findOne({
    normalizedPhoneNumber: phone.normalized,
    deletedAt: null,
  });
  if (duplicate) {
    const err = new AppError(
      `An artist with this phone number already exists (${duplicate.fullName} — ${duplicate.artistId}).`,
      409,
      'DUPLICATE_PHONE'
    );
    err.details = [
      {
        field: 'phoneNumber',
        message: duplicate.artistId,
      },
    ];
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_PHONE',
        message: err.message,
        existingArtist: {
          id: duplicate._id,
          artistId: duplicate.artistId,
          fullName: duplicate.fullName,
          phoneNumber: duplicate.phoneNumber,
          preferredGenre: duplicate.preferredGenre,
        },
      },
    });
  }

  const genreInfo = await resolvePreferredGenre({
    preferredGenreId: data.preferredGenreId,
    preferredGenre: data.preferredGenre,
  });

  const artistId = await getNextSequenceId('artist', 'ADS-ART', 4);
  const artist = await Artist.create({
    artistId,
    fullName: data.fullName,
    normalizedFullName: normalizeText(data.fullName),
    phoneNumber: phone.display,
    normalizedPhoneNumber: phone.normalized,
    secondaryPhoneNumber: secondaryDisplay,
    normalizedSecondaryPhoneNumber: secondaryNormalized,
    gender: data.gender || '',
    email: data.email || '',
    city: data.city || '',
    preferredLanguage: data.preferredLanguage || '',
    preferredGenreId: genreInfo.genreId,
    preferredGenre: genreInfo.genreName,
    profilePicture: data.profilePicture || '',
    notes: data.notes || '',
    status: 'Active',
  });

  await logActivity({
    req,
    action: 'artist_created',
    module: 'artists',
    targetId: artist.artistId,
    details: `Registered artist ${artist.fullName}`,
  });

  return res.status(201).json({
    success: true,
    message: `Artist ${artist.artistId} registered successfully.`,
    data: {
      artist: {
        ...artist.toJSON(),
        totalProjects: 0,
        totalProjectValue: 0,
        totalAmountPaid: 0,
        outstandingBalance: 0,
      },
    },
  });
});

export const quickRegisterArtist = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  // 1. Validate & normalize Ethiopian phone
  const phone = normalizeEthiopianPhone(data.phoneNumber);
  if (!phone.isValid) {
    throw new AppError(
      'Invalid Ethiopian phone number. Use 0912345678, 912345678, 251912345678, or +251912345678.',
      400,
      'INVALID_PHONE'
    );
  }

  // 2. Duplicate phone guard (allows producer to open existing profile)
  const existingArtist = await Artist.findOne({
    normalizedPhoneNumber: phone.normalized,
    deletedAt: null,
  });
  if (existingArtist) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_PHONE',
        message: `An artist with this phone number is already registered (${existingArtist.fullName} — ${existingArtist.artistId}).`,
        existingArtist: {
          id: existingArtist._id.toString(),
          artistId: existingArtist.artistId,
          fullName: existingArtist.fullName,
          phoneNumber: existingArtist.phoneNumber,
          preferredGenre: existingArtist.preferredGenre,
        },
      },
    });
  }

  // 3. Resolve genre (create link to MusicGenre when available)
  const genreInfo = await resolvePreferredGenre({
    preferredGenreId: data.preferredGenreId,
    preferredGenre: data.preferredGenre,
  });
  let resolvedGenreId = genreInfo.genreId;
  if (!resolvedGenreId) {
    const firstActive = await MusicGenre.findOne({ status: 'Active' }).sort({ name: 1 });
    if (firstActive) {
      resolvedGenreId = firstActive._id;
    } else {
      throw new AppError(
        'No music genre found. Please select or add a music genre first.',
        400,
        'INVALID_GENRE'
      );
    }
  }

  // 4. Validate optional final recording appointment slot BEFORE writing anything
  let appointmentPlan = null;
  if (data.finalRecordingAppointmentDate) {
    const startTime = data.startTime || '10:00';
    const endTime = data.endTime || '11:30';
    const startDateTime = buildAddisAbabaDateTime(data.finalRecordingAppointmentDate, startTime);
    const endDateTime = buildAddisAbabaDateTime(data.finalRecordingAppointmentDate, endTime);
    const settings = await StudioSettings.findOne({ key: 'global' }).lean();
    const studioRoom = settings?.defaultStudioRoom || 'Main Studio Room';

    const conflict = await Appointment.findOne({
      studioRoom,
      appointmentStatus: { $in: BLOCKING_APPOINTMENT_STATUSES },
      startDateTime: { $lt: endDateTime },
      endDateTime: { $gt: startDateTime },
    }).lean();

    if (conflict) {
      throw new AppError(
        `Selected slot conflicts with ${conflict.artistNameSnapshot} (${conflict.startTime}–${conflict.endTime}). Pick another time or leave Final Recording blank for now.`,
        409,
        'APPOINTMENT_CONFLICT'
      );
    }

    appointmentPlan = {
      appointmentDate: data.finalRecordingAppointmentDate,
      startTime,
      endTime,
      durationMinutes: minutesBetweenTimes(startTime, endTime),
      startDateTime,
      endDateTime,
      studioRoom,
    };
  }

  // 5. Financial math (integer-santim safe)
  const fin = computeProjectFinancials({
    totalProjectPrice: data.totalProjectPrice,
    totalPaymentsReceived: data.initialPayment,
    totalRefunds: 0,
  });

  // 6. Create Artist
  const artistId = await getNextSequenceId('artist', 'ADS-ART');
  const artist = await Artist.create({
    artistId,
    fullName: data.fullName,
    normalizedFullName: normalizeText(data.fullName),
    phoneNumber: phone.display,
    normalizedPhoneNumber: phone.normalized,
    preferredGenreId: resolvedGenreId,
    preferredGenre: genreInfo.genreName,
    notes: data.notes || '',
    status: 'Active',
  });

  // 7. Create MusicProject (Single or Album)
  const isAlbum = data.recordingType === 'Album';
  const projectId = await getNextSequenceId(
    isAlbum ? 'album' : 'project',
    isAlbum ? 'ADS-ALB' : 'ADS-PRJ'
  );
  const projectName = `${data.fullName} — ${data.recordingType}`;
  const initialStatus = appointmentPlan ? 'Appointment Scheduled' : 'Awaiting Artist Contact';
  const sampleDate = data.sampleRecordingDate
    ? buildAddisAbabaDateTime(data.sampleRecordingDate, '09:00')
    : null;
  const expectedDate = data.expectedNextVisitDate
    ? buildAddisAbabaDateTime(data.expectedNextVisitDate, '09:00')
    : null;

  const project = await MusicProject.create({
    projectId,
    artistObjectId: artist._id,
    artistId: artist.artistId,
    projectName,
    normalizedProjectName: normalizeText(projectName),
    projectType: data.recordingType,
    genreId: resolvedGenreId,
    genreName: genreInfo.genreName,
    priority: data.priority,
    estimatedDuration: { hours: 1, minutes: 30, totalMinutes: 90 },
    totalProjectPrice: fin.totalProjectPrice,
    initialPayment: data.initialPayment,
    totalPaymentsReceived: fin.totalPaymentsReceived,
    totalRefunds: 0,
    remainingBalance: fin.remainingBalance,
    paymentStatus: fin.paymentStatus,
    description: data.notes || `${data.recordingType} vocal recording for ${data.fullName}`,
    notes: data.notes || '',
    status: initialStatus,
    statusHistory: [
      {
        previousStatus: null,
        status: initialStatus,
        note: appointmentPlan ? 'Quick registration with appointment' : 'Quick registration',
        changedBy: adminUsername,
      },
    ],
    sampleRecordingDate: sampleDate,
    expectedNextVisitDate: expectedDate,
    finalRecordingAppointmentDate: appointmentPlan ? appointmentPlan.startDateTime : null,
  });

  // 8. Record REAL Payment ONLY when initialPayment > 0 (never treat total price as income!)
  let payment = null;
  if (data.initialPayment > 0) {
    const paymentId = await getNextSequenceId('payment', 'ADS-PAY');
    const receiptNumber = await getNextSequenceId('receipt', 'ADS-RCP');
    const paymentDate = data.sampleRecordingDate || getAddisAbabaDateStr();

    payment = await Payment.create({
      paymentId,
      receiptNumber,
      idempotencyKey: `quick-${artist._id.toString()}-${crypto.randomUUID()}`,
      artistObjectId: artist._id,
      artistId: artist.artistId,
      artistNameSnapshot: artist.fullName,
      artistPhoneSnapshot: artist.phoneNumber,
      projectObjectId: project._id,
      projectId: project.projectId,
      projectNameSnapshot: project.projectName,
      projectType: project.projectType,
      amount: data.initialPayment,
      amountSantim: toSantim(data.initialPayment),
      agreedProjectPrice: fin.totalProjectPrice,
      previousPaidAmount: 0,
      previousBalance: fin.totalProjectPrice,
      totalPaidAfter: fin.totalPaymentsReceived,
      remainingBalanceAfter: fin.remainingBalance,
      paymentDate,
      paymentMethod: data.paymentMethod || 'Cash',
      notes: 'Initial deposit recorded during artist registration',
      isInitialDeposit: true,
      status: 'Completed',
      createdBy: adminUsername,
    });

    await FinancialAuditLog.create({
      entityType: 'payment',
      entityId: payment.paymentId,
      action: 'created',
      amount: payment.amount,
      reason: 'Initial deposit on quick registration',
      newState: {
        receiptNumber: payment.receiptNumber,
        projectId: project.projectId,
        remainingBalanceAfter: fin.remainingBalance,
      },
      performedBy: adminUsername,
    });
  }

  // 9. Create optional Final Recording Appointment
  let appointment = null;
  if (appointmentPlan) {
    const appointmentId = await getNextSequenceId('appointment', 'ADS-APT');
    appointment = await Appointment.create({
      appointmentId,
      artistObjectId: artist._id,
      artistId: artist.artistId,
      artistNameSnapshot: artist.fullName,
      artistPhoneSnapshot: artist.phoneNumber,
      projectObjectId: project._id,
      projectId: project.projectId,
      projectNameSnapshot: project.projectName,
      projectType: project.projectType,
      genreId: resolvedGenreId,
      genreName: genreInfo.genreName,
      appointmentDate: appointmentPlan.appointmentDate,
      startTime: appointmentPlan.startTime,
      endTime: appointmentPlan.endTime,
      durationMinutes: appointmentPlan.durationMinutes,
      startDateTime: appointmentPlan.startDateTime,
      endDateTime: appointmentPlan.endDateTime,
      timezone: STUDIO_TIMEZONE,
      appointmentType: isAlbum ? 'Album Recording' : 'Single Recording',
      priority: data.priority,
      studioRoom: appointmentPlan.studioRoom,
      contactStatus: 'Confirmed',
      appointmentStatus: 'Scheduled',
      producerNotes: data.scheduleNote || data.notes || '',
      statusHistory: [
        {
          previousStatus: null,
          status: 'Scheduled',
          note: data.scheduleNote
            ? `Initial Schedule — ${data.scheduleNote}`
            : 'Initial Schedule (registered with artist)',
          changedBy: adminUsername,
        },
      ],
      createdBy: adminUsername,
      updatedBy: adminUsername,
    });

    project.activeAppointmentId = appointment.appointmentId;
    project.activeAppointmentObjectId = appointment._id;
    await project.save();

    // Immediately register notification reminders for the initial schedule
    try {
      await scheduleRemindersForAppointment(appointment);
    } catch {
      // Do not fail registration if reminder scheduling encounters a transient issue
    }
  }

  await logActivity({
    req,
    action: 'artist_quick_registered',
    module: 'artists',
    targetId: artist.artistId,
    details: `Quick-registered ${artist.fullName} (${data.recordingType}, ${data.priority})`,
  });

  return res.status(201).json({
    success: true,
    message: `${artist.fullName} registered successfully (${artist.artistId}).`,
    data: {
      artist: {
        ...artist.toJSON(),
        totalProjects: 1,
        totalProjectValue: fin.totalProjectPrice,
        totalAmountPaid: fin.totalPaymentsReceived,
        outstandingBalance: fin.remainingBalance,
      },
      project: project.toJSON(),
      payment: payment ? payment.toJSON() : null,
      appointment: appointment ? appointment.toJSON() : null,
    },
  });
});

export const listArtists = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 15));
  const skip = (page - 1) * limit;

  const filter = { deletedAt: null };
  if (req.query.status && ['Active', 'Inactive', 'Archived'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.genre) {
    filter.preferredGenre = { $regex: `^${escapeRegex(String(req.query.genre).trim())}$`, $options: 'i' };
  }

  const searchFilter = buildSearchFilter(req.query.search || req.query.q);
  if (searchFilter) {
    Object.assign(filter, searchFilter);
  }

  // Server-side date filtering (timezone-safe YYYY-MM-DD in Africa/Addis_Ababa)
  const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.dateFrom || ''))
    ? String(req.query.dateFrom)
    : '';
  const dateTo = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.dateTo || ''))
    ? String(req.query.dateTo)
    : '';
  const dateField = ['any', 'registration', 'recording', 'appointment'].includes(req.query.dateField)
    ? req.query.dateField
    : 'any';
  const scheduleFilter = ['upcoming', 'overdue', 'completed', 'rescheduled'].includes(req.query.scheduleFilter)
    ? req.query.scheduleFilter
    : '';

  const startUtc = dateFrom ? buildAddisAbabaDateTime(dateFrom, '00:00') : null;
  const endUtc = dateTo ? buildAddisAbabaDateTime(dateTo, '23:59') : null;

  let constrainedIds = null;
  const intersectIds = (ids) => {
    const idSet = new Set(ids.map((i) => i.toString()));
    if (constrainedIds === null) {
      constrainedIds = idSet;
    } else {
      constrainedIds = new Set([...constrainedIds].filter((id) => idSet.has(id)));
    }
  };

  if (dateFrom || dateTo) {
    const matched = new Set();
    const utcRange = {
      ...(startUtc ? { $gte: startUtc } : {}),
      ...(endUtc ? { $lte: endUtc } : {}),
    };
    const strRange = {
      ...(dateFrom ? { $gte: dateFrom } : {}),
      ...(dateTo ? { $lte: dateTo } : {}),
    };

    const queries = [];
    if (dateField === 'registration' || dateField === 'any') {
      queries.push(Artist.find({ deletedAt: null, createdAt: utcRange }).distinct('_id'));
    }
    if (dateField === 'appointment' || dateField === 'any') {
      queries.push(
        Appointment.find({
          appointmentDate: strRange,
          appointmentStatus: { $nin: ['Cancelled'] },
        }).distinct('artistObjectId')
      );
      queries.push(
        MusicProject.find({ finalRecordingAppointmentDate: utcRange }).distinct('artistObjectId')
      );
    }
    if (dateField === 'recording' || dateField === 'any') {
      queries.push(
        MusicProject.find({
          $or: [
            { sampleRecordingDate: utcRange },
            { expectedNextVisitDate: utcRange },
            { finalRecordingAppointmentDate: utcRange },
          ],
        }).distinct('artistObjectId')
      );
      queries.push(
        Appointment.find({
          appointmentDate: strRange,
          appointmentStatus: { $in: ['Recording Started', 'Recording Completed', 'Scheduled', 'Confirmed', 'Artist Arrived', 'Rescheduled'] },
        }).distinct('artistObjectId')
      );
    }

    const resultArrays = await Promise.all(queries);
    for (const arr of resultArrays) {
      for (const id of arr) {
        if (id) matched.add(id.toString());
      }
    }
    intersectIds(Array.from(matched));
  }

  if (scheduleFilter) {
    const now = new Date();
    const todayStr = getAddisAbabaDateStr(now);
    let aptIds = [];
    if (scheduleFilter === 'upcoming') {
      aptIds = await Appointment.find({
        appointmentDate: { $gte: todayStr },
        appointmentStatus: { $in: ['Scheduled', 'Confirmed', 'Artist Arrived', 'Rescheduled'] },
      }).distinct('artistObjectId');
    } else if (scheduleFilter === 'overdue') {
      aptIds = await Appointment.find({
        endDateTime: { $lt: now },
        appointmentStatus: { $in: ['Scheduled', 'Confirmed', 'Artist Arrived', 'Recording Started', 'Rescheduled'] },
      }).distinct('artistObjectId');
    } else if (scheduleFilter === 'completed') {
      aptIds = await Appointment.find({
        appointmentStatus: 'Recording Completed',
      }).distinct('artistObjectId');
    } else if (scheduleFilter === 'rescheduled') {
      aptIds = await Appointment.find({
        $or: [
          { appointmentStatus: 'Rescheduled' },
          { 'rescheduleHistory.0': { $exists: true } },
        ],
      }).distinct('artistObjectId');
    }
    intersectIds(aptIds.filter(Boolean));
  }

  if (constrainedIds !== null) {
    if (constrainedIds.size === 0) {
      return res.status(200).json({
        success: true,
        data: {
          items: [],
          pagination: { page: 1, limit, total: 0, totalPages: 1 },
        },
      });
    }
    filter._id = { $in: Array.from(constrainedIds).map((s) => new mongoose.Types.ObjectId(s)) };
  }

  const sortFieldMap = {
    createdAt: { createdAt: -1 },
    oldest: { createdAt: 1 },
    name: { normalizedFullName: 1 },
    artistId: { artistId: -1 },
  };
  const sort = sortFieldMap[req.query.sort] || { createdAt: -1 };

  const [artists, total] = await Promise.all([
    Artist.find(filter).sort(sort).skip(skip).limit(limit),
    Artist.countDocuments(filter),
  ]);

  const artistObjectIds = artists.map((a) => a._id);
  const todayStr = getAddisAbabaDateStr();
  const [financials, latestProjects, artistAppointments] = await Promise.all([
    buildArtistFinancialMap(artistObjectIds),
    artistObjectIds.length
      ? MusicProject.find({ artistObjectId: { $in: artistObjectIds } })
          .sort({ createdAt: -1 })
          .select(
            'artistObjectId projectId projectName projectType genreName priority status paymentStatus totalProjectPrice totalPaymentsReceived remainingBalance sampleRecordingDate expectedNextVisitDate finalRecordingAppointmentDate activeAppointmentId'
          )
          .lean()
      : Promise.resolve([]),
    artistObjectIds.length
      ? Appointment.find({
          artistObjectId: { $in: artistObjectIds },
          appointmentStatus: { $ne: 'Cancelled' },
        })
          .sort({ appointmentDate: -1, startTime: -1 })
          .select('artistObjectId appointmentId appointmentDate startTime endTime appointmentStatus')
          .lean()
      : Promise.resolve([]),
  ]);

  const lastRecMap = new Map();
  const nextVisitMap = new Map();
  const firstSchedMap = new Map();
  for (const apt of artistAppointments) {
    const key = apt.artistObjectId.toString();
    if (apt.appointmentStatus === 'Recording Completed' && !lastRecMap.has(key)) {
      lastRecMap.set(key, apt.appointmentDate);
    }
    if (apt.appointmentDate) {
      const prevFirst = firstSchedMap.get(key);
      if (!prevFirst || apt.appointmentDate < prevFirst) {
        firstSchedMap.set(key, apt.appointmentDate);
      }
    }
    if (
      apt.appointmentDate >= todayStr &&
      ['Scheduled', 'Confirmed', 'Artist Arrived', 'Rescheduled'].includes(apt.appointmentStatus)
    ) {
      const prev = nextVisitMap.get(key);
      if (!prev || apt.appointmentDate < prev.appointmentDate) {
        nextVisitMap.set(key, {
          appointmentId: apt.appointmentId,
          appointmentDate: apt.appointmentDate,
          startTime: apt.startTime,
          endTime: apt.endTime,
          appointmentStatus: apt.appointmentStatus,
        });
      }
    }
  }

  const latestMap = new Map();
  for (const proj of latestProjects) {
    const key = proj.artistObjectId.toString();
    if (!latestMap.has(key)) {
      latestMap.set(key, {
        id: proj._id.toString(),
        projectId: proj.projectId,
        projectName: proj.projectName,
        projectType: proj.projectType,
        genreName: proj.genreName,
        priority: proj.priority,
        status: proj.status,
        paymentStatus: proj.paymentStatus,
        totalProjectPrice: proj.totalProjectPrice,
        totalPaymentsReceived: proj.totalPaymentsReceived,
        remainingBalance: proj.remainingBalance,
        sampleRecordingDate: proj.sampleRecordingDate,
        expectedNextVisitDate: proj.expectedNextVisitDate,
        finalRecordingAppointmentDate: proj.finalRecordingAppointmentDate,
        activeAppointmentId: proj.activeAppointmentId,
      });
    }
  }

  const items = artists.map((artist) => {
    const idStr = artist._id.toString();
    const fin = financials.get(idStr) || {
      totalProjects: 0,
      totalProjectValue: 0,
      totalAmountPaid: 0,
      outstandingBalance: 0,
    };
    const nextAppt = nextVisitMap.get(idStr) || null;
    const latestProj = latestMap.get(idStr) || null;
    return {
      ...artist.toJSON(),
      ...fin,
      latestProject: latestProj,
      lastRecordingDate: lastRecMap.get(idStr) || null,
      firstScheduleDate:
        firstSchedMap.get(idStr) ||
        (latestProj?.finalRecordingAppointmentDate
          ? new Date(latestProj.finalRecordingAppointmentDate).toISOString().slice(0, 10)
          : latestProj?.sampleRecordingDate
          ? new Date(latestProj.sampleRecordingDate).toISOString().slice(0, 10)
          : null),
      nextScheduledVisit:
        nextAppt?.appointmentDate ||
        (latestProj?.expectedNextVisitDate
          ? new Date(latestProj.expectedNextVisitDate).toISOString().slice(0, 10)
          : null),
      nextAppointment: nextAppt,
    };
  });

  return res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const searchArtists = asyncHandler(async (req, res) => {
  const q = String(req.query.q || req.query.search || '').trim();
  const limit = Math.min(25, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));

  if (!q) {
    return res.status(200).json({ success: true, data: { items: [] } });
  }

  const searchFilter = buildSearchFilter(q);
  const artists = await Artist.find({ deletedAt: null, ...searchFilter })
    .sort({ createdAt: -1 })
    .limit(limit);

  const financials = await buildArtistFinancialMap(artists.map((a) => a._id));
  const items = artists.map((artist) => {
    const fin = financials.get(artist._id.toString()) || {
      totalProjects: 0,
      outstandingBalance: 0,
    };
    return {
      id: artist._id,
      artistId: artist.artistId,
      fullName: artist.fullName,
      phoneNumber: artist.phoneNumber,
      preferredGenre: artist.preferredGenre,
      preferredGenreId: artist.preferredGenreId,
      status: artist.status,
      totalProjects: fin.totalProjects,
      outstandingBalance: fin.outstandingBalance,
    };
  });

  return res.status(200).json({
    success: true,
    data: { items },
  });
});

export const getArtistById = asyncHandler(async (req, res) => {
  const artist = await resolveArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const financials = await buildArtistFinancialMap([artist._id]);
  const summary = financials.get(artist._id.toString()) || {
    totalProjects: 0,
    totalProjectValue: 0,
    totalAmountPaid: 0,
    outstandingBalance: 0,
  };

  return res.status(200).json({
    success: true,
    data: {
      artist: {
        ...artist.toJSON(),
        ...summary,
      },
      financialSummary: summary,
    },
  });
});

export const updateArtist = asyncHandler(async (req, res) => {
  const artist = await resolveArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const data = req.validatedBody;
  const phone = normalizeEthiopianPhone(data.phoneNumber);
  if (!phone.isValid) {
    throw new AppError(
      'Invalid Ethiopian phone number. Use 0912345678, 912345678, 251912345678, or +251912345678.',
      400,
      'INVALID_PHONE'
    );
  }

  let secondaryDisplay = '';
  let secondaryNormalized = '';
  if (data.secondaryPhoneNumber) {
    const sec = normalizeEthiopianPhone(data.secondaryPhoneNumber);
    if (!sec.isValid) {
      throw new AppError(
        'Secondary phone number is not a valid Ethiopian mobile number.',
        400,
        'INVALID_SECONDARY_PHONE'
      );
    }
    secondaryDisplay = sec.display;
    secondaryNormalized = sec.normalized;
  }

  const duplicate = await Artist.findOne({
    _id: { $ne: artist._id },
    normalizedPhoneNumber: phone.normalized,
    deletedAt: null,
  });
  if (duplicate) {
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_PHONE',
        message: `Another artist already uses this phone number (${duplicate.fullName} — ${duplicate.artistId}).`,
        existingArtist: {
          id: duplicate._id,
          artistId: duplicate.artistId,
          fullName: duplicate.fullName,
          phoneNumber: duplicate.phoneNumber,
          preferredGenre: duplicate.preferredGenre,
        },
      },
    });
  }

  const genreInfo = await resolvePreferredGenre({
    preferredGenreId: data.preferredGenreId,
    preferredGenre: data.preferredGenre,
  });

  artist.fullName = data.fullName;
  artist.normalizedFullName = normalizeText(data.fullName);
  artist.phoneNumber = phone.display;
  artist.normalizedPhoneNumber = phone.normalized;
  artist.secondaryPhoneNumber = secondaryDisplay;
  artist.normalizedSecondaryPhoneNumber = secondaryNormalized;
  artist.gender = data.gender || '';
  artist.email = data.email || '';
  artist.city = data.city || '';
  artist.preferredLanguage = data.preferredLanguage || '';
  artist.preferredGenreId = genreInfo.genreId;
  artist.preferredGenre = genreInfo.genreName;
  artist.profilePicture = data.profilePicture || '';
  artist.notes = data.notes || '';
  if (data.status) {
    artist.status = data.status;
  }

  await artist.save();

  await logActivity({
    req,
    action: 'artist_updated',
    module: 'artists',
    targetId: artist.artistId,
    details: `Updated artist ${artist.fullName}`,
  });

  const financials = await buildArtistFinancialMap([artist._id]);
  const summary = financials.get(artist._id.toString()) || {
    totalProjects: 0,
    totalProjectValue: 0,
    totalAmountPaid: 0,
    outstandingBalance: 0,
  };

  return res.status(200).json({
    success: true,
    message: 'Artist profile updated successfully.',
    data: {
      artist: {
        ...artist.toJSON(),
        ...summary,
      },
    },
  });
});

export const deleteArtist = asyncHandler(async (req, res) => {
  const artist = await resolveArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const projectCount = await MusicProject.countDocuments({ artistObjectId: artist._id });

  // Soft delete/archive whenever projects exist (and soft-delete in general to protect data integrity)
  if (projectCount > 0) {
    artist.status = 'Archived';
    artist.deletedAt = new Date();
    await artist.save();
    await logActivity({
      req,
      action: 'artist_archived',
      module: 'artists',
      targetId: artist.artistId,
      details: `Archived artist ${artist.fullName} (${projectCount} project(s) preserved)`,
    });
    return res.status(200).json({
      success: true,
      message: `${artist.fullName} (${artist.artistId}) has ${projectCount} associated project(s) and has been safely archived. Historical project and payment records are preserved.`,
      data: { action: 'archived', projectCount },
    });
  }

  artist.status = 'Archived';
  artist.deletedAt = new Date();
  await artist.save();

  await logActivity({
    req,
    action: 'artist_deleted',
    module: 'artists',
    targetId: artist.artistId,
    details: `Soft-deleted artist ${artist.fullName}`,
  });

  return res.status(200).json({
    success: true,
    message: `${artist.fullName} (${artist.artistId}) has been removed from the active directory.`,
    data: { action: 'soft_deleted', projectCount: 0 },
  });
});

export const getArtistProjects = asyncHandler(async (req, res) => {
  const artist = await resolveArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const projects = await MusicProject.find({ artistObjectId: artist._id }).sort({
    createdAt: -1,
  });

  return res.status(200).json({
    success: true,
    data: {
      artistId: artist.artistId,
      items: projects.map((p) => p.toJSON()),
    },
  });
});

export const getArtistPayments = asyncHandler(async (req, res) => {
  const artist = await resolveArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const ledgerPayments = await Payment.find({
    artistObjectId: artist._id,
    status: { $ne: 'Voided' },
  }).sort({ paymentDate: -1, createdAt: -1 });

  const payments = ledgerPayments.map((p) => ({
    id: p._id.toString(),
    paymentId: p.paymentId,
    receiptNumber: p.receiptNumber,
    paymentDate: p.paymentDate,
    projectObjectId: p.projectObjectId,
    projectId: p.projectId,
    projectName: p.projectNameSnapshot,
    amountPaid: p.amount,
    refundedAmount: p.refundedAmount || 0,
    paymentMethod: p.paymentMethod,
    referenceNumber: p.referenceNumber || '',
    notes: p.notes || '',
    status: p.status,
    source: 'payment_ledger',
  }));

  return res.status(200).json({
    success: true,
    data: {
      artistId: artist.artistId,
      items: payments,
      totalAmountPaid: Math.round(
        payments.reduce((sum, p) => sum + p.amountPaid - (p.refundedAmount || 0), 0) * 100
      ) / 100,
    },
  });
});
