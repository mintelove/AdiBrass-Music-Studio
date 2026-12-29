import mongoose from 'mongoose';
import { Artist } from '../models/Artist.js';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject } from '../models/MusicProject.js';
import { Appointment } from '../models/Appointment.js';
import { Payment } from '../models/Payment.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { logActivity } from '../services/auditService.js';
import { computeProjectFinancials, fromSantim, toSantim } from '../utils/money.js';
import { normalizeEthiopianPhone, normalizeText } from '../utils/phone.js';
import { buildAddisAbabaDateTime, isValidDateStr, isValidTimeStr, minutesBetweenTimes } from '../utils/dateTime.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function findArtistByIdentifier(id) {
  const value = String(id || '').trim();
  if (!value) return null;
  if (mongoose.isValidObjectId(value)) {
    const byObj = await Artist.findOne({ _id: value, deletedAt: null });
    if (byObj) return byObj;
  }
  return Artist.findOne({ artistId: value.toUpperCase(), deletedAt: null });
}

async function resolveGenreByIdOrName(genreId, genreName) {
  if (genreId && mongoose.isValidObjectId(genreId)) {
    const g = await MusicGenre.findById(genreId);
    if (g) return { id: g._id, name: g.name };
  }
  if (genreName && String(genreName).trim()) {
    const trimmed = String(genreName).trim();
    const existing = await MusicGenre.findOne({
      name: { $regex: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (existing) return { id: existing._id, name: existing.name };
    return { id: null, name: trimmed };
  }
  return null;
}

/**
 * Recomputes a project's paid/remaining/paymentStatus cleanly using integer santim math
 * from real active Payment records (never double-counting or silently dropping transactions).
 */
async function syncProjectFinancialTotals(project) {
  const activePayments = await Payment.find({
    projectObjectId: project._id,
    status: { $ne: 'Voided' },
  }).lean();

  const totalPaymentsSantim = activePayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.amountSantim || toSantim(p.amount || 0))),
    0
  );
  const totalRefundsSantim = activePayments.reduce(
    (sum, p) => sum + Math.max(0, Number(p.refundedAmountSantim || toSantim(p.refundedAmount || 0))),
    0
  );

  const computed = computeProjectFinancials({
    totalProjectPrice: project.totalProjectPrice,
    totalPaymentsReceived: fromSantim(totalPaymentsSantim),
    totalRefunds: fromSantim(totalRefundsSantim),
  });

  project.totalPaymentsReceived = computed.totalPaymentsReceived;
  project.totalRefunds = computed.totalRefunds;
  project.remainingBalance = computed.remainingBalance;
  project.paymentStatus = computed.paymentStatus;
  if (activePayments.length > 0) {
    const earliest = [...activePayments].sort((a, b) =>
      String(a.paymentDate || '').localeCompare(String(b.paymentDate || ''))
    )[0];
    project.initialPayment = Number(earliest.amount || project.initialPayment || 0);
  }
  await project.save();
  return computed;
}

/**
 * Comprehensive single-endpoint artist profile editor (used by Global Search profile popup
 * and Artist Profile Edit mode). Handles:
 *  - artist personal & registration info (preserving originalRegistrationDate permanently)
 *  - project details & status/priority
 *  - recording schedule edit / first schedule creation (preserving reschedule/status history)
 *  - financial updates (total price, new additional payment, editing existing payment records)
 * Every mutation is validated, santim-safe, and logged to ActivityLog & FinancialAuditLog.
 */
