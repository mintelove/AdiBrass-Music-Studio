import mongoose from 'mongoose';
import { Artist } from '../models/Artist.js';
import { MusicProject } from '../models/MusicProject.js';
import {
  Appointment,
  BLOCKING_APPOINTMENT_STATUSES,
} from '../models/Appointment.js';
import { StudioSettings } from '../models/StudioSettings.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import {
  buildNotificationIdempotencyKey,
  cancelRemindersForAppointment,
  createNotificationIdempotent,
  scheduleRemindersForAppointment,
} from '../services/notificationService.js';
import { isAppointmentOverdue } from '../utils/reminderPlanner.js';
import {
  addDaysToDateStr,
  buildAddisAbabaDateTime,
  getAddisAbabaDateStr,
  isValidDateStr,
  minutesBetweenTimes,
  STUDIO_TIMEZONE,
} from '../utils/dateTime.js';
import { escapeRegex, normalizeText } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../services/auditService.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

async function resolveAppointment(identifier) {
  const clean = String(identifier || '').trim();
  if (!clean) return null;
  if (isValidObjectId(clean)) {
    return Appointment.findById(clean);
  }
  return Appointment.findOne({ appointmentId: clean.toUpperCase() });
}

async function resolveArtist(identifier) {
  const clean = String(identifier || '').trim();
  if (isValidObjectId(clean)) {
    return Artist.findOne({ _id: clean, deletedAt: null });
  }
  return Artist.findOne({ artistId: clean.toUpperCase(), deletedAt: null });
}

async function resolveProject(identifier) {
  const clean = String(identifier || '').trim();
  if (isValidObjectId(clean)) {
    return MusicProject.findById(clean);
  }
  return MusicProject.findOne({ projectId: clean.toUpperCase() });
}

async function getDefaultStudioRoom() {
  const settings = await StudioSettings.findOne({ key: 'global' }).lean();
  return settings?.defaultStudioRoom || 'Main Studio Room';
}

async function assertNoSlotConflict({
  studioRoom,
  startDateTime,
  endDateTime,
  excludeAppointmentId = null,
}) {
  const query = {
    studioRoom,
    appointmentStatus: { $in: BLOCKING_APPOINTMENT_STATUSES },
    startDateTime: { $lt: endDateTime },
    endDateTime: { $gt: startDateTime },
  };
  if (excludeAppointmentId) {
    query._id = { $ne: excludeAppointmentId };
  }

  const conflict = await Appointment.findOne(query).lean();
  if (conflict) {
    throw new AppError(
      `Time slot conflicts with ${conflict.appointmentId} (${conflict.artistNameSnapshot} — ${conflict.projectNameSnapshot}, ${conflict.startTime}–${conflict.endTime}) in ${studioRoom}.`,
      409,
      'APPOINTMENT_CONFLICT'
    );
  }
}

function appendProjectStatus(project, nextStatus, note, changedBy) {
  if (project.status === nextStatus) return;
  const previousStatus = project.status;
  project.status = nextStatus;
  project.statusHistory.push({
    previousStatus,
    status: nextStatus,
    changedAt: new Date(),
    note,
    changedBy,
  });
}

