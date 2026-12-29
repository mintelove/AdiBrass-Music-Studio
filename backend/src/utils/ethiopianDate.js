/**
 * Pure Ethiopian / Gregorian date & time formatting for backend push notifications.
 * Uses the exact same JDN epoch formula as frontend/src/utils/ethiopianCalendar.ts
 * and strictly uses Africa/Addis_Ababa (UTC+03:00, no DST).
 */
const ETHIOPIAN_EPOCH = 1723856;

const ETHIOPIAN_MONTHS = {
  en: [
    'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
    'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehasse', 'Pagume',
  ],
  am: [
    'መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት',
    'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ',
  ],
};

const GREGORIAN_MONTHS = {
  en: [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ],
  am: [
    'ጃንዋሪ', 'ፌብሩወሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን',
    'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር',
  ],
};

function gregorianToJDN(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export function gregorianToEthiopian(gYear, gMonth, gDay) {
  const jdn = gregorianToJDN(gYear, gMonth, gDay);
  const r = (jdn - ETHIOPIAN_EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ETHIOPIAN_EPOCH) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

export function formatStudioDateForPush(dateStr, calendar = 'ethiopian', language = 'en') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return String(dateStr || '');
  const [y, m, d] = dateStr.split('-').map(Number);
  const lang = language === 'am' ? 'am' : 'en';

  if (calendar === 'ethiopian') {
    const eth = gregorianToEthiopian(y, m, d);
    const monthName = ETHIOPIAN_MONTHS[lang][eth.month - 1] || String(eth.month);
    return lang === 'am'
      ? `${monthName} ${eth.day}፣ ${eth.year} ዓ.ም`
      : `${monthName} ${eth.day}, ${eth.year} EC`;
  }

  const monthName = GREGORIAN_MONTHS[lang][m - 1] || String(m);
  return `${monthName} ${d}, ${y}`;
}

export function formatStudioTimeForPush(timeStr, timeFormat = '12h') {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(timeStr || ''))) return String(timeStr || '');
  if (timeFormat === '24h') return timeStr;
  const [hh, mm] = timeStr.split(':').map(Number);
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

/**
 * Privacy-safe, calendar-aware notification copy for recording appointments.
 * Never includes artist phone numbers, financial totals, or balances.
 */
export function buildRecordingNotificationCopy({
  headingEn,
  headingAm,
  artistName,
  appointmentDate,
  startTime,
  endTime,
  appointmentType,
  priority = 'Normal',
  calendar = 'ethiopian',
  language = 'en',
  timeFormat = '12h',
  extraLine = '',
}) {
  const isUrgent = priority === 'Urgent';
  const lang = language === 'am' ? 'am' : 'en';
  const formattedDate = appointmentDate
    ? formatStudioDateForPush(appointmentDate, calendar, lang)
    : '';
  const timeRange = startTime
    ? endTime
      ? `${formatStudioTimeForPush(startTime, timeFormat)} – ${formatStudioTimeForPush(endTime, timeFormat)}`
      : formatStudioTimeForPush(startTime, timeFormat)
    : '';

  const signal = isUrgent ? '🔴' : '🟢';
  const title =
    lang === 'am'
      ? `${signal} ${isUrgent ? 'አስቸኳይ — ' : ''}${headingAm}`
      : `${signal} ${isUrgent ? 'URGENT — ' : ''}${headingEn}`;

  const lines = [];
  if (artistName) {
    lines.push(lang === 'am' ? `አርቲስት: ${artistName}` : `Artist: ${artistName}`);
  }
  if (formattedDate || timeRange) {
    const sched = [formattedDate, timeRange].filter(Boolean).join(' • ');
    lines.push(lang === 'am' ? `ቀጠሮ: ${sched}` : `Schedule: ${sched}`);
  }
  if (appointmentType) {
    lines.push(lang === 'am' ? `ዓይነት: ${appointmentType}` : `Type: ${appointmentType}`);
  }
  lines.push(
    lang === 'am'
      ? `ሁኔታ: ${isUrgent ? 'አስቸኳይ' : 'መደበኛ'}`
      : `Status: ${isUrgent ? 'Urgent' : 'Normal'}`
  );
  if (extraLine) lines.push(extraLine);

  return { title, message: lines.join('\n') };
}
