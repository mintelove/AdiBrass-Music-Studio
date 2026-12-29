import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import artistRoutes from './artistRoutes.js';
import genreRoutes from './genreRoutes.js';
import projectRoutes from './projectRoutes.js';
import appointmentRoutes from './appointmentRoutes.js';
import settingsRoutes from './settingsRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import financeRoutes from './financeRoutes.js';
import systemRoutes from './systemRoutes.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { Artist } from '../models/Artist.js';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject } from '../models/MusicProject.js';
import { Appointment } from '../models/Appointment.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { Expense } from '../models/Expense.js';
import { getAddisAbabaDateStr, addDaysToDateStr, isValidDateStr, STUDIO_TIMEZONE } from '../utils/dateTime.js';
import { fromSantim, toSantim } from '../utils/money.js';
import { isAppointmentOverdue } from '../utils/reminderPlanner.js';
import { escapeRegex, extractPhoneSearchTokens, normalizeText } from '../utils/phone.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/artists', artistRoutes);
router.use('/genres', genreRoutes);
router.use('/projects', projectRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/settings', settingsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/finance', financeRoutes);
router.use('/system', systemRoutes);

// Real aggregated studio overview for the producer-focused Dashboard
router.get(
  '/studio/overview',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const today = getAddisAbabaDateStr(now);
    const tomorrow = addDaysToDateStr(today, 1);
    const nextWeek = addDaysToDateStr(today, 7);
    const weekAgo = addDaysToDateStr(today, -6);
    const monthStart = `${today.slice(0, 7)}-01`;

    const [
      artistCount,
      singleCount,
      albumCount,
      activeGenreCount,
      todayAppointments,
      tomorrowCount,
      upcomingCount,
      activePastAppointments,
      urgentProjectCount,
      unscheduledCount,
      financeAgg,
      allValidPayments,
      allRefunds,
      allActiveExpenses,
      recentPayments,
    ] = await Promise.all([
      Artist.countDocuments({ deletedAt: null }),
      MusicProject.countDocuments({ projectType: 'Single' }),
      MusicProject.countDocuments({ projectType: 'Album' }),
      MusicGenre.countDocuments({ status: 'Active' }),
      Appointment.find({
        appointmentDate: today,
        appointmentStatus: { $nin: ['Cancelled'] },
      })
        .sort({ startDateTime: 1 })
        .limit(20),
      Appointment.countDocuments({
        appointmentDate: tomorrow,
        appointmentStatus: { $nin: ['Cancelled', 'No Show'] },
      }),
      Appointment.countDocuments({
        appointmentDate: { $gte: today, $lte: nextWeek },
        appointmentStatus: { $nin: ['Cancelled', 'No Show', 'Recording Completed'] },
      }),
      Appointment.find({
        appointmentDate: { $lte: today },
        appointmentStatus: {
          $in: ['Scheduled', 'Confirmed', 'Artist Arrived', 'Recording Started', 'Rescheduled'],
        },
      }).select('appointmentStatus endDateTime'),
      MusicProject.countDocuments({
        priority: 'Urgent',
        status: { $nin: ['Completed', 'Cancelled'] },
      }),
      MusicProject.countDocuments({
        finalRecordingAppointmentDate: null,
        status: { $nin: ['Completed', 'Cancelled'] },
      }),
      MusicProject.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        {
          $group: {
            _id: '$artistObjectId',
            agreed: { $sum: '$totalProjectPrice' },
            paid: { $sum: '$totalPaymentsReceived' },
            refunded: { $sum: { $ifNull: ['$totalRefunds', 0] } },
          },
        },
      ]),
      Payment.find({ status: { $ne: 'Voided' } }).select('amountSantim paymentDate createdAt').lean(),
      Refund.find({}).select('amountSantim refundDate').lean(),
      Expense.find({ status: 'Active' }).select('amountSantim expenseDate').lean(),
      Payment.find({ status: { $ne: 'Voided' } })
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const overdueCount = activePastAppointments.filter((a) =>
      isAppointmentOverdue(a, now)
    ).length;

    // Attach real project payment status to today's queue items
    const todayProjectIds = todayAppointments.map((a) => a.projectObjectId).filter(Boolean);
    const projectFinRows = todayProjectIds.length
      ? await MusicProject.find({ _id: { $in: todayProjectIds } })
          .select('paymentStatus remainingBalance totalProjectPrice totalPaymentsReceived')
          .lean()
      : [];
    const projectFinMap = new Map(projectFinRows.map((p) => [p._id.toString(), p]));

    const todayQueue = todayAppointments.map((a) => {
      const base = a.toJSON();
      const pf = projectFinMap.get(String(a.projectObjectId || ''));
      const currentVersion = a.scheduleVersion || 1;
      const isArrivalAcknowledged = Boolean(
        a.arrivalAcknowledgedAt && a.arrivalAcknowledgedVersion === currentVersion
      );
      return {
        ...base,
        scheduleVersion: currentVersion,
        isArrivalAcknowledged,
        paymentStatus: pf?.paymentStatus || 'Unpaid',
        remainingBalance: pf?.remainingBalance ?? 0,
        totalProjectPrice: pf?.totalProjectPrice ?? 0,
        totalPaymentsReceived: pf?.totalPaymentsReceived ?? 0,
      };
    });

    // Real integer-santim income metrics (received payments minus refunds)
    const sumSantim = (rows, dateField, start, end) =>
      rows.reduce((acc, row) => {
        const d = row[dateField] || '';
        if ((!start || d >= start) && (!end || d <= end)) {
          return acc + (Number(row.amountSantim) || 0);
        }
        return acc;
      }, 0);

    const todayIncomeSantim =
      sumSantim(allValidPayments, 'paymentDate', today, today) -
      sumSantim(allRefunds, 'refundDate', today, today);
    const weekIncomeSantim =
      sumSantim(allValidPayments, 'paymentDate', weekAgo, today) -
      sumSantim(allRefunds, 'refundDate', weekAgo, today);
    const monthIncomeSantim =
      sumSantim(allValidPayments, 'paymentDate', monthStart, today) -
      sumSantim(allRefunds, 'refundDate', monthStart, today);
    const totalPaymentsSantim = sumSantim(allValidPayments, 'paymentDate', null, null);
    const totalRefundsSantim = sumSantim(allRefunds, 'refundDate', null, null);
    const totalExpensesSantim = sumSantim(allActiveExpenses, 'expenseDate', null, null);
    const netIncomeSantim = totalPaymentsSantim - totalRefundsSantim - totalExpensesSantim;

    const trend7Days = [];
    for (let i = -6; i <= 0; i++) {
      const dStr = addDaysToDateStr(today, i);
      const dayNet =
        sumSantim(allValidPayments, 'paymentDate', dStr, dStr) -
        sumSantim(allRefunds, 'refundDate', dStr, dStr);
      trend7Days.push({
        date: dStr,
        income: fromSantim(Math.max(0, dayNet)),
      });
    }

    // Real daily transaction series (8 x 3-hour Addis Ababa buckets for today)
    const hourFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: STUDIO_TIMEZONE,
      hour: 'numeric',
      hour12: false,
    });
    const dailyBuckets = new Array(8).fill(0);
    for (const p of allValidPayments) {
      if (p.paymentDate === today && p.createdAt) {
        const h = Number(hourFmt.format(new Date(p.createdAt))) % 24;
        const idx = Math.min(7, Math.max(0, Math.floor(h / 3)));
        dailyBuckets[idx] += Number(p.amountSantim) || 0;
      }
    }
    const dailySeries = dailyBuckets.map((santim, i) => ({
      label: `${String(i * 3).padStart(2, '0')}:00`,
      income: fromSantim(Math.max(0, santim)),
    }));

    // Real monthly series (last 12 rolling buckets = 30 days grouped cleanly by 2-3 days or exact 15 buckets of 2 days)
    const monthlySeries = [];
    for (let i = -28; i <= 0; i += 2) {
      const startD = addDaysToDateStr(today, i);
      const endD = addDaysToDateStr(today, Math.min(0, i + 1));
      const rangeNet =
        sumSantim(allValidPayments, 'paymentDate', startD, endD) -
        sumSantim(allRefunds, 'refundDate', startD, endD);
      monthlySeries.push({
        label: endD.slice(5),
        income: fromSantim(Math.max(0, rangeNet)),
      });
    }

    let totalValueSantim = 0;
    let totalPaidSantim = 0;
    let totalBalanceSantim = 0;
    let outstandingArtistsCount = 0;
    let fullyPaidArtistsCount = 0;
    let partiallyPaidArtistsCount = 0;
    let unpaidArtistsCount = 0;
    for (const row of financeAgg) {
      const agreed = toSantim(row.agreed || 0);
      const netPaid = Math.max(0, toSantim(row.paid || 0) - toSantim(row.refunded || 0));
      const rem = Math.max(0, agreed - netPaid);
      totalValueSantim += agreed;
      totalPaidSantim += netPaid;
      totalBalanceSantim += rem;
      if (rem > 0) outstandingArtistsCount += 1;
      if (netPaid === 0) unpaidArtistsCount += 1;
      else if (rem === 0) fullyPaidArtistsCount += 1;
      else partiallyPaidArtistsCount += 1;
    }

    return res.status(200).json({
      success: true,
      data: {
        activePhases: [
          'Phase 1: Foundation & UI',
          'Phase 2: Admin Authentication & Security',
          'Phase 3: Artist Management & Search',
          'Phase 4: Genres, Singles & Albums',
          'Phase 5: Recording Workflow & Appointments',
          'Phase 6: Dual Calendar & EN/AM Localization',
          'Phase 7: Daily Queue & Notifications',
          'Phase 8: Payments, Expenses & Financial Reports',
        ],
        todayDate: today,
        tomorrowDate: tomorrow,
        counts: {
          artists: artistCount,
          singles: singleCount,
          albums: albumCount,
          totalProjects: singleCount + albumCount,
          activeGenres: activeGenreCount,
          todaySessions: todayAppointments.length,
          tomorrowSessions: tomorrowCount,
          upcomingSessions: upcomingCount,
          overdueSessions: overdueCount,
          urgentCount: urgentProjectCount,
          unscheduledProjects: unscheduledCount,
        },
        todayQueue,
        financials: {
          currency: 'ETB',
          totalProjectValue: fromSantim(totalValueSantim),
          totalAmountPaid: fromSantim(totalPaidSantim),
          outstandingBalance: fromSantim(totalBalanceSantim),
          outstandingArtistsCount,
          fullyPaidArtistsCount,
          partiallyPaidArtistsCount,
          unpaidArtistsCount,
        },
        income: {
          today: fromSantim(Math.max(0, todayIncomeSantim)),
          thisWeek: fromSantim(Math.max(0, weekIncomeSantim)),
          thisMonth: fromSantim(Math.max(0, monthIncomeSantim)),
          totalPayments: fromSantim(totalPaymentsSantim),
          totalRefunds: fromSantim(totalRefundsSantim),
          totalExpenses: fromSantim(totalExpensesSantim),
          netIncome: fromSantim(netIncomeSantim),
        },
        trend7Days,
        dailySeries,
        monthlySeries,
        recentTransactions: recentPayments.map((p) => ({
          id: p._id.toString(),
          paymentId: p.paymentId,
          receiptNumber: p.receiptNumber,
          artistId: p.artistId,
          artistName: p.artistNameSnapshot,
          projectName: p.projectNameSnapshot,
          amount: p.amount,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod,
          status: p.status,
        })),
      },
    });
  })
);

