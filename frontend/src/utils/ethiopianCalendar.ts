export type CalendarMode = 'ethiopian' | 'gregorian';
export type AppLanguage = 'en' | 'am';
export type WeekStartDay = 'monday' | 'sunday';
export type DateDisplayFormat = 'long' | 'short' | 'numeric';
export type TimeDisplayFormat = '12h' | '24h';

export interface SimpleDate {
  year: number;
  month: number; // 1-12 for Gregorian, 1-13 for Ethiopian
  day: number;
}

// Ethiopian epoch offset (Amete Mihret) in Julian Day Numbers.
// Meskerem 1, 1 EC = Aug 29, 8 AD (Julian) = JDN 1724221.
// Formula: JDN = ETHIOPIAN_EPOCH + 365 * year + floor(year / 4) + 30 * (month - 1) + day - 1
// Check: 1723856 + 365(1) + 0 + 0 + 1 - 1 = 1724221.
const ETHIOPIAN_EPOCH = 1723856;

export const ETHIOPIAN_MONTHS = {
  en: [
    'Meskerem',
    'Tikimt',
    'Hidar',
    'Tahsas',
    'Tir',
    'Yekatit',
    'Megabit',
    'Miazia',
    'Ginbot',
    'Sene',
    'Hamle',
    'Nehasse',
    'Pagume',
  ],
  am: [
    'መስከረም',
    'ጥቅምት',
    'ኅዳር',
    'ታኅሣሥ',
    'ጥር',
    'የካቲት',
    'መጋቢት',
    'ሚያዝያ',
    'ግንቦት',
    'ሰኔ',
    'ሐምሌ',
    'ነሐሴ',
    'ጳጉሜ',
  ],
} as const;

export const GREGORIAN_MONTHS = {
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  am: [
    'ጃንዋሪ',
    'ፌብሩወሪ',
    'ማርች',
    'ኤፕሪል',
    'ሜይ',
    'ጁን',
    'ጁላይ',
    'ኦገስት',
    'ሴፕቴምበር',
    'ኦክቶበር',
    'ኖቬምበር',
    'ዲሴምበር',
  ],
} as const;

// Sunday = 0 ... Saturday = 6
export const WEEKDAYS_SHORT = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  am: ['እሁድ', 'ሰኞ', 'ማክ', 'ረቡዕ', 'ሐሙስ', 'አርብ', 'ቅዳ'],
} as const;

export const WEEKDAYS_LONG = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  am: ['እሁድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'አርብ', 'ቅዳሜ'],
} as const;

export function isGregorianLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * In the Ethiopian calendar (Amete Mihret), Pagume has 6 days when year % 4 === 3.
 * Example: 2015 EC % 4 === 3 (Sep 11, 2023 GC was Pagume 6, 2015 EC).
 */
export function isEthiopianLeapYear(ethYear: number): boolean {
  return ((ethYear % 4) + 4) % 4 === 3;
}

export function getGregorianDaysInMonth(year: number, month: number): number {
  return [31, isGregorianLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
    month - 1
  ];
}

export function getEthiopianDaysInMonth(ethYear: number, ethMonth: number): number {
  if (ethMonth >= 1 && ethMonth <= 12) return 30;
  if (ethMonth === 13) return isEthiopianLeapYear(ethYear) ? 6 : 5;
  return 30;
}

