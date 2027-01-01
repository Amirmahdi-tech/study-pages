/**
 * holidays.js — Iranian official holidays, for session numbering.
 *
 * WHY THIS IS NOT PURELY COMPUTED
 * -------------------------------
 * Iranian holidays come in two kinds:
 *
 *   1. Solar — fixed Jalali dates (Nowruz, 22 Bahman, 29 Esfand ...).
 *      These recur on the same Jalali date every year, so they are computed
 *      exactly and are correct for any year, forever.
 *
 *   2. Lunar — Hijri dates (Ashura, Eid al-Fitr, Arbaeen ...).
 *      Iran fixes these by LOCAL MOON SIGHTING, announced by authorities.
 *      They are not algorithmically derivable. Measured against the actual
 *      announced 1404 dates:
 *        islamic-umalqura (Saudi)  1 of 4 correct
 *        islamic-civil             3 of 4 correct
 *        islamic-tbla              1 of 4 correct
 *      So a computed value is a guess that is wrong roughly a third of the time.
 *
 * The honest design that follows from that:
 *   - solar holidays  -> computed, marked exact
 *   - lunar holidays  -> curated table for years whose dates are published;
 *                        outside that, computed via islamic-civil and marked
 *                        APPROXIMATE so the UI can say so
 *   - the user can always add or remove a date, because universities also close
 *     for their own reasons (exams, pollution, local announcements) that no
 *     table can predict
 *
 * Nothing here silently pretends to more precision than it has.
 */

import {
  dateKeyToJalali,
  jalaliToDateKey,
  parseDateKey,
  buildDateKey,
  jalaliMonthLength,
  jsDayToPersianIndex,
} from "./jalali.js";

/* ------------------------------------------------------------------ *
 * 1. Solar holidays — same Jalali date every year, computed exactly.  *
 * ------------------------------------------------------------------ */

export const SOLAR_HOLIDAYS = Object.freeze([
  { jm: 1, jd: 1, name: "نوروز" },
  { jm: 1, jd: 2, name: "نوروز" },
  { jm: 1, jd: 3, name: "نوروز" },
  { jm: 1, jd: 4, name: "نوروز" },
  { jm: 1, jd: 12, name: "روز جمهوری اسلامی" },
  { jm: 1, jd: 13, name: "سیزده بدر" },
  { jm: 3, jd: 14, name: "رحلت امام خمینی" },
  { jm: 3, jd: 15, name: "قیام ۱۵ خرداد" },
  { jm: 11, jd: 22, name: "پیروزی انقلاب اسلامی" },
  { jm: 12, jd: 29, name: "ملی شدن صنعت نفت" },
]);

/* ------------------------------------------------------------------ *
 * 2. Lunar holidays — curated from published official calendars.      *
 *                                                                     *
 * Each entry is [jalaliMonth, jalaliDay, name] for that Jalali year.  *
 * Add a year here as its calendar is announced.                       *
 * ------------------------------------------------------------------ */

export const CURATED_LUNAR = Object.freeze({
  1405: Object.freeze([
    [1, 1, "عید فطر"],
    [1, 2, "تعطیل عید فطر"],
    [1, 25, "شهادت امام صادق (ع)"],
    [3, 6, "عید قربان"],
    [3, 14, "عید غدیر خم"],
    [4, 3, "تاسوعا"],
    [4, 4, "عاشورا"],
    [5, 13, "اربعین حسینی"],
    [5, 21, "رحلت پیامبر (ص) و شهادت امام حسن (ع)"],
    [5, 22, "شهادت امام رضا (ع)"],
    [5, 30, "شهادت امام حسن عسکری (ع)"],
    [6, 8, "میلاد پیامبر (ص) و امام صادق (ع)"],
    [8, 22, "شهادت حضرت فاطمه (س)"],
    [10, 2, "ولادت امام علی (ع)"],
    [10, 16, "مبعث رسول اکرم (ص)"],
    [11, 4, "نیمه شعبان"],
    [12, 9, "شهادت حضرت علی (ع)"],
    [12, 19, "عید فطر"],
    [12, 20, "تعطیل عید فطر"],
  ]),
});

/**
 * Lunar (Hijri) holidays by Hijri month/day, used only for the approximate
 * fallback in years with no curated table.
 */