// Real date-flexible income series for Dashboard Income Graph (integer-santim math, zero fabrication)
router.get(
  '/studio/income-series',
  requireAuth,
  asyncHandler(async (req, res) => {
    const today = getAddisAbabaDateStr(new Date());
    const allowedModes = new Set([
      'last7Days',
      'thisWeek',
      'thisMonth',
      'allTime',
      'single',
      'multi',
      'custom',
    ]);
    const mode = allowedModes.has(String(req.query.mode || ''))
      ? String(req.query.mode)
      : 'last7Days';

    const rawFrom = String(req.query.dateFrom || '').trim();
    const rawTo = String(req.query.dateTo || '').trim();
    const rawDates = String(req.query.dates || '').trim();

    let dateFrom = '';
    let dateTo = '';
    let explicitDates = [];

    if (mode === 'single') {
      const target = isValidDateStr(rawFrom) ? rawFrom : today;
      dateFrom = target;
      dateTo = target;
      explicitDates = [target];
    } else if (mode === 'multi') {
      explicitDates = Array.from(
        new Set(
          rawDates
            .split(',')
            .map((d) => d.trim())
            .filter(isValidDateStr)
        )
      ).sort();
      if (!explicitDates.length) {
        explicitDates = [today];
      }
      dateFrom = explicitDates[0];
      dateTo = explicitDates[explicitDates.length - 1];
    } else if (mode === 'custom') {
      const a = isValidDateStr(rawFrom) ? rawFrom : addDaysToDateStr(today, -6);
      const b = isValidDateStr(rawTo) ? rawTo : today;
      dateFrom = a <= b ? a : b;
      dateTo = a <= b ? b : a;
    } else if (mode === 'thisWeek') {
      const [y, m, d] = today.split('-').map(Number);
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const offsetToMon = dow === 0 ? -6 : 1 - dow;
      dateFrom = addDaysToDateStr(today, offsetToMon);
      dateTo = addDaysToDateStr(dateFrom, 6);
    } else if (mode === 'thisMonth') {
      // Allow frontend to supply exact Ethiopian or Gregorian month boundaries
      if (isValidDateStr(rawFrom) && isValidDateStr(rawTo)) {
        dateFrom = rawFrom <= rawTo ? rawFrom : rawTo;
        dateTo = rawFrom <= rawTo ? rawTo : rawFrom;
      } else {
        dateFrom = `${today.slice(0, 7)}-01`;
        dateTo = today;
      }
    } else if (mode === 'allTime') {
      dateFrom = '';
      dateTo = '';
    } else {
      // last7Days
      dateFrom = addDaysToDateStr(today, -6);
      dateTo = today;
    }

    const paymentFilter = { status: { $ne: 'Voided' } };
    const refundFilter = {};
    if (mode === 'multi') {
      paymentFilter.paymentDate = { $in: explicitDates };
      refundFilter.refundDate = { $in: explicitDates };
    } else if (dateFrom && dateTo) {
      paymentFilter.paymentDate = { $gte: dateFrom, $lte: dateTo };
      refundFilter.refundDate = { $gte: dateFrom, $lte: dateTo };
    }

    const [payments, refunds] = await Promise.all([
      Payment.find(paymentFilter)
        .select('paymentDate amountSantim artistNameSnapshot paymentMethod')
        .lean(),
      Refund.find(refundFilter).select('refundDate amountSantim').lean(),
    ]);

    const byDate = new Map();
    const ensure = (d) => {
      if (!byDate.has(d)) {
        byDate.set(d, { date: d, paymentsSantim: 0, refundsSantim: 0, count: 0 });
      }
      return byDate.get(d);
    };

    for (const p of payments) {
      if (!p.paymentDate) continue;
      const entry = ensure(p.paymentDate);
      entry.paymentsSantim += Number(p.amountSantim) || 0;
      entry.count += 1;
    }
    for (const r of refunds) {
      if (!r.refundDate) continue;
      const entry = ensure(r.refundDate);
      entry.refundsSantim += Number(r.amountSantim) || 0;
    }

    let orderedDates = [];
    if (mode === 'multi' || mode === 'single') {
      orderedDates = explicitDates;
    } else if (mode === 'allTime') {
      orderedDates = Array.from(byDate.keys()).sort();
    } else if (dateFrom && dateTo) {
      // Compute span; for ranges <= 45 days show full calendar timeline, otherwise show only active dates
      const [fy, fm, fd] = dateFrom.split('-').map(Number);
      const [ty, tm, td] = dateTo.split('-').map(Number);
      const spanDays =
        Math.round(
          (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000
        ) + 1;
      if (spanDays > 0 && spanDays <= 45) {
        for (let i = 0; i < spanDays; i += 1) {
          orderedDates.push(addDaysToDateStr(dateFrom, i));
        }
      } else {
        orderedDates = Array.from(byDate.keys()).sort();
      }
    }

    let totalPaymentsSantim = 0;
    let totalRefundsSantim = 0;
    let totalTransactions = 0;
    let activeDaysCount = 0;

    const series = orderedDates.map((d) => {
      const row = byDate.get(d) || { paymentsSantim: 0, refundsSantim: 0, count: 0 };
      const netSantim = Math.max(0, row.paymentsSantim - row.refundsSantim);
      totalPaymentsSantim += row.paymentsSantim;
      totalRefundsSantim += row.refundsSantim;
      totalTransactions += row.count;
      if (row.count > 0 || netSantim > 0) activeDaysCount += 1;
      return {
        date: d,
        payments: fromSantim(row.paymentsSantim),
        refunds: fromSantim(row.refundsSantim),
        income: fromSantim(netSantim),
        count: row.count,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        mode,
        dateFrom: dateFrom || (orderedDates[0] || ''),
        dateTo: dateTo || (orderedDates[orderedDates.length - 1] || ''),
        dates: explicitDates,
        totalPayments: fromSantim(totalPaymentsSantim),
        totalRefunds: fromSantim(totalRefundsSantim),
        totalIncome: fromSantim(Math.max(0, totalPaymentsSantim - totalRefundsSantim)),
        transactionCount: totalTransactions,
        activeDaysCount,
        series,
      },
    });
  })
);

// Unified Global Studio Search — strictly deduplicated by unique artist database _id.
// Matches artists across name, phone, artistId, email, genre, projects, schedules, and payments,
// merging related info onto ONE clean artist card so the same artist never appears 2-3 times.
router.get(
  '/studio/search',
  requireAuth,
  asyncHandler(async (req, res) => {
    const raw = String(req.query.q || '').trim();
    if (!raw || raw.length < 1) {
      return res.status(200).json({
        success: true,
        data: { artists: [], appointments: [], genres: [], payments: [] },
      });
    }

    const escaped = escapeRegex(raw);
    const norm = escapeRegex(normalizeText(raw));
    const phoneTokens = extractPhoneSearchTokens(raw);

    const artistOr = [
      { normalizedFullName: { $regex: norm, $options: 'i' } },
      { artistId: { $regex: escaped, $options: 'i' } },
      { phoneNumber: { $regex: escaped, $options: 'i' } },
      { secondaryPhoneNumber: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { preferredGenre: { $regex: escaped, $options: 'i' } },
    ];
    for (const token of phoneTokens) {
      artistOr.push({ normalizedPhoneNumber: { $regex: escapeRegex(token) } });
      artistOr.push({ normalizedSecondaryPhoneNumber: { $regex: escapeRegex(token) } });
    }

    const [directArtists, matchingProjects, genres, matchingAppointments, matchingPayments] =
      await Promise.all([
        Artist.find({ deletedAt: null, $or: artistOr })
          .sort({ createdAt: -1 })
          .limit(20)
          .select('artistId fullName phoneNumber preferredGenre status registrationDate originalRegistrationDate createdAt')
          .lean(),
        MusicProject.find({
          deletedAt: null,
          $or: [
            { normalizedProjectName: { $regex: norm, $options: 'i' } },
            { projectName: { $regex: escaped, $options: 'i' } },
            { projectId: { $regex: escaped, $options: 'i' } },
            { genreName: { $regex: escaped, $options: 'i' } },
          ],
        })
          .sort({ createdAt: -1 })
          .limit(20)
          .select('artistObjectId projectId projectName projectType genreName priority status totalProjectPrice remainingBalance paymentStatus')
          .lean(),
        MusicGenre.find({ name: { $regex: escaped, $options: 'i' } })
          .sort({ name: 1 })
          .limit(6)
          .select('name status')
          .lean(),
        Appointment.find({
          $or: [
            { appointmentId: { $regex: escaped, $options: 'i' } },
            { artistNameSnapshot: { $regex: escaped, $options: 'i' } },
            { artistPhoneSnapshot: { $regex: escaped, $options: 'i' } },
            { projectNameSnapshot: { $regex: escaped, $options: 'i' } },
            { genreName: { $regex: escaped, $options: 'i' } },
            { appointmentDate: { $regex: escaped, $options: 'i' } },
          ],
        })
          .sort({ appointmentDate: -1, startDateTime: -1 })
          .limit(20)
          .select('artistObjectId appointmentId artistId artistNameSnapshot projectNameSnapshot genreName appointmentDate startTime endTime appointmentStatus priority')
          .lean(),
        Payment.find({
          status: { $ne: 'Voided' },
          $or: [
            { paymentId: { $regex: escaped, $options: 'i' } },
            { receiptNumber: { $regex: escaped, $options: 'i' } },
            { artistNameSnapshot: { $regex: escaped, $options: 'i' } },
            { projectNameSnapshot: { $regex: escaped, $options: 'i' } },
            { referenceNumber: { $regex: escaped, $options: 'i' } },
          ],
        })
          .sort({ paymentDate: -1, createdAt: -1 })
          .limit(20)
          .select('artistObjectId paymentId receiptNumber artistId artistNameSnapshot projectNameSnapshot amount paymentDate paymentMethod status')
          .lean(),
      ]);

    // Deduplicate all matching artists strictly by MongoDB _id string
    const artistMap = new Map();
    for (const a of directArtists) {
      artistMap.set(String(a._id), a);
    }

    const extraArtistIds = new Set();
    for (const p of matchingProjects) {
      const k = p.artistObjectId ? String(p.artistObjectId) : null;
      if (k && !artistMap.has(k)) extraArtistIds.add(k);
    }
    for (const apt of matchingAppointments) {
      const k = apt.artistObjectId ? String(apt.artistObjectId) : null;
      if (k && !artistMap.has(k)) extraArtistIds.add(k);
    }
    for (const pay of matchingPayments) {
      const k = pay.artistObjectId ? String(pay.artistObjectId) : null;
      if (k && !artistMap.has(k)) extraArtistIds.add(k);
    }

    if (extraArtistIds.size > 0) {
      const resolvedExtras = await Artist.find({
        _id: { $in: Array.from(extraArtistIds) },
        deletedAt: null,
      })
        .select('artistId fullName phoneNumber preferredGenre status registrationDate originalRegistrationDate createdAt')
        .lean();
      for (const a of resolvedExtras) {
        artistMap.set(String(a._id), a);
      }
    }

    // Keep at most 15 unique matching artists ordered deterministically
    const uniqueArtists = Array.from(artistMap.values()).slice(0, 15);
    const uniqueIds = uniqueArtists.map((a) => a._id);
    const representedIdStrings = new Set(uniqueIds.map((id) => String(id)));

    const todaySearchDate = getAddisAbabaDateStr();
    const [artistApts, artistProjects] = uniqueIds.length
      ? await Promise.all([
          Appointment.find({
            artistObjectId: { $in: uniqueIds },
            appointmentStatus: { $nin: ['Cancelled'] },
          })
            .sort({ startDateTime: 1 })
            .select('artistObjectId appointmentId appointmentDate startTime endTime appointmentStatus priority')
            .lean(),
          MusicProject.find({
            artistObjectId: { $in: uniqueIds },
            deletedAt: null,
          })
            .sort({ createdAt: -1 })
            .select('artistObjectId projectId projectName projectType genreName priority status totalProjectPrice remainingBalance paymentStatus')
            .lean(),
        ])
      : [[], []];

    const artistAptMap = new Map();
    for (const apt of artistApts) {
      const k = String(apt.artistObjectId);
      const existing = artistAptMap.get(k);
      const isUpcoming =
        apt.appointmentDate >= todaySearchDate &&
        !['Recording Completed', 'No Show'].includes(apt.appointmentStatus);
      if (!existing || (isUpcoming && !existing._isUpcoming)) {
        artistAptMap.set(k, { ...apt, _isUpcoming: isUpcoming });
      }
    }

    const artistProjectMap = new Map();
    for (const p of artistProjects) {
      const k = String(p.artistObjectId);
      if (!artistProjectMap.has(k)) {
        artistProjectMap.set(k, p);
      }
    }

    // Only return standalone appointments/payments whose artist is NOT already in uniqueArtists
    // (guarantees zero duplicate artist cards!)
    const standaloneAppointments = matchingAppointments
      .filter((a) => !representedIdStrings.has(String(a.artistObjectId || '')))
      .slice(0, 5);
    const standalonePayments = matchingPayments
      .filter((p) => !representedIdStrings.has(String(p.artistObjectId || '')))
      .slice(0, 5);

    return res.status(200).json({
      success: true,
      data: {
        artists: uniqueArtists.map((a) => {
          const k = String(a._id);
          const apt = artistAptMap.get(k);
          const proj = artistProjectMap.get(k);
          return {
            id: k,
            artistId: a.artistId,
            fullName: a.fullName,
            phoneNumber: a.phoneNumber,
            preferredGenre: a.preferredGenre,
            status: a.status,
            registrationDate: (a.registrationDate || a.createdAt)?.toISOString?.() || null,
            scheduleStatus: apt ? apt.appointmentStatus : 'Schedule Pending',
            primaryProject: proj
              ? {
                  projectId: proj.projectId,
                  projectName: proj.projectName,
                  projectType: proj.projectType,
                  priority: proj.priority || 'Normal',
                  status: proj.status,
                  remainingBalance: proj.remainingBalance ?? 0,
                  paymentStatus: proj.paymentStatus || 'Unpaid',
                }
              : null,
            upcomingAppointment: apt
              ? {
                  appointmentId: apt.appointmentId,
                  appointmentDate: apt.appointmentDate,
                  startTime: apt.startTime,
                  endTime: apt.endTime,
                  appointmentStatus: apt.appointmentStatus,
                  priority: apt.priority || 'Normal',
                }
              : null,
          };
        }),
        genres: genres.map((g) => ({
          id: g._id.toString(),
          name: g.name,
          status: g.status,
        })),
        appointments: standaloneAppointments.map((a) => ({
          id: a._id.toString(),
          appointmentId: a.appointmentId,
          artistId: a.artistId,
          artistName: a.artistNameSnapshot,
          projectName: a.projectNameSnapshot,
          genreName: a.genreName,
          appointmentDate: a.appointmentDate,
          startTime: a.startTime,
          endTime: a.endTime,
          status: a.appointmentStatus,
          priority: a.priority,
        })),
        payments: standalonePayments.map((p) => ({
          id: p._id.toString(),
          paymentId: p.paymentId,
          receiptNumber: p.receiptNumber,
          artistId: p.artistId,
          artistName: p.artistNameSnapshot,
          projectName: p.projectNameSnapshot,
          amount: p.amount,
          paymentDate: p.paymentDate,
          paymentMethod: p.paymentMethod,
          status: p.status,
        })),
      },
    });
  })
);

export default router;