export const createAppointment = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  const artist = await resolveArtist(data.artistId);
  if (!artist) {
    throw new AppError('Selected artist was not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const project = await resolveProject(data.projectId);
  if (!project) {
    throw new AppError('Selected project was not found.', 404, 'PROJECT_NOT_FOUND');
  }

  if (project.artistObjectId.toString() !== artist._id.toString()) {
    throw new AppError(
      'Selected project does not belong to the selected artist.',
      400,
      'ARTIST_PROJECT_MISMATCH'
    );
  }

  if (['Completed', 'Cancelled'].includes(project.status)) {
    throw new AppError(
      `Cannot schedule a recording appointment for a ${project.status} project.`,
      400,
      'PROJECT_NOT_SCHEDULABLE'
    );
  }

  // Prevent accidental duplicate active appointment for the same project
  const existingActive = await Appointment.findOne({
    projectObjectId: project._id,
    appointmentStatus: { $in: BLOCKING_APPOINTMENT_STATUSES },
  });
  if (existingActive) {
    throw new AppError(
      `Project ${project.projectId} already has an active appointment (${existingActive.appointmentId}). Please reschedule or cancel it instead.`,
      409,
      'PROJECT_ALREADY_SCHEDULED'
    );
  }

  const studioRoom = (data.studioRoom || '').trim() || (await getDefaultStudioRoom());
  const startDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.startTime);
  const endDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.endTime);
  const durationMinutes = minutesBetweenTimes(data.startTime, data.endTime);

  await assertNoSlotConflict({ studioRoom, startDateTime, endDateTime });

  const appointmentId = await getNextSequenceId('appointment', 'ADS-APT', 4);
  const contactStatus = data.contactStatus || 'Not Contacted';
  const initialAptStatus = contactStatus === 'Confirmed' ? 'Confirmed' : 'Scheduled';

  const appointment = await Appointment.create({
    appointmentId,
    artistObjectId: artist._id,
    artistId: artist.artistId,
    artistNameSnapshot: artist.fullName,
    artistPhoneSnapshot: artist.phoneNumber,
    projectObjectId: project._id,
    projectId: project.projectId,
    projectNameSnapshot: project.projectName,
    projectType: project.projectType,
    genreId: project.genreId,
    genreName: project.genreName,
    appointmentDate: data.appointmentDate,
    startTime: data.startTime,
    endTime: data.endTime,
    startDateTime,
    endDateTime,
    durationMinutes,
    timezone: STUDIO_TIMEZONE,
    appointmentType: data.appointmentType,
    priority: data.priority || project.priority || 'Normal',
    studioRoom,
    contactStatus,
    appointmentStatus: initialAptStatus,
    producerNotes: data.producerNotes || '',
    reminderSettings: data.reminderSettings || { enabled: true, minutesBefore: 60 },
    statusHistory: [
      {
        previousStatus: null,
        status: initialAptStatus,
        changedAt: new Date(),
        note: `Appointment scheduled for ${data.appointmentDate} ${data.startTime}–${data.endTime}`,
        changedBy: adminUsername,
      },
    ],
    rescheduleHistory: [],
    createdBy: adminUsername,
    updatedBy: adminUsername,
  });

  // Sync project workflow reference & canonical appointment timestamp
  project.finalRecordingAppointmentDate = startDateTime;
  project.activeAppointmentId = appointment.appointmentId;
  project.activeAppointmentObjectId = appointment._id;
  if (
    ['Registered', 'Planning', 'Awaiting Artist Contact'].includes(project.status)
  ) {
    appendProjectStatus(
      project,
      'Appointment Scheduled',
      `Scheduled ${appointment.appointmentId} (${data.appointmentDate} ${data.startTime})`,
      adminUsername
    );
  }
  await project.save();

  // Trigger notification & reminders strictly AFTER appointment & project DB writes succeed
  await createNotificationIdempotent({
    idempotencyKey: buildNotificationIdempotencyKey({
      scope: 'apt',
      entityId: appointment.appointmentId,
      version: appointment.scheduleVersion || 1,
      event: 'scheduled',
    }),
    type: 'appointment_scheduled',
    severity: appointment.priority === 'Urgent' ? 'urgent' : 'info',
    title: `Appointment Scheduled: ${appointment.artistNameSnapshot}`,
    message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) scheduled for ${appointment.appointmentDate} ${appointment.startTime}–${appointment.endTime}.`,
    relatedArtistId: appointment.artistId,
    relatedProjectId: appointment.projectId,
    relatedAppointmentId: appointment.appointmentId,
    metadata: {
      artistName: appointment.artistNameSnapshot,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      appointmentType: appointment.appointmentType,
      priority: appointment.priority || 'Normal',
      headingEn: 'New Recording Scheduled',
      headingAm: 'አዲስ የቀረጻ ቀጠሮ ተይዟል',
    },
  });
  await scheduleRemindersForAppointment(appointment);

  await logActivity({
    req,
    action: 'appointment_created',
    module: 'appointments',
    targetId: appointment.appointmentId,
    details: `Scheduled ${appointment.projectId} on ${appointment.appointmentDate} ${appointment.startTime}–${appointment.endTime}`,
  });

  return res.status(201).json({
    success: true,
    message: `Appointment ${appointment.appointmentId} scheduled successfully.`,
    data: { appointment: appointment.toJSON() },
  });
});

function buildAppointmentQueryFilter(query) {
  const filter = {};

  if (query.date && isValidDateStr(query.date)) {
    filter.appointmentDate = query.date;
  } else if (query.fromDate || query.toDate) {
    filter.appointmentDate = {};
    if (query.fromDate && isValidDateStr(query.fromDate)) {
      filter.appointmentDate.$gte = query.fromDate;
    }
    if (query.toDate && isValidDateStr(query.toDate)) {
      filter.appointmentDate.$lte = query.toDate;
    }
    if (Object.keys(filter.appointmentDate).length === 0) {
      delete filter.appointmentDate;
    }
  }

  if (query.artistId) {
    const clean = String(query.artistId).trim();
    if (isValidObjectId(clean)) filter.artistObjectId = clean;
    else filter.artistId = clean.toUpperCase();
  }

  if (query.projectId) {
    const clean = String(query.projectId).trim();
    if (isValidObjectId(clean)) filter.projectObjectId = clean;
    else filter.projectId = clean.toUpperCase();
  }

  if (query.genreId && isValidObjectId(query.genreId)) {
    filter.genreId = query.genreId;
  }

  if (query.projectType && ['Single', 'Album'].includes(query.projectType)) {
    filter.projectType = query.projectType;
  }

  if (query.priority && ['Normal', 'Urgent'].includes(query.priority)) {
    filter.priority = query.priority;
  }

  if (query.appointmentStatus) {
    filter.appointmentStatus = query.appointmentStatus;
  }

  if (query.contactStatus) {
    filter.contactStatus = query.contactStatus;
  }

  if (query.studioRoom) {
    filter.studioRoom = String(query.studioRoom).trim();
  }

  const q = String(query.search || query.q || '').trim();
  if (q) {
    const escaped = escapeRegex(q);
    const norm = escapeRegex(normalizeText(q));
    filter.$or = [
      { appointmentId: { $regex: escaped, $options: 'i' } },
      { artistId: { $regex: escaped, $options: 'i' } },
      { artistNameSnapshot: { $regex: norm, $options: 'i' } },
      { artistPhoneSnapshot: { $regex: escaped, $options: 'i' } },
      { projectId: { $regex: escaped, $options: 'i' } },
      { projectNameSnapshot: { $regex: norm, $options: 'i' } },
      { genreName: { $regex: norm, $options: 'i' } },
    ];
  }

  return filter;
}

export const listAppointments = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = buildAppointmentQueryFilter(req.query);
  const sortMap = {
    soonest: { startDateTime: 1 },
    latest: { startDateTime: -1 },
    createdDesc: { createdAt: -1 },
  };
  const sort = sortMap[req.query.sort] || { startDateTime: 1 };

  const now = new Date();
  const today = getAddisAbabaDateStr(now);
  const includeSummary = req.query.includeSummary === 'true';

  const [items, total, summaryData] = await Promise.all([
    Appointment.find(filter).sort(sort).skip(skip).limit(limit),
    Appointment.countDocuments(filter),
    includeSummary
      ? Promise.all([
          Appointment.countDocuments({
            appointmentDate: today,
            appointmentStatus: { $nin: ['Cancelled'] },
          }),
          Appointment.countDocuments({
            appointmentDate: { $gte: today },
            appointmentStatus: { $in: ['Scheduled', 'Confirmed', 'Artist Arrived', 'Rescheduled'] },
          }),
          Appointment.countDocuments({
            priority: 'Urgent',
            appointmentStatus: { $nin: ['Cancelled', 'No Show', 'Recording Completed'] },
          }),
          Appointment.countDocuments({
            endDateTime: { $lt: now },
            appointmentStatus: { $in: ['Scheduled', 'Confirmed', 'Rescheduled', 'Artist Arrived'] },
          }),
          Appointment.countDocuments({ appointmentStatus: 'Recording Completed' }),
          Appointment.countDocuments({ appointmentStatus: 'Cancelled' }),
        ])
      : Promise.resolve(null),
  ]);

  // Attach read-only project payment status & remaining balance snapshot
  const projectIds = Array.from(
    new Set(items.map((a) => a.projectObjectId?.toString()).filter(Boolean))
  );
  const projectRows = projectIds.length
    ? await MusicProject.find({ _id: { $in: projectIds } })
        .select('paymentStatus remainingBalance totalProjectPrice totalPaymentsReceived')
        .lean()
    : [];
  const projectFinMap = new Map(projectRows.map((p) => [p._id.toString(), p]));

  const serialized = items.map((a) => {
    const base = a.toJSON();
    const pf = projectFinMap.get(a.projectObjectId?.toString());
    return {
      ...base,
      paymentStatus: pf?.paymentStatus || null,
      remainingBalance: pf?.remainingBalance ?? null,
      totalProjectPrice: pf?.totalProjectPrice ?? null,
      totalPaymentsReceived: pf?.totalPaymentsReceived ?? null,
    };
  });

  return res.status(200).json({
    success: true,
    data: {
      items: serialized,
      ...(summaryData
        ? {
            summary: {
              today: summaryData[0],
              upcoming: summaryData[1],
              urgent: summaryData[2],
              overdue: summaryData[3],
              completed: summaryData[4],
              cancelled: summaryData[5],
            },
          }
        : {}),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getTodayAppointments = asyncHandler(async (_req, res) => {
  const today = getAddisAbabaDateStr();
  const items = await Appointment.find({
    appointmentDate: today,
  }).sort({ startDateTime: 1 });

  return res.status(200).json({
    success: true,
    data: {
      date: today,
      timezone: STUDIO_TIMEZONE,
      items: items.map((a) => a.toJSON()),
    },
  });
});

export const getUpcomingAppointments = asyncHandler(async (req, res) => {
  const today = getAddisAbabaDateStr();
  const defaultEnd = addDaysToDateStr(today, 7);

  const filter = buildAppointmentQueryFilter({
    ...req.query,
    fromDate: isValidDateStr(req.query.fromDate) ? req.query.fromDate : today,
    toDate: isValidDateStr(req.query.toDate) ? req.query.toDate : defaultEnd,
  });

  if (!req.query.appointmentStatus) {
    filter.appointmentStatus = { $nin: ['Cancelled', 'No Show'] };
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Appointment.find(filter).sort({ startDateTime: 1 }).skip(skip).limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      fromDate: filter.appointmentDate?.$gte || today,
      toDate: filter.appointmentDate?.$lte || defaultEnd,
      items: items.map((a) => a.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getCompletedAppointments = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {
    ...buildAppointmentQueryFilter(req.query),
    appointmentStatus: 'Recording Completed',
  };

  const [items, total] = await Promise.all([
    Appointment.find(filter).sort({ startDateTime: -1 }).skip(skip).limit(limit),
    Appointment.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map((a) => a.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getUnscheduledProjects = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {
    finalRecordingAppointmentDate: null,
    status: { $nin: ['Completed', 'Cancelled'] },
  };

  if (req.query.priority && ['Normal', 'Urgent'].includes(req.query.priority)) {
    filter.priority = req.query.priority;
  }
  if (req.query.projectType && ['Single', 'Album'].includes(req.query.projectType)) {
    filter.projectType = req.query.projectType;
  }

  const q = String(req.query.search || req.query.q || '').trim();
  if (q) {
    const escaped = escapeRegex(q);
    const matchedArtists = await Artist.find({
      deletedAt: null,
      $or: [
        { normalizedFullName: { $regex: escapeRegex(normalizeText(q)), $options: 'i' } },
        { artistId: { $regex: escaped, $options: 'i' } },
        { phoneNumber: { $regex: escaped, $options: 'i' } },
      ],
    }).select('_id');

    filter.$or = [
      { normalizedProjectName: { $regex: escapeRegex(normalizeText(q)), $options: 'i' } },
      { projectId: { $regex: escaped, $options: 'i' } },
      { artistId: { $regex: escaped, $options: 'i' } },
      ...(matchedArtists.length
        ? [{ artistObjectId: { $in: matchedArtists.map((a) => a._id) } }]
        : []),
    ];
  }

  const [projects, total] = await Promise.all([
    MusicProject.find(filter)
      .populate('artistObjectId', 'artistId fullName phoneNumber preferredGenre status')
      .sort({ priority: -1, createdAt: 1 })
      .skip(skip)
      .limit(limit),
    MusicProject.countDocuments(filter),
  ]);

  const items = projects.map((doc) => {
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

export const getAppointmentById = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }
  return res.status(200).json({
    success: true,
    data: { appointment: appointment.toJSON() },
  });
});

export const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';
  const studioRoom = data.studioRoom || appointment.studioRoom;
  const startDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.startTime);
  const endDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.endTime);

  if (!['Cancelled', 'No Show'].includes(appointment.appointmentStatus)) {
    await assertNoSlotConflict({
      studioRoom,
      startDateTime,
      endDateTime,
      excludeAppointmentId: appointment._id,
    });
  }

  const dateChanged =
    appointment.appointmentDate !== data.appointmentDate ||
    appointment.startTime !== data.startTime ||
    appointment.endTime !== data.endTime;

  if (dateChanged) {
    appointment.rescheduleHistory.push({
      previousDate: appointment.appointmentDate,
      previousStartTime: appointment.startTime,
      previousEndTime: appointment.endTime,
      previousStartDateTime: appointment.startDateTime,
      previousEndDateTime: appointment.endDateTime,
      newDate: data.appointmentDate,
      newStartTime: data.startTime,
      newEndTime: data.endTime,
      reason: 'Updated via appointment edit',
      changedAt: new Date(),
      changedBy: adminUsername,
    });
  }

  appointment.appointmentDate = data.appointmentDate;
  appointment.startTime = data.startTime;
  appointment.endTime = data.endTime;
  appointment.startDateTime = startDateTime;
  appointment.endDateTime = endDateTime;
  appointment.durationMinutes = minutesBetweenTimes(data.startTime, data.endTime);
  appointment.appointmentType = data.appointmentType;
  appointment.priority = data.priority;
  appointment.studioRoom = studioRoom;
  appointment.contactStatus = data.contactStatus;
  appointment.producerNotes = data.producerNotes || '';
  appointment.reminderSettings = data.reminderSettings || appointment.reminderSettings;
  appointment.updatedBy = adminUsername;

  await appointment.save();

  if (dateChanged && BLOCKING_APPOINTMENT_STATUSES.includes(appointment.appointmentStatus)) {
    await MusicProject.updateOne(
      { _id: appointment.projectObjectId },
      { $set: { finalRecordingAppointmentDate: startDateTime } }
    );
  }

  return res.status(200).json({
    success: true,
    message: `Appointment ${appointment.appointmentId} updated.`,
    data: { appointment: appointment.toJSON() },
  });
});

export const rescheduleAppointment = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }
  if (appointment.appointmentStatus === 'Cancelled') {
    throw new AppError(
      'Cannot reschedule a cancelled appointment. Please create a new appointment instead.',
      400,
      'APPOINTMENT_CANCELLED'
    );
  }

  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';
  const studioRoom = (data.studioRoom || '').trim() || appointment.studioRoom;
  const startDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.startTime);
  const endDateTime = buildAddisAbabaDateTime(data.appointmentDate, data.endTime);

  await assertNoSlotConflict({
    studioRoom,
    startDateTime,
    endDateTime,
    excludeAppointmentId: appointment._id,
  });

  appointment.rescheduleHistory.push({
    previousDate: appointment.appointmentDate,
    previousStartTime: appointment.startTime,
    previousEndTime: appointment.endTime,
    previousStartDateTime: appointment.startDateTime,
    previousEndDateTime: appointment.endDateTime,
    newDate: data.appointmentDate,
    newStartTime: data.startTime,
    newEndTime: data.endTime,
    reason: data.reason || '',
    changedAt: new Date(),
    changedBy: adminUsername,
  });

  const previousStatus = appointment.appointmentStatus;
  appointment.scheduleVersion = (appointment.scheduleVersion || 1) + 1;
  // Reset arrival acknowledgment so the rescheduled slot triggers a fresh notification once
  appointment.arrivalAcknowledgedAt = null;
  appointment.arrivalAcknowledgedBy = '';
  appointment.arrivalAcknowledgedVersion = null;
  appointment.missedDetectedAt = null;
  appointment.appointmentDate = data.appointmentDate;
  appointment.startTime = data.startTime;
  appointment.endTime = data.endTime;
  appointment.startDateTime = startDateTime;
  appointment.endDateTime = endDateTime;
  appointment.durationMinutes = minutesBetweenTimes(data.startTime, data.endTime);
  appointment.studioRoom = studioRoom;
  if (data.priority === 'Normal' || data.priority === 'Urgent') {
    appointment.priority = data.priority;
  }
  appointment.appointmentStatus = 'Rescheduled';
  appointment.statusHistory.push({
    previousStatus,
    status: 'Rescheduled',
    changedAt: new Date(),
    note: data.reason || `Moved to ${data.appointmentDate} ${data.startTime}–${data.endTime}`,
    changedBy: adminUsername,
  });
  appointment.updatedBy = adminUsername;

  await appointment.save();

  await MusicProject.updateOne(
    { _id: appointment.projectObjectId },
    {
      $set: {
        finalRecordingAppointmentDate: startDateTime,
        activeAppointmentId: appointment.appointmentId,
        activeAppointmentObjectId: appointment._id,
      },
    }
  );

  // Cancel old reminders & schedule new versioned reminders after DB update succeeds
  await scheduleRemindersForAppointment(appointment);
  await createNotificationIdempotent({
    idempotencyKey: buildNotificationIdempotencyKey({
      scope: 'apt',
      entityId: appointment.appointmentId,
      version: appointment.scheduleVersion,
      event: 'rescheduled',
    }),
    type: 'appointment_rescheduled',
    severity: appointment.priority === 'Urgent' ? 'urgent' : 'warning',
    title: `Appointment Rescheduled: ${appointment.artistNameSnapshot}`,
    message: `${appointment.projectNameSnapshot} moved to ${data.appointmentDate} ${data.startTime}–${data.endTime}.`,
    relatedArtistId: appointment.artistId,
    relatedProjectId: appointment.projectId,
    relatedAppointmentId: appointment.appointmentId,
    metadata: {
      artistName: appointment.artistNameSnapshot,
      appointmentDate: data.appointmentDate,
      startTime: data.startTime,
      endTime: data.endTime,
      appointmentType: appointment.appointmentType,
      priority: appointment.priority || 'Normal',
      reason: data.reason || '',
      headingEn: 'Recording Session Rescheduled',
      headingAm: 'የቀረጻ ቀጠሮ ተቀይሯል',
    },
  });

  await logActivity({
    req,
    action: 'appointment_rescheduled',
    module: 'appointments',
    targetId: appointment.appointmentId,
    changes: { newDate: data.appointmentDate, startTime: data.startTime, endTime: data.endTime },
    details: data.reason || `Rescheduled to ${data.appointmentDate}`,
  });

  return res.status(200).json({
    success: true,
    message: `Appointment ${appointment.appointmentId} rescheduled to ${data.appointmentDate} (${data.startTime}–${data.endTime}).`,
    data: { appointment: appointment.toJSON() },
  });
});

export const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  const { status, note } = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';
  const previousStatus = appointment.appointmentStatus;

  if (previousStatus === status) {
    return res.status(200).json({
      success: true,
      message: `Appointment is already marked as ${status}.`,
      data: { appointment: appointment.toJSON() },
    });
  }

  appointment.appointmentStatus = status;
  if (status === 'Confirmed') {
    appointment.contactStatus = 'Confirmed';
  }
  if (status === 'Recording Started' && !appointment.recordingStartedAt) {
    appointment.recordingStartedAt = new Date();
  }
  if (status === 'Cancelled') {
    appointment.cancelledAt = new Date();
    appointment.contactStatus = 'Cancelled';
  }

  appointment.statusHistory.push({
    previousStatus,
    status,
    changedAt: new Date(),
    note: note || '',
    changedBy: adminUsername,
  });
  appointment.updatedBy = adminUsername;
  await appointment.save();

  // Notification & reminder lifecycle synchronization
  if (status === 'Recording Started') {
    await cancelRemindersForAppointment(appointment.appointmentId, 'Recording started');
    await createNotificationIdempotent({
      idempotencyKey: buildNotificationIdempotencyKey({
        scope: 'apt',
        entityId: appointment.appointmentId,
        version: appointment.scheduleVersion || 1,
        event: 'recording_started',
      }),
      type: 'recording_started',
      severity: 'info',
      title: `Recording Started: ${appointment.artistNameSnapshot}`,
      message: `${appointment.projectNameSnapshot} is now in recording in ${appointment.studioRoom}.`,
      relatedArtistId: appointment.artistId,
      relatedProjectId: appointment.projectId,
      relatedAppointmentId: appointment.appointmentId,
    });
  } else if (status === 'Recording Completed') {
    await cancelRemindersForAppointment(appointment.appointmentId, 'Recording completed');
    await createNotificationIdempotent({
      idempotencyKey: buildNotificationIdempotencyKey({
        scope: 'apt',
        entityId: appointment.appointmentId,
        version: appointment.scheduleVersion || 1,
        event: 'recording_completed',
      }),
      type: 'recording_completed',
      severity: 'success',
      title: `Recording Completed: ${appointment.artistNameSnapshot}`,
      message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) has finished recording.`,
      relatedArtistId: appointment.artistId,
      relatedProjectId: appointment.projectId,
      relatedAppointmentId: appointment.appointmentId,
    });
  } else if (status === 'Cancelled' || status === 'No Show') {
    await cancelRemindersForAppointment(appointment.appointmentId, `Status changed to ${status}`);
    if (status === 'Cancelled') {
      await createNotificationIdempotent({
        idempotencyKey: buildNotificationIdempotencyKey({
          scope: 'apt',
          entityId: appointment.appointmentId,
          version: appointment.scheduleVersion || 1,
          event: 'cancelled',
        }),
        type: 'appointment_cancelled',
        severity: 'warning',
        title: `Appointment Cancelled: ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) was cancelled.`,
        relatedArtistId: appointment.artistId,
        relatedProjectId: appointment.projectId,
        relatedAppointmentId: appointment.appointmentId,
      });
    } else if (status === 'No Show') {
      await createNotificationIdempotent({
        idempotencyKey: buildNotificationIdempotencyKey({
          scope: 'apt',
          entityId: appointment.appointmentId,
          version: appointment.scheduleVersion || 1,
          event: 'missed',
        }),
        type: 'appointment_missed',
        severity: 'urgent',
        title: `Marked Missed (No Show): ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) was marked as missed.`,
        relatedArtistId: appointment.artistId,
        relatedProjectId: appointment.projectId,
        relatedAppointmentId: appointment.appointmentId,
      });
    }
  }

  // Synchronize MusicProject workflow status
  const project = await MusicProject.findById(appointment.projectObjectId);
  if (project && !['Completed', 'Cancelled'].includes(project.status)) {
    if (status === 'Confirmed' && ['Registered', 'Planning', 'Awaiting Artist Contact', 'Appointment Scheduled'].includes(project.status)) {
      appendProjectStatus(project, 'Ready for Recording', `Appointment ${appointment.appointmentId} confirmed`, adminUsername);
    } else if (status === 'Artist Arrived' && ['Appointment Scheduled', 'Ready for Recording'].includes(project.status)) {
      appendProjectStatus(project, 'Ready for Recording', `Artist arrived for ${appointment.appointmentId}`, adminUsername);
    } else if (status === 'Recording Started') {
      appendProjectStatus(project, 'In Recording', `Recording started (${appointment.appointmentId})`, adminUsername);
    } else if (status === 'Recording Completed') {
      appendProjectStatus(project, 'Recording Completed', `Recording completed (${appointment.appointmentId})`, adminUsername);
    } else if (status === 'Cancelled' && project.activeAppointmentId === appointment.appointmentId) {
      project.finalRecordingAppointmentDate = null;
      project.activeAppointmentId = null;
      project.activeAppointmentObjectId = null;
      appendProjectStatus(project, 'Awaiting Artist Contact', `Appointment ${appointment.appointmentId} cancelled`, adminUsername);
    } else if (status === 'No Show' && project.activeAppointmentId === appointment.appointmentId) {
      project.finalRecordingAppointmentDate = null;
      project.activeAppointmentId = null;
      project.activeAppointmentObjectId = null;
      appendProjectStatus(project, 'Awaiting Artist Contact', `No show on ${appointment.appointmentId}`, adminUsername);
    }
    await project.save();
  }

  await logActivity({
    req,
    action: 'appointment_status_changed',
    module: 'appointments',
    targetId: appointment.appointmentId,
    changes: { previousStatus, status },
    details: note || `Appointment status changed to ${status}`,
  });

  return res.status(200).json({
    success: true,
    message: `Appointment status updated to ${status}.`,
    data: { appointment: appointment.toJSON() },
  });
});

