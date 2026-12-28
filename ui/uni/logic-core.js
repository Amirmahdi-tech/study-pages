import {
  academicWeekStartMs,
  parseDateKey,
  weekTypeForDate,
  addDaysToDateKey,
  jsDayToPersianIndex,
} from "./jalali.js";
import { getHolidayInfo } from "./holidays.js";

/**
 * Fallback anchor, used only when the user has not set a term start date.
 * Saturday 21 February 2026 was an even week.
 *
 * This used to be the ONLY source of truth: syncAutoWeek() overwrote
 * settings.weekAnchorMs with it on every call, so the configurable anchor
 * that already existed in settings could never take effect. Any term after
 * this date silently produced the wrong odd/even week. It is now a fallback.
 */
export const FALLBACK_WEEK_ANCHOR_TYPE = "even";
export const FALLBACK_WEEK_ANCHOR_DATE_KEY = "2026-02-21";

/**
 * Resolve the odd/even week anchor.
 *
 * Priority:
 *   1. the term start date from the user's profile (profileClassStartDate)
 *   2. an explicitly stored anchor
 *   3. the historical fallback constant
 *
 * When the term start date drives it, the week containing that date is week 1
 * and is treated as an odd week — which is what "هفته اول ترم، هفته فرد است"
 * means to a student. That makes the whole schedule correct for every future
 * term with no code change.
 *
 * @returns {{ anchorMs: number, anchorType: "odd"|"even", source: string }}
 */
export function resolveWeekAnchor({
  termStartDateKey = "",
  storedAnchorMs = null,
  storedAnchorType = null,
} = {}) {
  const fromTerm = parseDateKey(termStartDateKey);
  if (fromTerm) {
    return {
      anchorMs: academicWeekStartMs(
        new Date(fromTerm.gy, fromTerm.gm - 1, fromTerm.gd),
      ),
      anchorType: "odd",
      source: "term-start",
    };
  }

  const storedMs = Number(storedAnchorMs);
  if (Number.isFinite(storedMs) && storedMs > 0) {
    return {
      anchorMs: academicWeekStartMs(storedMs),
      anchorType: storedAnchorType === "even" ? "even" : "odd",
      source: "stored",
    };
  }

  const fb = parseDateKey(FALLBACK_WEEK_ANCHOR_DATE_KEY);
  return {
    anchorMs: academicWeekStartMs(new Date(fb.gy, fb.gm - 1, fb.gd)),
    anchorType: FALLBACK_WEEK_ANCHOR_TYPE,
    source: "fallback",
  };
}

/** Week type for a date under a resolved anchor. */
export function resolveWeekType(date, anchor) {
  return weekTypeForDate(date, anchor.anchorMs, anchor.anchorType);
}

export function normalizeSearchNeedle(rawValue) {
  return String(rawValue || "").toLowerCase().trim();
}

export function matchesSearchNeedle(rawHaystack, rawNeedle) {
  const needle = normalizeSearchNeedle(rawNeedle);
  if (!needle) return true;
  return String(rawHaystack || "").toLowerCase().includes(needle);
}

export function isClassVisibleInWeek(rawType, rawWeek) {
  const type = String(rawType || "normal");
  const week = rawWeek === "even" ? "even" : "odd";
  return type === "normal" || type === week;
}

export function canClassTypesOverlap(typeA, typeB) {
  return ["odd", "even"].some(
    (week) => isClassVisibleInWeek(typeA, week) && isClassVisibleInWeek(typeB, week),
  );
}

export function checkClassTimeConflict(c1, c2) {
  if (!c1 || !c2) return false;
  if (c1.day !== c2.day) return false;
  if (c1.id === c2.id) return false;
  return c1.start < c2.end && c1.end > c2.start;
}

export function normalizeSessionOffset(rawValue) {
  const normalizedText = String(rawValue ?? "")
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const parsed = Number(normalizedText || 0);
  if (!Number.isFinite(parsed)) return 0;
  const intValue = Math.floor(parsed);
  return Math.max(-9999, Math.min(9999, intValue));
}