const HIJRI_HOLIDAYS = Object.freeze([
  { hm: 1, hd: 9, name: "تاسوعا" },
  { hm: 1, hd: 10, name: "عاشورا" },
  { hm: 2, hd: 20, name: "اربعین حسینی" },
  { hm: 2, hd: 28, name: "رحلت پیامبر (ص) و شهادت امام حسن (ع)" },
  { hm: 2, hd: 30, name: "شهادت امام رضا (ع)" },
  { hm: 3, hd: 8, name: "شهادت امام حسن عسکری (ع)" },
  { hm: 3, hd: 17, name: "میلاد پیامبر (ص) و امام صادق (ع)" },
  { hm: 6, hd: 3, name: "شهادت حضرت فاطمه (س)" },
  { hm: 7, hd: 13, name: "ولادت امام علی (ع)" },
  { hm: 7, hd: 27, name: "مبعث رسول اکرم (ص)" },
  { hm: 8, hd: 15, name: "نیمه شعبان" },
  { hm: 9, hd: 21, name: "شهادت حضرت علی (ع)" },
  { hm: 10, hd: 1, name: "عید فطر" },
  { hm: 10, hd: 2, name: "تعطیل عید فطر" },
  { hm: 12, hd: 10, name: "عید قربان" },
  { hm: 12, hd: 18, name: "عید غدیر خم" },
  { hm: 6, hd: 25, name: "شهادت امام صادق (ع)" },
]);

/**
 * islamic-civil matched the actual announced Iranian dates most often in
 * testing (3 of 4), so it is the least-wrong basis for the fallback.
 */
