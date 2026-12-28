/**
 * jalali.js — Shamsi (Jalali / Solar Hijri) calendar core.
 *
 * Pure functions only: no DOM, no storage, no globals. Everything here is
 * unit-testable and imported by both app.js and logic-core.js.
 *
 * Conversion uses the Borkowski leap-year-break algorithm (the same one behind
 * jalaali-js), accurate for Jalali years 1178–1632 — comfortably beyond any
 * academic term this app will ever hold.
 *
 * Vocabulary used throughout the codebase:
 *   dateKey  — "YYYY-MM-DD" Gregorian, the app's canonical storage format
 *   jDate    — { jy, jm, jd } Jalali year / month / day
 *   weekType — "odd" | "even" (هفته فرد / هفته زوج)
 */

const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;

/** Jalali years at which the 33-year leap cycle pattern shifts. */
const LEAP_BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/**
 * Persian week, Saturday-first — matching how Iranian universities schedule.
 * Index 0..6 maps to JS getDay() via JS_DAY_TO_PERSIAN below.
 */
export const PERSIAN_DAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

export const PERSIAN_DAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/** JS Date#getDay() (0=Sunday) -> Persian week index (0=Saturday). */
export function jsDayToPersianIndex(jsDay) {
  return mod(Number(jsDay) + 1, 7);
}

/** Persian week index (0=Saturday) -> JS Date#getDay() value. */
export function persianIndexToJsDay(persianIndex) {
  return mod(Number(persianIndex) + 6, 7);
}

/**
 * Leap/offset calendar data for a Jalali year.
 * @returns {{ leap: number, gy: number, march: number }}
 *   leap  — 0 when the year is a leap year, else distance to the previous one
 *   gy    — the Gregorian year the Jalali year begins in
 *   march — the March day-of-month on which 1 Farvardin falls
 */