export function computeSessionOffsetState({
  desiredSession,
  autoSessionBase,
  manualTouched = false,
  existingManual = false,
  normalizeOffset = normalizeSessionOffset,
} = {}) {
  const desired = Math.max(0, Math.floor(Number(desiredSession) || 0));
  const hasAutoBase =
    autoSessionBase !== null &&
    autoSessionBase !== undefined &&
    String(autoSessionBase).trim() !== "" &&
    Number.isFinite(Number(autoSessionBase));
  const safeAutoBase = hasAutoBase
    ? Math.max(1, Number(autoSessionBase) || 0)
    : null;

  const rawOffset = safeAutoBase === null ? desired : desired - safeAutoBase;
  const offset = normalizeOffset(rawOffset);
  const desiredDiffersFromAuto = safeAutoBase === null ? desired > 0 : desired !== safeAutoBase;
  const manual = offset !== 0 && (desiredDiffersFromAuto || Boolean(manualTouched) || Boolean(existingManual));

  return {
    desired,
    autoSessionBase: safeAutoBase,
    offset,
    manual,
  };
}

/* ==================================================================== *
 * Schedule conflict detection (proactive)                              *
 *                                                                      *
 * checkClassTimeConflict() above answers "does this ONE pair clash?",   *
 * and the app only ever asked it about the class being edited. So a     *
 * clash already sitting in a saved schedule was never surfaced. This    *
 * scans the whole schedule.                                            *
 * ==================================================================== */

/**
 * Every pair of classes that overlap in time on a day they can both occur.
 *
 * Two classes only really clash if their week types can coexist: an odd-week
 * class and an even-week class at the same hour never actually meet, so that
 * is NOT a conflict.
 *
 * @param {Array<object>} classes
 * @returns {Array<{ a: object, b: object, day: number, overlapMinutes: number }>}
 */
export function findScheduleConflicts(classes) {
  const list = Array.isArray(classes) ? classes.filter(Boolean) : [];
  const out = [];

  const toMinutes = (hhmm) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
    if (!m) return NaN;
    return Number(m[1]) * 60 + Number(m[2]);
  };

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      if (Number(a.day) !== Number(b.day)) continue;
      if (!canClassTypesOverlap(a.type, b.type)) continue;
      if (!checkClassTimeConflict(a, b)) continue;

      const aS = toMinutes(a.start);
      const aE = toMinutes(a.end);
      const bS = toMinutes(b.start);
      const bE = toMinutes(b.end);
      const overlap =
        Number.isFinite(aS) && Number.isFinite(aE) &&
        Number.isFinite(bS) && Number.isFinite(bE)
          ? Math.max(0, Math.min(aE, bE) - Math.max(aS, bS))
          : 0;

      out.push({ a, b, day: Number(a.day), overlapMinutes: overlap });
    }
  }

  // Worst clash first so the UI can lead with it.
  out.sort((x, y) => y.overlapMinutes - x.overlapMinutes);
  return out;
}

/**
 * Conflicts grouped per class id, for badging individual cards.
 * @returns {Map<number|string, Array<object>>}
 */
export function groupConflictsByClass(conflicts) {
  const map = new Map();
  for (const c of conflicts || []) {
    for (const [self, other] of [[c.a, c.b], [c.b, c.a]]) {
      const key = self?.id;
      if (key === undefined || key === null) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ other, day: c.day, overlapMinutes: c.overlapMinutes });
    }
  }
  return map;
}

/* ==================================================================== *
 * Absence status (graduated)                                           *
 *                                                                      *
 * The previous check was:  limit > 1 && absent === limit - 1            *
 * which has three holes:                                               *
 *   - limit === 1 never warned at all                                  *
 *   - jumping from limit-2 straight to limit skipped the warning        *
 *   - once absent >= limit it returned FALSE, so the warning vanished   *
 *     exactly when it mattered most                                     *
 * ==================================================================== */