let hijriFormatter = null;
function getHijriFormatter() {
  if (hijriFormatter) return hijriFormatter;
  try {
    hijriFormatter = new Intl.DateTimeFormat("en-u-ca-islamic-civil-nu-latn", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    hijriFormatter = null;
  }
  return hijriFormatter;
}

/** Hijri { hy, hm, hd } for a Gregorian dateKey, or null when unavailable. */
export function dateKeyToHijri(dateKey) {
  const g = parseDateKey(dateKey);
  const fmt = getHijriFormatter();
  if (!g || !fmt) return null;
  const parts = {};
  for (const p of fmt.formatToParts(new Date(Date.UTC(g.gy, g.gm - 1, g.gd)))) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  if (!Number.isFinite(parts.month) || !Number.isFinite(parts.day)) return null;
  return { hy: parts.year, hm: parts.month, hd: parts.day };
}

/* ------------------------------------------------------------------ *
 * 3. Building a year's holiday map                                    *
 * ------------------------------------------------------------------ */

/** True when the curated table covers this Jalali year. */
export function hasCuratedLunar(jy) {
  return Object.prototype.hasOwnProperty.call(CURATED_LUNAR, Number(jy));
}

/**
 * Every official holiday in a Jalali year.
 *
 * @param {number} jy Jalali year
 * @returns {Map<string, { name: string, kind: "solar"|"lunar", approximate: boolean }>}
 *          keyed by Gregorian dateKey
 */
export function getHolidaysForJalaliYear(jy) {
  const year = Number(jy);
  const map = new Map();
  if (!Number.isInteger(year)) return map;

  const add = (dateKey, name, kind, approximate) => {
    if (!dateKey) return;
    const existing = map.get(dateKey);
    if (existing) {
      // Two occasions can land on the same day (e.g. Nowruz and Eid al-Fitr in
      // 1405). Keep both names rather than letting one shadow the other.
      if (!existing.name.includes(name)) existing.name += ` و ${name}`;
      existing.approximate = existing.approximate && approximate;
      return;
    }
    map.set(dateKey, { name, kind, approximate });
  };

  for (const h of SOLAR_HOLIDAYS) {
    add(jalaliToDateKey(year, h.jm, h.jd), h.name, "solar", false);
  }

  if (hasCuratedLunar(year)) {
    for (const [jm, jd, name] of CURATED_LUNAR[year]) {
      add(jalaliToDateKey(year, jm, jd), name, "lunar", false);
    }
    return map;
  }

  // No curated table: walk the year and match Hijri month/day. Flagged
  // approximate because Iran's sighting-based dates can differ by a day.
  const wanted = new Map(HIJRI_HOLIDAYS.map((h) => [`${h.hm}/${h.hd}`, h.name]));
  for (let jm = 1; jm <= 12; jm++) {
    const len = jalaliMonthLength(year, jm);
    for (let jd = 1; jd <= len; jd++) {
      const key = jalaliToDateKey(year, jm, jd);
      if (!key) continue;
      const h = dateKeyToHijri(key);
      if (!h) continue;
      const name = wanted.get(`${h.hm}/${h.hd}`);
      if (name) add(key, name, "lunar", true);
    }
  }
  return map;
}

/* ------------------------------------------------------------------ *
 * 4. Lookups, with user overrides                                     *
 * ------------------------------------------------------------------ */

/**
 * @typedef {object} HolidayOptions
 * @property {string[]} [extra]   dateKeys the user marked as holidays
 * @property {string[]} [removed] dateKeys the user marked as NOT holidays
 * @property {boolean}  [includeFridays] treat Friday as a holiday (default true)
 */

const yearCache = new Map();
function cachedYear(jy) {
  if (!yearCache.has(jy)) yearCache.set(jy, getHolidaysForJalaliYear(jy));
  return yearCache.get(jy);
}

/** Clear the memoised year maps (used by tests). */
export function clearHolidayCache() {
  yearCache.clear();
}

/**
 * Is this Gregorian dateKey a non-teaching day?
 *
 * @param {string} dateKey
 * @param {HolidayOptions} [options]
 * @returns {{ holiday: boolean, name: string, kind: string, approximate: boolean }}
 */
export function getHolidayInfo(dateKey, options = {}) {
  const none = { holiday: false, name: "", kind: "", approximate: false };
  const g = parseDateKey(dateKey);
  if (!g) return none;

  const removed = new Set(options.removed || []);
  if (removed.has(dateKey)) return none;

  const extra = new Set(options.extra || []);
  if (extra.has(dateKey)) {
    return { holiday: true, name: "تعطیل (دستی)", kind: "user", approximate: false };
  }

  // Friday is the Iranian weekend.
  if (options.includeFridays !== false) {
    const jsDay = new Date(g.gy, g.gm - 1, g.gd).getDay();
    if (jsDayToPersianIndex(jsDay) === 6) {
      return { holiday: true, name: "جمعه", kind: "weekend", approximate: false };
    }
  }

  const j = dateKeyToJalali(dateKey);
  if (!j) return none;
  const hit = cachedYear(j.jy).get(dateKey);
  if (!hit) return none;
  return { holiday: true, ...hit };
}

/** Convenience boolean. */
export function isHoliday(dateKey, options = {}) {
  return getHolidayInfo(dateKey, options).holiday;
}

/**
 * All holidays falling on a given weekday between two dates, inclusive.
 * This is what session numbering needs: how many of THIS class's meetings
 * were cancelled by a holiday.
 *
 * @param {string} startKey inclusive
 * @param {string} endKey   inclusive
 * @param {number|null} persianWeekday 0=Saturday .. 6=Friday, null = every day
 * @param {HolidayOptions} [options]
 * @returns {{ name: string, dateKey: string, approximate: boolean }[]}
 */
export function listHolidaysInRange(startKey, endKey, persianWeekday = null, options = {}) {
  const s = parseDateKey(startKey);
  const e = parseDateKey(endKey);
  if (!s || !e) return [];

  const start = new Date(s.gy, s.gm - 1, s.gd);
  const end = new Date(e.gy, e.gm - 1, e.gd);
  if (start > end) return [];

  const out = [];
  const cursor = new Date(start);
  // Guard against a pathological range locking the loop up.
  let guard = 0;
  while (cursor <= end && guard++ < 4000) {
    const key = buildDateKey(
      cursor.getFullYear(),
      cursor.getMonth() + 1,
      cursor.getDate(),
    );
    const matchesWeekday =
      persianWeekday === null ||
      jsDayToPersianIndex(cursor.getDay()) === Number(persianWeekday);

    if (matchesWeekday) {
      const info = getHolidayInfo(key, options);
      if (info.holiday) {
        out.push({ dateKey: key, name: info.name, approximate: info.approximate });
      }
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

/** Persian-facing label for a holiday, with an approximation marker. */
export function formatHolidayLabel(info) {
  if (!info || !info.holiday) return "";
  return info.approximate ? `${info.name} (تقریبی)` : info.name;
}