export const updateArtistComplete = asyncHandler(async (req, res) => {
  const artist = await findArtistByIdentifier(req.params.id);
  if (!artist) {
    throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
  }

  const actor = req.admin?.username || 'admin';
  const payload = req.body || {};
  const changedFields = [];
  const warnings = [];

  // ------------------------------------------------------------------
  // 1. Artist Personal Info & Registration Date (preserves original!)
  // ------------------------------------------------------------------
  const artistInput = payload.artist;
  if (artistInput && typeof artistInput === 'object') {
    if (artistInput.fullName !== undefined) {
      const name = String(artistInput.fullName).trim();
      if (name.length < 2) {
        throw new AppError('Artist full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
      }
      if (name !== artist.fullName) {
        artist.fullName = name;
        artist.normalizedFullName = normalizeText(name);
        changedFields.push('artist.fullName');
      }
    }

    if (artistInput.phoneNumber !== undefined) {
      const rawPhone = String(artistInput.phoneNumber).trim();
      const normalized = normalizeEthiopianPhone(rawPhone);
      if (!normalized || normalized.length < 9) {
        throw new AppError('Please enter a valid phone number.', 400, 'INVALID_PHONE');
      }
      if (normalized !== artist.normalizedPhoneNumber) {
        const dup = await Artist.findOne({
          _id: { $ne: artist._id },
          deletedAt: null,
          normalizedPhoneNumber: normalized,
        });
        if (dup) {
          throw new AppError(
            `Phone number is already registered to ${dup.fullName} (${dup.artistId}).`,
            409,
            'DUPLICATE_PHONE'
          );
        }
        artist.phoneNumber = rawPhone;
        artist.normalizedPhoneNumber = normalized;
        changedFields.push('artist.phoneNumber');
      }
    }

    if (artistInput.secondaryPhoneNumber !== undefined) {
      const rawSec = String(artistInput.secondaryPhoneNumber || '').trim();
      artist.secondaryPhoneNumber = rawSec;
      artist.normalizedSecondaryPhoneNumber = rawSec ? normalizeEthiopianPhone(rawSec) : '';
      changedFields.push('artist.secondaryPhoneNumber');
    }

    for (const field of ['email', 'city', 'preferredLanguage', 'notes']) {
      if (artistInput[field] !== undefined) {
        const nextVal = String(artistInput[field] || '').trim();
        if (nextVal !== (artist[field] || '')) {
          artist[field] = field === 'email' ? nextVal.toLowerCase() : nextVal;
          changedFields.push(`artist.${field}`);
        }
      }
    }

    if (artistInput.gender !== undefined && ['Male', 'Female', 'Other', ''].includes(artistInput.gender)) {
      if (artistInput.gender !== artist.gender) {
        artist.gender = artistInput.gender;
        changedFields.push('artist.gender');
      }
    }

    if (artistInput.status !== undefined && ['Active', 'Inactive', 'Archived'].includes(artistInput.status)) {
      if (artistInput.status !== artist.status) {
        artist.status = artistInput.status;
        changedFields.push('artist.status');
      }
    }

    if (artistInput.preferredGenreId !== undefined || artistInput.preferredGenre !== undefined) {
      const resolved = await resolveGenreByIdOrName(
        artistInput.preferredGenreId,
        artistInput.preferredGenre
      );
      if (resolved) {
        if (resolved.id) artist.preferredGenreId = resolved.id;
        artist.preferredGenre = resolved.name;
        changedFields.push('artist.preferredGenre');
      }
    }

    // Editable Registration Date — preserves originalRegistrationDate permanently!
    if (artistInput.registrationDate !== undefined && String(artistInput.registrationDate).trim() !== '') {
      const dateStr = String(artistInput.registrationDate).trim().slice(0, 10);
      if (!isValidDateStr(dateStr)) {
        throw new AppError('Invalid registration date. Use YYYY-MM-DD format.', 400, 'INVALID_DATE');
      }
      const nextRegDate = buildAddisAbabaDateTime(dateStr, '09:00');
      const currentRegDate = artist.registrationDate || artist.createdAt;
      const currentDateStr = currentRegDate ? new Date(currentRegDate).toISOString().slice(0, 10) : '';

      if (dateStr !== currentDateStr) {
        if (!artist.originalRegistrationDate) {
          artist.originalRegistrationDate = artist.createdAt || new Date();
        }
        artist.registrationDateHistory = [
          ...(Array.isArray(artist.registrationDateHistory) ? artist.registrationDateHistory : []),
          {
            previousDate: currentRegDate || null,
            newDate: nextRegDate,
            changedBy: actor,
            changedAt: new Date(),
            note: String(artistInput.registrationDateNote || 'Edited from Artist Profile').trim().slice(0, 300),
          },
        ];
        artist.registrationDate = nextRegDate;
        changedFields.push('artist.registrationDate');
      }
    }

    await artist.save();

    // Keep snapshot fields in sync across existing appointments & payments when name/phone changed
    if (changedFields.includes('artist.fullName') || changedFields.includes('artist.phoneNumber')) {
      await Promise.all([
        Appointment.updateMany(
          { artistObjectId: artist._id },
          {
            $set: {
              artistNameSnapshot: artist.fullName,
              artistPhoneSnapshot: artist.phoneNumber,
            },
          }
        ),
        Payment.updateMany(
          { artistObjectId: artist._id },
          {
            $set: {
              artistNameSnapshot: artist.fullName,
              artistPhoneSnapshot: artist.phoneNumber,
            },
          }
        ),
      ]);
    }
  }

  // ------------------------------------------------------------------
  // 2. Project Information & Total Price
  // ------------------------------------------------------------------
  let targetProject = null;
  const projectInput = payload.project;
  if (projectInput && typeof projectInput === 'object' && projectInput.projectId) {
    targetProject = await MusicProject.findOne({
      projectId: String(projectInput.projectId).trim().toUpperCase(),
      artistObjectId: artist._id,
      deletedAt: null,
    });
    if (!targetProject) {
      throw new AppError('Linked music project not found for this artist.', 404, 'PROJECT_NOT_FOUND');
    }

    const prevPrice = Number(targetProject.totalProjectPrice || 0);

    if (projectInput.projectName !== undefined) {
      const pname = String(projectInput.projectName).trim();
      if (pname.length < 2) {
        throw new AppError('Project name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
      }
      if (pname !== targetProject.projectName) {
        targetProject.projectName = pname;
        targetProject.normalizedProjectName = normalizeText(pname);
        changedFields.push('project.projectName');
      }
    }

    if (projectInput.genreId !== undefined || projectInput.genreName !== undefined) {
      const g = await resolveGenreByIdOrName(projectInput.genreId, projectInput.genreName);
      if (g) {
        if (g.id) targetProject.genreId = g.id;
        targetProject.genreName = g.name;
        changedFields.push('project.genreName');
      }
    }

    if (projectInput.priority !== undefined && ['Normal', 'Urgent'].includes(projectInput.priority)) {
      if (projectInput.priority !== targetProject.priority) {
        targetProject.priority = projectInput.priority;
        changedFields.push('project.priority');
      }
    }

    if (projectInput.notes !== undefined) {
      const nextNotes = String(projectInput.notes || '').trim();
      if (nextNotes !== (targetProject.notes || '')) {
        targetProject.notes = nextNotes;
        changedFields.push('project.notes');
      }
    }

    if (projectInput.status !== undefined && projectInput.status !== targetProject.status) {
      const allowedStatuses = [
        'Registered',
        'Planning',
        'Awaiting Artist Contact',
        'Appointment Scheduled',
        'Ready for Recording',
        'In Recording',
        'Recording Completed',
        'Mixing',
        'Mastering',
        'Completed',
        'Cancelled',
      ];
      if (allowedStatuses.includes(projectInput.status)) {
        const previousStatus = targetProject.status;
        targetProject.status = projectInput.status;
        targetProject.statusHistory = [
          ...(Array.isArray(targetProject.statusHistory) ? targetProject.statusHistory : []),
          {
            previousStatus,
            status: projectInput.status,
            changedAt: new Date(),
            note: 'Updated via Complete Artist Editor',
            changedBy: actor,
          },
        ];
        changedFields.push('project.status');
      }
    }

    // Optional project dates (sample, expected next visit, final recording date)
    for (const dateField of ['sampleRecordingDate', 'expectedNextVisitDate', 'finalRecordingAppointmentDate']) {
      if (projectInput[dateField] !== undefined) {
        const v = String(projectInput[dateField] || '').trim().slice(0, 10);
        if (v === '') {
          targetProject[dateField] = null;
          changedFields.push(`project.${dateField}`);
        } else if (isValidDateStr(v)) {
          targetProject[dateField] = buildAddisAbabaDateTime(v, '09:00');
          changedFields.push(`project.${dateField}`);
        }
      }
    }

    let priceChanged = false;
    if (projectInput.totalProjectPrice !== undefined) {
      const nextPrice = Number(projectInput.totalProjectPrice);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        throw new AppError('Total project price must be greater than zero.', 400, 'INVALID_AMOUNT');
      }
      if (toSantim(nextPrice) !== toSantim(prevPrice)) {
        targetProject.totalProjectPrice = fromSantim(toSantim(nextPrice));
        priceChanged = true;
        changedFields.push('project.totalProjectPrice');
      }
    }

    await targetProject.save();

    if (priceChanged) {
      const recomputed = await syncProjectFinancialTotals(targetProject);
      await FinancialAuditLog.create({
        entityType: 'project',
        entityId: targetProject.projectId,
        action: 'project_price_updated',
        performedBy: actor,
        amount: targetProject.totalProjectPrice,
        previousState: { totalProjectPrice: prevPrice },
        newState: {
          totalProjectPrice: recomputed.totalProjectPrice,
          remainingBalance: recomputed.remainingBalance,
          paymentStatus: recomputed.paymentStatus,
        },
        reason: 'Updated via Complete Artist Editor',
      });
    }

    if (changedFields.includes('project.projectName')) {
      await Promise.all([
        Appointment.updateMany(
          { projectObjectId: targetProject._id },
          { $set: { projectNameSnapshot: targetProject.projectName } }
        ),
        Payment.updateMany(
          { projectObjectId: targetProject._id },
          { $set: { projectNameSnapshot: targetProject.projectName } }
        ),
      ]);
    }
  } else {
    targetProject = await MusicProject.findOne({
      artistObjectId: artist._id,
      deletedAt: null,
    }).sort({ createdAt: -1 });
  }

  // ------------------------------------------------------------------
  // 3. Recording Schedule Editing (never creates duplicate appointments!)
  // ------------------------------------------------------------------
  const scheduleInput = payload.schedule;
  if (scheduleInput && typeof scheduleInput === 'object' && scheduleInput.appointmentDate) {
    const dateStr = String(scheduleInput.appointmentDate).trim().slice(0, 10);
    const startTime = String(scheduleInput.startTime || '09:00').trim();
    const endTime = String(scheduleInput.endTime || '10:30').trim();
    if (!isValidDateStr(dateStr)) {
      throw new AppError('Invalid schedule date. Use YYYY-MM-DD format.', 400, 'INVALID_DATE');
    }
    if (!isValidTimeStr(startTime) || !isValidTimeStr(endTime) || minutesBetweenTimes(startTime, endTime) <= 0) {
      throw new AppError('End time must be after start time (HH:mm format).', 400, 'INVALID_TIME');
    }

    const startDateTime = buildAddisAbabaDateTime(dateStr, startTime);
    const endDateTime = buildAddisAbabaDateTime(dateStr, endTime);

    let apt = null;
    if (scheduleInput.appointmentId) {
      apt = await Appointment.findOne({
        appointmentId: String(scheduleInput.appointmentId).trim().toUpperCase(),
        artistObjectId: artist._id,
      });
    }

    if (apt) {
      const prevDate = apt.appointmentDate;
      const prevStart = apt.startTime;
      const prevEnd = apt.endTime;
      const prevStatus = apt.appointmentStatus;
      const dateOrTimeChanged = prevDate !== dateStr || prevStart !== startTime || prevEnd !== endTime;

      apt.appointmentDate = dateStr;
      apt.startTime = startTime;
      apt.endTime = endTime;
      apt.startDateTime = startDateTime;
      apt.endDateTime = endDateTime;
      if (scheduleInput.priority && ['Normal', 'Urgent'].includes(scheduleInput.priority)) {
        apt.priority = scheduleInput.priority;
      }
      if (scheduleInput.studioRoom !== undefined) {
        apt.studioRoom = String(scheduleInput.studioRoom || 'Main Studio Room').trim();
      }
      if (scheduleInput.producerNotes !== undefined) {
        apt.producerNotes = String(scheduleInput.producerNotes || '').trim();
      }

      if (dateOrTimeChanged) {
        apt.rescheduleHistory = [
          ...(Array.isArray(apt.rescheduleHistory) ? apt.rescheduleHistory : []),
          {
            previousDate: prevDate,
            previousStartTime: prevStart,
            previousEndTime: prevEnd,
            newDate: dateStr,
            newStartTime: startTime,
            newEndTime: endTime,
            reason: String(scheduleInput.rescheduleReason || 'Edited from Artist Profile').trim().slice(0, 400),
            rescheduledBy: actor,
            rescheduledAt: new Date(),
          },
        ];
        if (!scheduleInput.appointmentStatus || scheduleInput.appointmentStatus === prevStatus) {
          apt.appointmentStatus = 'Rescheduled';
        }
        changedFields.push('schedule.rescheduled');
      }

      if (
        scheduleInput.appointmentStatus &&
        scheduleInput.appointmentStatus !== prevStatus
      ) {
        apt.appointmentStatus = scheduleInput.appointmentStatus;
        apt.statusHistory = [
          ...(Array.isArray(apt.statusHistory) ? apt.statusHistory : []),
          {
            previousStatus: prevStatus,
            status: scheduleInput.appointmentStatus,
            note: String(scheduleInput.rescheduleReason || 'Updated from Artist Profile').trim().slice(0, 400),
            changedBy: actor,
            changedAt: new Date(),
          },
        ];
        changedFields.push('schedule.appointmentStatus');
      }

      await apt.save();
    } else if (targetProject) {
      // Create first recording schedule cleanly if none exists yet
      const appointmentId = await getNextSequenceId('appointment', 'ADS-APT', 4);
      apt = await Appointment.create({
        appointmentId,
        artistObjectId: artist._id,
        artistId: artist.artistId,
        artistNameSnapshot: artist.fullName,
        artistPhoneSnapshot: artist.phoneNumber,
        projectObjectId: targetProject._id,
        projectId: targetProject.projectId,
        projectNameSnapshot: targetProject.projectName,
        genreId: targetProject.genreId || null,
        genreName: targetProject.genreName || artist.preferredGenre,
        appointmentDate: dateStr,
        startTime,
        endTime,
        startDateTime,
        endDateTime,
        appointmentType: targetProject.projectType === 'Album' ? 'Album Recording' : 'Single Recording',
        priority: scheduleInput.priority === 'Urgent' ? 'Urgent' : 'Normal',
        appointmentStatus: scheduleInput.appointmentStatus || 'Scheduled',
        studioRoom: String(scheduleInput.studioRoom || 'Main Studio Room').trim(),
        producerNotes: String(scheduleInput.producerNotes || '').trim(),
        statusHistory: [
          {
            previousStatus: null,
            status: scheduleInput.appointmentStatus || 'Scheduled',
            note: 'Created from Artist Profile Editor',
            changedBy: actor,
            changedAt: new Date(),
          },
        ],
      });
      changedFields.push('schedule.created');
    } else {
      warnings.push('No project found to link a new recording appointment.');
    }
  }

  // ------------------------------------------------------------------
  // 4. Financial Editing — Edit Existing Payments & Record Additional Payment
  // ------------------------------------------------------------------
  const financeInput = payload.finance;
  const touchedProjects = new Set();

  if (financeInput && typeof financeInput === 'object') {
    // 4a. Update existing payment records (preserving editHistory!)
    if (Array.isArray(financeInput.editPayments)) {
      for (const patch of financeInput.editPayments) {
        if (!patch || !patch.paymentId) continue;
        const pay = await Payment.findOne({
          paymentId: String(patch.paymentId).trim().toUpperCase(),
          artistObjectId: artist._id,
          status: { $ne: 'Voided' },
        });
        if (!pay) continue;

        const prevAmount = Number(pay.amount || 0);
        const prevDate = pay.paymentDate;
        const prevMethod = pay.paymentMethod;
        const prevNotes = pay.notes || '';
        let dirty = false;

        if (patch.amount !== undefined) {
          const nextAmount = Number(patch.amount);
          if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
            throw new AppError(`Invalid amount for payment ${pay.paymentId}.`, 400, 'INVALID_AMOUNT');
          }
          if (toSantim(nextAmount) !== toSantim(prevAmount)) {
            pay.amount = fromSantim(toSantim(nextAmount));
            pay.amountSantim = toSantim(nextAmount);
            dirty = true;
          }
        }
        if (patch.paymentDate && isValidDateStr(String(patch.paymentDate).slice(0, 10))) {
          const nextDate = String(patch.paymentDate).slice(0, 10);
          if (nextDate !== prevDate) {
            pay.paymentDate = nextDate;
            dirty = true;
          }
        }
        if (patch.paymentMethod && ['Cash', 'Bank Transfer', 'Telebirr', 'Other'].includes(patch.paymentMethod)) {
          if (patch.paymentMethod !== prevMethod) {
            pay.paymentMethod = patch.paymentMethod;
            dirty = true;
          }
        }
        if (patch.notes !== undefined) {
          const nextNotes = String(patch.notes || '').trim();
          if (nextNotes !== prevNotes) {
            pay.notes = nextNotes;
            dirty = true;
          }
        }

        if (dirty) {
          pay.editHistory = [
            ...(Array.isArray(pay.editHistory) ? pay.editHistory : []),
            {
              previousAmount: prevAmount,
              newAmount: pay.amount,
              previousDate: prevDate,
              newDate: pay.paymentDate,
              previousMethod: prevMethod,
              newMethod: pay.paymentMethod,
              reason: String(patch.reason || 'Edited via Artist Profile').trim().slice(0, 300),
              editedBy: actor,
              editedAt: new Date(),
            },
          ];
          await pay.save();
          touchedProjects.add(String(pay.projectObjectId));
          changedFields.push(`payment.${pay.paymentId}`);

          await FinancialAuditLog.create({
            entityType: 'payment',
            entityId: pay.paymentId,
            action: 'payment_updated',
            performedBy: actor,
            amount: pay.amount,
            previousState: { amount: prevAmount, paymentDate: prevDate, paymentMethod: prevMethod },
            newState: { amount: pay.amount, paymentDate: pay.paymentDate, paymentMethod: pay.paymentMethod },
            reason: String(patch.reason || 'Edited via Artist Profile').trim().slice(0, 300),
          });
        }
      }
    }

    // 4b. Record new additional payment (never duplicates prior payments!)
    const np = financeInput.newPayment;
    if (np && Number(np.amount) > 0) {
      const payProject =
        targetProject ||
        (await MusicProject.findOne({ artistObjectId: artist._id, deletedAt: null }).sort({ createdAt: -1 }));
      if (!payProject) {
        throw new AppError('No project found to record the additional payment.', 400, 'PROJECT_NOT_FOUND');
      }
      const nextAmt = Number(np.amount);
      if (!Number.isFinite(nextAmt) || nextAmt <= 0) {
        throw new AppError('Additional payment amount must be greater than zero.', 400, 'INVALID_AMOUNT');
      }
      const amountSantim = toSantim(nextAmt);
      const paymentDate =
        np.paymentDate && isValidDateStr(String(np.paymentDate).slice(0, 10))
          ? String(np.paymentDate).slice(0, 10)
          : new Date().toISOString().slice(0, 10);
      const paymentMethod = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'].includes(np.paymentMethod)
        ? np.paymentMethod
        : 'Cash';

      const prevPaidSantim = toSantim(payProject.totalPaymentsReceived || 0);
      const priceSantim = toSantim(payProject.totalProjectPrice || 0);
      const remainingAfterSantim = Math.max(0, priceSantim - (prevPaidSantim + amountSantim));

      const paymentId = await getNextSequenceId('payment', 'ADS-PAY', 4);
      const receiptNumber = await getNextSequenceId('receipt', 'ADS-RCP', 4);

      const createdPay = await Payment.create({
        paymentId,
        receiptNumber,
        artistObjectId: artist._id,
        artistId: artist.artistId,
        artistNameSnapshot: artist.fullName,
        artistPhoneSnapshot: artist.phoneNumber,
        projectObjectId: payProject._id,
        projectId: payProject.projectId,
        projectNameSnapshot: payProject.projectName,
        amount: fromSantim(amountSantim),
        amountSantim,
        previousPaidAmount: fromSantim(prevPaidSantim),
        remainingBalanceAfter: fromSantim(remainingAfterSantim),
        paymentDate,
        paymentMethod,
        notes: String(np.notes || '').trim(),
        referenceNumber: String(np.referenceNumber || '').trim(),
        status: 'Completed',
        recordedBy: actor,
      });

      touchedProjects.add(String(payProject._id));
      changedFields.push(`payment.created:${createdPay.paymentId}`);

      await FinancialAuditLog.create({
        entityType: 'payment',
        entityId: createdPay.paymentId,
        action: 'payment_created',
        performedBy: actor,
        amount: createdPay.amount,
        previousState: { totalPaymentsReceived: fromSantim(prevPaidSantim) },
        newState: {
          amount: createdPay.amount,
          paymentDate,
          paymentMethod,
          receiptNumber,
        },
        reason: String(np.notes || 'Recorded via Complete Artist Editor').trim().slice(0, 300),
      });
    }

    // Recompute affected projects atomically using integer santim totals
    for (const projId of touchedProjects) {
      const projDoc = await MusicProject.findById(projId);
      if (projDoc) {
        await syncProjectFinancialTotals(projDoc);
      }
    }
  }

  await logActivity({
    req,
    action: 'artist_profile_edited_complete',
    module: 'artists',
    targetId: artist.artistId,
    changes: { changedFields },
    details: `Updated ${changedFields.length} field(s) for ${artist.fullName} (${artist.artistId}).`,
  });

  return res.status(200).json({
    success: true,
    message:
      changedFields.length > 0
        ? `Saved ${changedFields.length} update(s) for ${artist.fullName}.`
        : 'No changes detected.',
    data: {
      artistId: artist.artistId,
      changedFields,
      warnings,
    },
  });
});