export const ABSENCE_STATUS = Object.freeze({
  UNLIMITED: "unlimited",
  SAFE: "safe",
  CAUTION: "caution",
  WARNING: "warning",
  CRITICAL: "critical",
  EXCEEDED: "exceeded",
});

/** Severity ordering, so status can never improve as absences rise. */
const ABSENCE_SEVERITY = Object.freeze({
  unlimited: 0,
  safe: 1,
  caution: 2,
  warning: 3,
  critical: 4,
  exceeded: 5,
});

export function absenceSeverity(status) {
  return ABSENCE_SEVERITY[status] ?? 0;
}

/**
 * Grade how close a course is to its absence ceiling.
 *
 * @param {{ absent: number, limit: number|null }} input
 * @returns {{
 *   status: string, absent: number, limit: number|null,
 *   remaining: number|null, severity: number, shouldWarn: boolean
 * }}
 */
export function evaluateAbsenceStatus({ absent, limit } = {}) {
  const used = Math.max(0, Math.floor(Number(absent) || 0));
  const rawLimit = Number(limit);
  const hasLimit = Number.isFinite(rawLimit) && rawLimit > 0;

  if (!hasLimit) {
    return {
      status: ABSENCE_STATUS.UNLIMITED,
      absent: used,
      limit: null,
      remaining: null,
      severity: ABSENCE_SEVERITY.unlimited,
      shouldWarn: false,
    };
  }

  const cap = Math.floor(rawLimit);
  const remaining = cap - used;

  let status;
  if (remaining < 0) status = ABSENCE_STATUS.EXCEEDED;
  else if (remaining === 0) status = ABSENCE_STATUS.CRITICAL;
  else if (remaining === 1) status = ABSENCE_STATUS.WARNING;
  else if (remaining === 2) status = ABSENCE_STATUS.CAUTION;
  else status = ABSENCE_STATUS.SAFE;

  return {
    status,
    absent: used,
    limit: cap,
    remaining,
    severity: ABSENCE_SEVERITY[status],
    shouldWarn: ABSENCE_SEVERITY[status] >= ABSENCE_SEVERITY.warning,
  };
}

/* ==================================================================== *
 * Holiday-aware session numbering                                      *
 *                                                                      *
 * The old numbering counted elapsed weeks: getSessionStartBaseline()    *
 * returned 0 or 1 and everything downstream added week offsets. Nothing  *
 * knew about holidays, so a class cancelled by Nowruz or Ashura still    *
 * consumed a session number and every later session was reported one    *
 * (or several) higher than the session actually taught.                 *
 *                                                                      *
 * Over a 17-week Iranian term, 3-6 holidays landing on a given weekday   *
 * is normal, so the drift was large and always in the same direction.    *
 * ==================================================================== */

/**
 * Every meeting of one weekly class from the start of term through a date.
 *
 * @param {object} input
 * @param {string} input.termStartDateKey  Gregorian dateKey the term begins
 * @param {number} input.persianWeekday    0=Saturday .. 6=Friday
 * @param {string} [input.classType]       "normal" | "odd" | "even"
 * @param {string} input.throughDateKey    last date to consider (inclusive)
 * @param {object} [input.weekAnchor]      from resolveWeekAnchor()
 * @param {object} [input.holidayOptions]  user holiday overrides
 * @param {string[]} [input.cancelledDateKeys] individually cancelled meetings
 * @param {boolean} [input.skipHolidays]   default true
 * @returns {Array<{ dateKey: string, sessionNo: number|null,
 *                   status: "held"|"holiday"|"cancelled",
 *                   holidayName: string, approximate: boolean }>}
 */