export function gregorianToJDN(year: number, month: number, day: number): number {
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

export function jdnToGregorian(jdn: number): SimpleDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

export function ethiopianToJDN(year: number, month: number, day: number): number {
  return ETHIOPIAN_EPOCH + 365 * year + Math.floor(year / 4) + 30 * (month - 1) + day - 1;
}

export function jdnToEthiopian(jdn: number): SimpleDate {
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

export function gregorianToEthiopian(year: number, month: number, day: number): SimpleDate {
  return jdnToEthiopian(gregorianToJDN(year, month, day));
}

export function ethiopianToGregorian(year: number, month: number, day: number): SimpleDate {
  return jdnToGregorian(ethiopianToJDN(year, month, day));
}

export function parseDateStr(dateStr: string): SimpleDate {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function toDateStr(d: SimpleDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(
    d.day
  ).padStart(2, '0')}`;
}

export function getAddisAbabaTodayStr(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const g = parseDateStr(dateStr);
  const jdn = gregorianToJDN(g.year, g.month, g.day) + days;
  return toDateStr(jdnToGregorian(jdn));
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const g = parseDateStr(dateStr);
  // JDN 0 = Monday; (jdn + 1) % 7 gives Sunday = 0 ... Saturday = 6
  return (gregorianToJDN(g.year, g.month, g.day) + 1) % 7;
}

export function formatDateInCalendar(
  gregorianDateStr: string,
  calendarMode: CalendarMode,
  language: AppLanguage,
  format: DateDisplayFormat = 'long'
): string {
  if (!gregorianDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(gregorianDateStr)) return '—';
  const g = parseDateStr(gregorianDateStr);

  if (calendarMode === 'ethiopian') {
    const e = gregorianToEthiopian(g.year, g.month, g.day);
    const monthName = ETHIOPIAN_MONTHS[language][e.month - 1];
    if (format === 'numeric') {
      return `${String(e.day).padStart(2, '0')}/${String(e.month).padStart(2, '0')}/${e.year}`;
    }
    if (format === 'short') {
      return `${monthName.slice(0, language === 'am' ? 4 : 3)} ${e.day}, ${e.year}`;
    }
    return `${monthName} ${e.day}, ${e.year}`;
  }

  const monthName = GREGORIAN_MONTHS[language][g.month - 1];
  if (format === 'numeric') {
    return `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
  }
  if (format === 'short') {
    return `${monthName.slice(0, language === 'am' ? 4 : 3)} ${g.day}, ${g.year}`;
  }
  return `${monthName} ${g.day}, ${g.year}`;
}

export function formatTimeDisplay(timeStr: string, format: TimeDisplayFormat = '12h'): string {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return timeStr || '—';
  if (format === '24h') return timeStr;
  const [hStr, mStr] = timeStr.split(':');
  const h = Number.parseInt(hStr, 10);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

export interface MonthCell {
  gregorianDateStr: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  weekday: number;
}

export function buildCalendarMonthGrid(
  calendarMode: CalendarMode,
  year: number,
  month: number,
  weekStartDay: WeekStartDay = 'monday'
): {
  title: string;
  cells: MonthCell[];
} {
  const todayStr = getAddisAbabaTodayStr();
  const startOffset = weekStartDay === 'monday' ? 1 : 0;

  let firstGregStr: string;
  let daysInMonth: number;

  if (calendarMode === 'ethiopian') {
    firstGregStr = toDateStr(ethiopianToGregorian(year, month, 1));
    daysInMonth = getEthiopianDaysInMonth(year, month);
  } else {
    firstGregStr = toDateStr({ year, month, day: 1 });
    daysInMonth = getGregorianDaysInMonth(year, month);
  }

  const firstWeekday = getDayOfWeekFromDateStr(firstGregStr);
  const leadingBlanks = (firstWeekday - startOffset + 7) % 7;
  const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;

  const cells: MonthCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const offsetDays = i - leadingBlanks;
    const gregStr = addDaysToDateStr(firstGregStr, offsetDays);
    const inCurrentMonth = offsetDays >= 0 && offsetDays < daysInMonth;
    const g = parseDateStr(gregStr);
    const dayNumber =
      calendarMode === 'ethiopian'
        ? gregorianToEthiopian(g.year, g.month, g.day).day
        : g.day;

    cells.push({
      gregorianDateStr: gregStr,
      dayNumber,
      inCurrentMonth,
      isToday: gregStr === todayStr,
      weekday: getDayOfWeekFromDateStr(gregStr),
    });
  }

  return {
    title: `${year}-${month}`,
    cells,
  };
}

export function getOrderedWeekdays(
  language: AppLanguage,
  weekStartDay: WeekStartDay,
  style: 'short' | 'long' = 'short'
): string[] {
  const base = style === 'short' ? WEEKDAYS_SHORT[language] : WEEKDAYS_LONG[language];
  if (weekStartDay === 'monday') {
    return [...base.slice(1), base[0]];
  }
  return [...base];
}

export function getWeekDateStrs(
  anchorGregStr: string,
  weekStartDay: WeekStartDay = 'monday'
): string[] {
  const dow = getDayOfWeekFromDateStr(anchorGregStr);
  const diffToStart = weekStartDay === 'monday' ? (dow + 6) % 7 : dow;
  const startStr = addDaysToDateStr(anchorGregStr, -diffToStart);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(startStr, i));
}

export function stepCalendarMonth(
  calendarMode: CalendarMode,
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const maxMonths = calendarMode === 'ethiopian' ? 13 : 12;
  let nextMonth = month + delta;
  let nextYear = year;
  while (nextMonth > maxMonths) {
    nextMonth -= maxMonths;
    nextYear += 1;
  }
  while (nextMonth < 1) {
    nextMonth += maxMonths;
    nextYear -= 1;
  }
  return { year: nextYear, month: nextMonth };
}