export const updateContactStatus = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  const { contactStatus, note } = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';
  appointment.contactStatus = contactStatus;
  if (contactStatus === 'Confirmed' && appointment.appointmentStatus === 'Scheduled') {
    const prev = appointment.appointmentStatus;
    appointment.appointmentStatus = 'Confirmed';
    appointment.statusHistory.push({
      previousStatus: prev,
      status: 'Confirmed',
      changedAt: new Date(),
      note: note || 'Artist confirmed attendance',
      changedBy: adminUsername,
    });
  }
  appointment.updatedBy = adminUsername;
  await appointment.save();

  return res.status(200).json({
    success: true,
    message: `Contact status updated to ${contactStatus}.`,
    data: { appointment: appointment.toJSON() },
  });
});

export const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  if (appointment.appointmentStatus === 'Cancelled') {
    return res.status(200).json({
      success: true,
      message: 'Appointment is already cancelled.',
      data: { appointment: appointment.toJSON() },
    });
  }

  const adminUsername = req.admin?.username || 'admin';
  const previousStatus = appointment.appointmentStatus;
  const reason = (req.body?.reason || req.query?.reason || 'Cancelled by producer').toString().trim();

  appointment.appointmentStatus = 'Cancelled';
  appointment.contactStatus = 'Cancelled';
  appointment.cancelledAt = new Date();
  appointment.statusHistory.push({
    previousStatus,
    status: 'Cancelled',
    changedAt: new Date(),
    note: reason,
    changedBy: adminUsername,
  });
  appointment.updatedBy = adminUsername;
  await appointment.save();

  const project = await MusicProject.findById(appointment.projectObjectId);
  if (project && project.activeAppointmentId === appointment.appointmentId) {
    project.finalRecordingAppointmentDate = null;
    project.activeAppointmentId = null;
    project.activeAppointmentObjectId = null;
    if (!['Completed', 'Cancelled'].includes(project.status)) {
      appendProjectStatus(
        project,
        'Awaiting Artist Contact',
        `Appointment ${appointment.appointmentId} cancelled: ${reason}`,
        adminUsername
      );
    }
    await project.save();
  }

  await cancelRemindersForAppointment(appointment.appointmentId, reason);
  await createNotificationIdempotent({
    idempotencyKey: buildNotificationIdempotencyKey({
      scope: 'apt',
      entityId: appointment.appointmentId,
      version: appointment.scheduleVersion || 1,
      event: 'cancelled',
    }),
    type: 'appointment_cancelled',
    severity: 'warning',
    title: `Appointment Cancelled: ${appointment.artistNameSnapshot}`,
    message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) was cancelled: ${reason}`,
    relatedArtistId: appointment.artistId,
    relatedProjectId: appointment.projectId,
    relatedAppointmentId: appointment.appointmentId,
    metadata: {
      artistName: appointment.artistNameSnapshot,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      appointmentType: appointment.appointmentType,
      priority: appointment.priority || 'Normal',
      reason,
      headingEn: 'Recording Session Cancelled',
      headingAm: 'የቀረጻ ቀጠሮ ተሰርዟል',
    },
  });

  await logActivity({
    req,
    action: 'appointment_cancelled',
    module: 'appointments',
    targetId: appointment.appointmentId,
    details: reason,
  });

  return res.status(200).json({
    success: true,
    message: `Appointment ${appointment.appointmentId} cancelled and preserved in history.`,
    data: { appointment: appointment.toJSON() },
  });
});

export const getDailyQueue = asyncHandler(async (req, res) => {
  const now = new Date();
  const today = getAddisAbabaDateStr(now);
  const tomorrow = addDaysToDateStr(today, 1);
  const nextWeek = addDaysToDateStr(today, 7);

  const [todayDocs, upcomingDocs, unconfirmedDocs, inProgressDocs, candidateMissedDocs] =
    await Promise.all([
      Appointment.find({ appointmentDate: today }).sort({ startDateTime: 1 }),
      Appointment.find({
        appointmentDate: { $gte: today, $lte: nextWeek },
        appointmentStatus: { $nin: ['Cancelled', 'No Show', 'Recording Completed'] },
      }).sort({ startDateTime: 1 }),
      Appointment.find({
        appointmentDate: { $gte: today, $lte: nextWeek },
        contactStatus: { $ne: 'Confirmed' },
        appointmentStatus: { $in: ['Scheduled', 'Rescheduled'] },
      }).sort({ startDateTime: 1 }),
      Appointment.find({
        appointmentStatus: 'Recording Started',
      }).sort({ recordingStartedAt: 1, startDateTime: 1 }),
      Appointment.find({
        endDateTime: { $lt: now },
        appointmentStatus: { $in: ['Scheduled', 'Confirmed', 'Rescheduled', 'Artist Arrived'] },
      }).sort({ endDateTime: -1 }).limit(30),
    ]);

  const missed = candidateMissedDocs.filter((doc) => isAppointmentOverdue(doc, now));

  const serialize = (list) => list.map((d) => d.toJSON());

  return res.status(200).json({
    success: true,
    data: {
      date: today,
      tomorrow,
      nextWeekEnd: nextWeek,
      timezone: STUDIO_TIMEZONE,
      generatedAt: now.toISOString(),
      today: serialize(todayDocs),
      upcoming: serialize(upcomingDocs),
      unconfirmed: serialize(unconfirmedDocs),
      missed: serialize(missed),
      inProgress: serialize(inProgressDocs),
      ...(req.query.includeCounts === 'false'
        ? {}
        : {
            counts: {
              today: todayDocs.length,
              upcoming: upcomingDocs.length,
              unconfirmed: unconfirmedDocs.length,
              missed: missed.length,
              inProgress: inProgressDocs.length,
            },
          }),
    },
  });
});

export const acknowledgeAppointmentArrival = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = isValidObjectId(id)
    ? { $or: [{ _id: id }, { appointmentId: String(id).trim().toUpperCase() }] }
    : { appointmentId: String(id).trim().toUpperCase() };

  const appointment = await Appointment.findOne(query);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404);
  }

  const adminUsername = req.admin?.username || 'admin';
  const currentVersion = appointment.scheduleVersion || 1;

  // Idempotent: acknowledge only this appointment instance without altering status or finances
  if (
    !appointment.arrivalAcknowledgedAt ||
    appointment.arrivalAcknowledgedVersion !== currentVersion
  ) {
    appointment.arrivalAcknowledgedAt = new Date();
    appointment.arrivalAcknowledgedBy = adminUsername;
    appointment.arrivalAcknowledgedVersion = currentVersion;
    appointment.updatedBy = adminUsername;
    await appointment.save();

    await logActivity({
      req,
      action: 'appointment_arrival_acknowledged',
      module: 'appointments',
      targetId: appointment.appointmentId,
      changes: {
        scheduleVersion: currentVersion,
        arrivalAcknowledgedAt: appointment.arrivalAcknowledgedAt,
      },
      details: `Arrival notification acknowledged for ${appointment.artistNameSnapshot}`,
    });
  }

  return res.status(200).json({
    success: true,
    message: 'Appointment notification acknowledged.',
    data: { appointment: appointment.toJSON() },
  });
});

export const addFollowUpNote = asyncHandler(async (req, res) => {
  const appointment = await resolveAppointment(req.params.id);
  if (!appointment) {
    throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
  }

  const adminUsername = req.admin?.username || 'admin';
  appointment.followUpNotes.push({
    note: req.validatedBody.note,
    addedBy: adminUsername,
    addedAt: new Date(),
  });
  appointment.updatedBy = adminUsername;
  await appointment.save();

  return res.status(201).json({
    success: true,
    message: 'Follow-up note added.',
    data: { appointment: appointment.toJSON() },
  });
});