export function buildSessionTimeline({
  termStartDateKey,
  persianWeekday,
  classType = "normal",
  throughDateKey,
  weekAnchor = null,
  holidayOptions = {},
  cancelledDateKeys = [],
  skipHolidays = true,
} = {}) {
  const start = parseDateKey(termStartDateKey);
  const through = parseDateKey(throughDateKey);
  const weekday = Number(persianWeekday);
  if (!start || !through || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    return [];
  }

  const startDate = new Date(start.gy, start.gm - 1, start.gd);
  const endDate = new Date(through.gy, through.gm - 1, through.gd);
  if (startDate > endDate) return [];

  // First meeting on or after the term start.
  const shift = (weekday - jsDayToPersianIndex(startDate.getDay()) + 7) % 7;
  let cursorKey = addDaysToDateKey(termStartDateKey, shift);
  if (!cursorKey) return [];

  const anchor =
    weekAnchor || resolveWeekAnchor({ termStartDateKey });
  const cancelled = new Set(cancelledDateKeys || []);
  const type = String(classType || "normal");

  const timeline = [];
  let sessionCounter = 0;
  let guard = 0;

  while (guard++ < 200) {
    const cur = parseDateKey(cursorKey);
    if (!cur) break;
    const curDate = new Date(cur.gy, cur.gm - 1, cur.gd);
    if (curDate > endDate) break;

    // An odd-week class does not meet on even weeks, and vice versa.
    const weekType = resolveWeekType(curDate, anchor);
    if (isClassVisibleInWeek(type, weekType)) {
      const info = getHolidayInfo(cursorKey, holidayOptions);

      if (cancelled.has(cursorKey)) {
        timeline.push({
          dateKey: cursorKey,
          sessionNo: null,
          status: "cancelled",
          holidayName: "",
          approximate: false,
        });
      } else if (skipHolidays && info.holiday) {
        timeline.push({
          dateKey: cursorKey,
          sessionNo: null,
          status: "holiday",
          holidayName: info.name,
          approximate: info.approximate,
        });
      } else {
        sessionCounter += 1;
        timeline.push({
          dateKey: cursorKey,
          sessionNo: sessionCounter,
          status: "held",
          holidayName: "",
          approximate: false,
        });
      }
    }

    cursorKey = addDaysToDateKey(cursorKey, 7);
    if (!cursorKey) break;
  }

  return timeline;
}

/**
 * Session number for one specific meeting date.
 *
 * @returns {{
 *   sessionNo: number|null, status: string, holidayName: string,
 *   approximate: boolean, heldCount: number,
 *   skippedHolidays: number, skippedCancelled: number
 * }}
 */
export function computeSessionNumber(input = {}) {
  const targetKey = input.throughDateKey;
  const timeline = buildSessionTimeline(input);

  const entry = timeline.find((t) => t.dateKey === targetKey) || null;
  const heldCount = timeline.filter((t) => t.status === "held").length;

  return {
    sessionNo: entry ? entry.sessionNo : null,
    status: entry ? entry.status : "not-a-meeting",
    holidayName: entry ? entry.holidayName : "",
    approximate: entry ? entry.approximate : false,
    heldCount,
    skippedHolidays: timeline.filter((t) => t.status === "holiday").length,
    skippedCancelled: timeline.filter((t) => t.status === "cancelled").length,
  };
}

/**
 * How far the naive week-counting number drifts from the holiday-aware one.
 * Used to explain the correction to the user rather than silently changing
 * a number they may have written down.
 */
export function sessionDrift(input = {}) {
  const aware = computeSessionNumber(input);
  const naive = computeSessionNumber({ ...input, skipHolidays: false, cancelledDateKeys: [] });
  const a = aware.sessionNo;
  const n = naive.sessionNo;
  if (a === null || n === null) return { drift: 0, aware: a, naive: n };
  return { drift: n - a, aware: a, naive: n };
}

/* ==================================================================== *
 * Free-slot suggestions (conflict resolution)                          *
 *                                                                      *
 * Detecting a clash is only half the job; the student then has to find  *
 * somewhere to put the class. This proposes concrete alternatives that  *
 * are guaranteed not to clash with anything else in the schedule.       *
 * ==================================================================== */