function jalCal(jy) {
  const bl = LEAP_BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = LEAP_BREAKS[0];
  let jm = 0;
  let jump = 0;

  if (jy < jp || jy >= LEAP_BREAKS[bl - 1]) {
    throw new RangeError(`Jalali year out of supported range: ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = LEAP_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

/** True when the given Jalali year has 366 days. */
export function isJalaliLeapYear(jy) {
  return jalCal(jy).leap === 0;
}

/** Days in a Jalali month (1-based month). */
export function jalaliMonthLength(jy, jm) {
  const m = Number(jm);
  if (m < 1 || m > 12) throw new RangeError(`Invalid Jalali month: ${jm}`);
  if (m <= 6) return 31;
  if (m <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

/** Gregorian calendar date -> Julian Day Number. */
function g2d(gy, gm, gd) {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

/** Julian Day Number -> Gregorian { gy, gm, gd }. */
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

/** Jalali date -> Julian Day Number. */
function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return (
    g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1
  );
}

/** Julian Day Number -> Jalali { jy, jm, jd }. */
function d2j(jdn) {
  let gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);

  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    // Date falls before 1 Farvardin, so it belongs to the previous Jalali
    // year. The leap flag must be read from `r` (the ORIGINAL year's
    // calendar data) — reading it after decrementing jy shifts every
    // pre-Nowruz date by one day.
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

/** Gregorian -> Jalali. Month args are 1-based. */
export function toJalali(gy, gm, gd) {
  return d2j(g2d(gy, gm, gd));
}

/** Jalali -> Gregorian. Month args are 1-based. */
export function toGregorian(jy, jm, jd) {
  return d2g(j2d(jy, jm, jd));
}

/** True when { jy, jm, jd } is a real date on the Jalali calendar. */
export function isValidJalaliDate(jy, jm, jd) {
  const y = Number(jy);
  const m = Number(jm);
  const d = Number(jd);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return false;
  }
  if (y < -61 || y >= 3178) return false;
  if (m < 1 || m > 12) return false;
  if (d < 1) return false;
  return d <= jalaliMonthLength(y, m);
}

/* ------------------------------------------------------------------ *
 * dateKey bridges — "YYYY-MM-DD" Gregorian is the app's storage unit *
 * ------------------------------------------------------------------ */

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parse a Gregorian dateKey into parts, or null when malformed. */
export function parseDateKey(dateKey) {
  const m = DATE_KEY_RE.exec(String(dateKey || "").trim());
  if (!m) return null;
  const gy = Number(m[1]);
  const gm = Number(m[2]);
  const gd = Number(m[3]);
  if (gm < 1 || gm > 12 || gd < 1 || gd > 31) return null;
  // Reject calendar-impossible days such as 2026-02-31.
  const probe = new Date(gy, gm - 1, gd);
  if (
    probe.getFullYear() !== gy ||
    probe.getMonth() !== gm - 1 ||
    probe.getDate() !== gd
  ) {
    return null;
  }
  return { gy, gm, gd };
}

const pad2 = (n) => String(n).padStart(2, "0");

/** Build a Gregorian dateKey from parts. */
export function buildDateKey(gy, gm, gd) {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

/** Gregorian dateKey -> Jalali { jy, jm, jd }, or null when malformed. */
export function dateKeyToJalali(dateKey) {
  const g = parseDateKey(dateKey);
  if (!g) return null;
  return toJalali(g.gy, g.gm, g.gd);
}

/** Jalali parts -> Gregorian dateKey, or null when the date is not real. */
export function jalaliToDateKey(jy, jm, jd) {
  if (!isValidJalaliDate(jy, jm, jd)) return null;
  const g = toGregorian(Number(jy), Number(jm), Number(jd));
  return buildDateKey(g.gy, g.gm, g.gd);
}

/* ---------------------------- *
 * Persian digits & formatting  *
 * ---------------------------- */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Render Latin digits in a string as Persian digits. */
export function toPersianDigits(value) {
  return String(value ?? "").replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Normalise Persian and Arabic-Indic digits in a string to Latin. */
export function toLatinDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/**
 * Format a Gregorian dateKey as a Shamsi string.
 *
 * Styles:
 *   "long"    -> ۱۵ مهر ۱۴۰۵
 *   "full"    -> چهارشنبه، ۱۵ مهر ۱۴۰۵
 *   "short"   -> ۱۴۰۵/۰۷/۱۵
 *   "numeric" -> 1405/07/15   (Latin digits, for inputs and sorting)
 *   "monthDay"-> ۱۵ مهر
 */
export function formatJalali(dateKey, style = "long") {
  const j = dateKeyToJalali(dateKey);
  if (!j) return "";

  if (style === "numeric") {
    return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
  }
  if (style === "short") {
    return toPersianDigits(`${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`);
  }
  if (style === "monthDay") {
    return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
  }
  if (style === "full") {
    const g = parseDateKey(dateKey);
    const weekday = PERSIAN_DAYS[jsDayToPersianIndex(
      new Date(g.gy, g.gm - 1, g.gd).getDay(),
    )];
    return `${weekday}، ${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
  }
  return `${toPersianDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]} ${toPersianDigits(j.jy)}`;
}

/**
 * Parse user-entered Shamsi text into a Gregorian dateKey.
 *
 * Accepts Persian or Latin digits, `/` `-` or `.` separators, and the
 * month-name form. Returns null when it cannot be resolved to a real date.
 *   "۱۴۰۵/۰۷/۱۵" · "1405-7-15" · "۱۵ مهر ۱۴۰۵"
 */
export function parseJalaliInput(input) {
  const raw = toLatinDigits(String(input ?? "").trim());
  if (!raw) return null;

  const numeric = raw.match(/^(\d{3,4})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{1,2})$/);
  if (numeric) {
    return jalaliToDateKey(
      Number(numeric[1]),
      Number(numeric[2]),
      Number(numeric[3]),
    );
  }

  // "15 مهر 1405" — day, month name, optional year.
  const named = raw.match(/^(\d{1,2})\s+(\S+)\s*(\d{3,4})?$/);
  if (named) {
    const monthIndex = JALALI_MONTHS.indexOf(named[2]);
    if (monthIndex === -1) return null;
    const jy = named[3]
      ? Number(named[3])
      : dateKeyToJalali(todayDateKey())?.jy;
    if (!jy) return null;
    return jalaliToDateKey(jy, monthIndex + 1, Number(named[1]));
  }

  return null;
}

/* ------------------------ *
 * Week / term arithmetic   *
 * ------------------------ */

const DAY_MS = 86400000;
export const WEEK_MS = 604800000;

/** Local-midnight Gregorian dateKey for a Date (defaults to now). */
export function todayDateKey(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(d.getTime())) return "";
  return buildDateKey(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/**
 * Local-midnight timestamp of the Saturday that opens the academic week
 * containing `input`. Saturday is day 0 of the Iranian week.
 */
export function academicWeekStartMs(input = new Date()) {
  const d = input instanceof Date ? new Date(input) : new Date(input);
  if (Number.isNaN(d.getTime())) return NaN;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - jsDayToPersianIndex(d.getDay()));
  return d.getTime();
}

/** Whole academic weeks from `anchorMs` to the week containing `input`. */
export function weeksSinceAnchor(anchorMs, input = new Date()) {
  const anchor = Number(anchorMs);
  const refMs = academicWeekStartMs(input);
  if (!Number.isFinite(anchor) || Number.isNaN(refMs)) return NaN;
  return Math.round((refMs - academicWeekStartMs(anchor)) / WEEK_MS);
}

/**
 * Resolve which week type a date falls in, given the anchor week.
 *
 * `anchorType` is the week type of the anchor week itself; every subsequent
 * week alternates. Works correctly for dates before the anchor too.
 */
export function weekTypeForDate(date, anchorMs, anchorType = "odd") {
  const base = anchorType === "even" ? "even" : "odd";
  const diff = weeksSinceAnchor(anchorMs, date);
  if (!Number.isFinite(diff)) return base;
  const flipped = Math.abs(diff % 2) === 1;
  if (!flipped) return base;
  return base === "odd" ? "even" : "odd";
}

/**
 * 1-based academic week number within the term, or null when the reference
 * date precedes the term start. Week 1 is the week containing the start date.
 */
export function termWeekNumber(termStartDateKey, input = new Date()) {
  const g = parseDateKey(termStartDateKey);
  if (!g) return null;
  const anchorMs = academicWeekStartMs(new Date(g.gy, g.gm - 1, g.gd));
  const diff = weeksSinceAnchor(anchorMs, input);
  if (!Number.isFinite(diff) || diff < 0) return null;
  return diff + 1;
}

/** Shift a Gregorian dateKey by whole days. */
export function addDaysToDateKey(dateKey, days) {
  const g = parseDateKey(dateKey);
  if (!g) return "";
  const d = new Date(g.gy, g.gm - 1, g.gd);
  d.setTime(d.getTime() + Number(days) * DAY_MS);
  return todayDateKey(d);
}