const DAY_MINUTES = 24 * 60;

/** "HH:MM" -> minutes since midnight, or NaN. */
export function timeToMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return NaN;
  return h * 60 + min;
}

/** minutes since midnight -> "HH:MM". */
export function minutesToTime(total) {
  const n = Number(total);
  if (!Number.isFinite(n)) return "";
  const clamped = Math.max(0, Math.min(DAY_MINUTES - 1, Math.round(n)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Would placing `candidate` clash with anything already in `classes`?
 * The target class itself is excluded by id.
 */
function candidateClashes(candidate, classes, excludeId) {
  for (const other of classes) {
    if (!other) continue;
    if (excludeId !== null && Number(other.id) === Number(excludeId)) continue;
    if (Number(other.day) !== Number(candidate.day)) continue;
    if (!canClassTypesOverlap(candidate.type, other.type)) continue;
    // checkClassTimeConflict short-circuits on equal ids, so compare directly.
    const aS = timeToMinutes(candidate.start);
    const aE = timeToMinutes(candidate.end);
    const bS = timeToMinutes(other.start);
    const bE = timeToMinutes(other.end);
    if (![aS, aE, bS, bE].every(Number.isFinite)) continue;
    if (aS < bE && aE > bS) return true;
  }
  return false;
}

/**
 * Does this candidate sit directly against an existing class on that day?
 * Butting up against a neighbour keeps the day compact instead of leaving a
 * dead gap between classes, which is what students actually want.
 */
function touchesNeighbour(candidate, classes, excludeId, toleranceMinutes = 15) {
  const cS = timeToMinutes(candidate.start);
  const cE = timeToMinutes(candidate.end);
  for (const other of classes) {
    if (!other) continue;
    if (excludeId !== null && Number(other.id) === Number(excludeId)) continue;
    if (Number(other.day) !== Number(candidate.day)) continue;
    const oS = timeToMinutes(other.start);
    const oE = timeToMinutes(other.end);
    if (![cS, cE, oS, oE].every(Number.isFinite)) continue;
    if (Math.abs(cS - oE) <= toleranceMinutes) return true;
    if (Math.abs(oS - cE) <= toleranceMinutes) return true;
  }
  return false;
}

/**
 * Propose alternative times for a class so it no longer clashes.
 *
 * Ranking, best first:
 *   1. same weekday as now  (least disruptive)
 *   2. closest to the original start time
 *   3. adjacent to an existing class  (keeps the day compact)
 *   4. not at the very edges of the teaching day
 *
 * @param {object} input
 * @param {Array<object>} input.classes      the whole schedule
 * @param {object} input.targetClass         the class to relocate
 * @param {number} [input.durationMinutes]   defaults to the target's own length
 * @param {string} [input.windowStart]       earliest teaching time, "07:00"
 * @param {string} [input.windowEnd]         latest teaching END time, "20:00"
 * @param {number} [input.stepMinutes]       candidate granularity, 30
 * @param {number[]} [input.days]            weekdays to consider, Friday excluded
 * @param {number} [input.maxResults]        6
 * @returns {Array<{ day: number, start: string, end: string,
 *                   sameDay: boolean, deltaMinutes: number,
 *                   compact: boolean, score: number }>}
 */
export function findFreeSlots({
  classes,
  targetClass,
  durationMinutes = null,
  windowStart = "07:00",
  windowEnd = "20:00",
  stepMinutes = 30,
  days = [0, 1, 2, 3, 4, 5],
  maxResults = 6,
} = {}) {
  const list = Array.isArray(classes) ? classes.filter(Boolean) : [];
  if (!targetClass || typeof targetClass !== "object") return [];

  const origStart = timeToMinutes(targetClass.start);
  const origEnd = timeToMinutes(targetClass.end);
  const winStart = timeToMinutes(windowStart);
  const winEnd = timeToMinutes(windowEnd);
  const step = Math.max(5, Math.floor(Number(stepMinutes) || 30));

  // Careful: Number(null) is 0, which IS finite, so a bare isFinite check here
  // silently produced 30-minute slots instead of falling through to the
  // class's real length.
  const explicitDuration =
    durationMinutes === null || durationMinutes === undefined
      ? NaN
      : Number(durationMinutes);
  const duration =
    Number.isFinite(explicitDuration) && explicitDuration > 0
      ? Math.max(5, Math.floor(explicitDuration))
      : Number.isFinite(origStart) && Number.isFinite(origEnd) && origEnd > origStart
        ? origEnd - origStart
        : 90;

  if (!Number.isFinite(winStart) || !Number.isFinite(winEnd)) return [];
  if (winEnd - winStart < duration) return [];

  const targetId = Number.isFinite(Number(targetClass.id))
    ? Number(targetClass.id)
    : null;
  const type = String(targetClass.type || "normal");
  const originalDay = Number(targetClass.day);
  const dayList = (Array.isArray(days) ? days : [])
    .map((d) => Number(d))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);

  const out = [];

  for (const day of dayList) {
    for (let s = winStart; s + duration <= winEnd; s += step) {
      const candidate = {
        id: targetId,
        day,
        type,
        start: minutesToTime(s),
        end: minutesToTime(s + duration),
      };
      if (candidateClashes(candidate, list, targetId)) continue;

      // Skip the slot it already occupies — that is not a suggestion.
      const isCurrent = day === originalDay && s === origStart;
      if (isCurrent) continue;

      const sameDay = day === originalDay;
      const deltaMinutes = Number.isFinite(origStart) ? s - origStart : 0;
      const compact = touchesNeighbour(candidate, list, targetId);
      // Edges of the teaching day are least desirable.
      const nearEdge = s < winStart + 60 || s + duration > winEnd - 60;

      const score =
        (sameDay ? 0 : 300) +
        Math.abs(deltaMinutes) / 10 +
        (compact ? -40 : 0) +
        (nearEdge ? 60 : 0);

      out.push({
        day,
        start: candidate.start,
        end: candidate.end,
        sameDay,
        deltaMinutes,
        compact,
        score: Math.round(score * 100) / 100,
      });
    }
  }

  out.sort((a, b) => a.score - b.score || a.day - b.day || a.start.localeCompare(b.start));

  // Avoid offering six near-identical times: at most two per day.
  const perDay = new Map();
  const picked = [];
  for (const slot of out) {
    const used = perDay.get(slot.day) || 0;
    if (used >= 2) continue;
    perDay.set(slot.day, used + 1);
    picked.push(slot);
    if (picked.length >= Math.max(1, Number(maxResults) || 6)) break;
  }
  return picked;
}

/**
 * Suggestions for resolving one specific conflict pair. Both sides are
 * offered, because either class could be the one that moves.
 */
export function suggestConflictResolutions(conflict, classes, options = {}) {
  if (!conflict) return [];
  return [conflict.a, conflict.b]
    .filter(Boolean)
    .map((cls) => ({
      classId: cls.id,
      className: String(cls.name || ""),
      current: { day: Number(cls.day), start: cls.start, end: cls.end },
      slots: findFreeSlots({ ...options, classes, targetClass: cls }),
    }));
}
export const ACTIVE_THEME_IDS = Object.freeze(["daylight", "forest", "carbon"]);

export function normalizeThemeId(value, fallback = "daylight") {
  const requested = String(value || "").trim().toLowerCase();
  const migrated = requested === "midnight" ? "forest" : requested;
  return ACTIVE_THEME_IDS.includes(migrated) ? migrated : fallback;
}

export function stripLegacyMotionSettings(settings = {}) {
  const source = settings && typeof settings === "object" ? settings : {};
  const { anim: _anim, animIntensity: _animIntensity, ...activeSettings } = source;
  return activeSettings;
}
