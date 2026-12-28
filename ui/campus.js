import {
  resolveWeekAnchor,
  resolveWeekType,
  isClassVisibleInWeek,
  timeToMinutes,
  minutesToTime,
} from './uni/logic-core.js'
import { parseDateKey, toLatinDigits, jsDayToPersianIndex } from './uni/jalali.js'
export { timeToMinutes as minutes, minutesToTime as clock, parseDateKey, jsDayToPersianIndex }
export { getHolidayInfo } from './uni/holidays.js'
export { evaluateAbsenceStatus } from './uni/logic-core.js'
export const kinds = { class: 'کلاس', exam: 'آزمون', due: 'مهلت', note: 'یادداشت' }
export const types = { normal: 'هر هفته', odd: 'هفتهٔ فرد', even: 'هفتهٔ زوج' }
export const defaults = () => ({
  items: [],
  marks: {},
  patches: {},
  start: '08:00',
  end: '21:00',
  gap: 10,
  lead: 15,
  anchor: '',
  parity: 'odd',
  from: '',
  until: '',
})
const tehranClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export const atTehran = (date = new Date()) => {
  const parts = Object.fromEntries(tehranClock.formatToParts(date).map((p) => [p.type, p.value]))
  return { day: [parts.year, parts.month, parts.day].join('-'), time: parts.hour + ':' + parts.minute }
}
export const weekday = (day) => jsDayToPersianIndex(new Date(day + 'T12:00').getDay())
export const effective = (campus, item) => ({ ...item, ...campus.patches[item.key] })
export function parity(campus, day) {
  const date = campus.anchor || campus.from
  const anchor = date
    ? resolveWeekAnchor({
        storedAnchorMs: new Date(date + 'T12:00').getTime(),
        storedAnchorType: campus.parity,
      })
    : resolveWeekAnchor()
  return resolveWeekType(new Date(day + 'T12:00'), anchor)
}
export function occurs(campus, item, day) {
  if (item.hidden) return false
  if (item.kind !== 'class') return item.date === day
  return (
    (!campus.from || campus.from <= day) &&
    (!campus.until || campus.until >= day) &&
    item.day === weekday(day) &&
    isClassVisibleInWeek(item.type, parity(campus, day))
  )
}
export const markKey = (event, day) => event.key + '|' + day
// Two feeds may describe the same meeting. Keep both originals for future
// updates, and give an explicitly edited meeting precedence in the agenda.
export function records(campus) {
  const meetings = new Map()
  const items = campus.items.map((raw, index) => ({ ...effective(campus, raw), index }))
  const priority = (e) => (Object.keys(campus.patches[e.key] || {}).length ? 3 : e.origin === 'uni' ? 2 : 1)
  for (const e of items) {
    if (e.kind !== 'class' || e.origin === 'manual') continue
    // Match the originals. Renaming, moving or hiding the displayed meeting
    // must not cause its copy from the other source to reappear.
    const raw = campus.items[e.index]
    const title = raw.title.replace(/[\s‌]/g, '').replaceAll('ي', 'ی').replaceAll('ك', 'ک')
    const signature = [title, raw.day, raw.start, raw.min, raw.type].join('|')
    const other = meetings.get(signature)
    if (other && other.origin !== e.origin) {
      const [main, duplicate] = priority(other) >= priority(e) ? [other, e] : [e, other]
      duplicate.duplicate = true
      main.alternate = duplicate.key
      meetings.set(signature, main)
    } else meetings.set(signature, e)
  }
  return items
}
export function events(campus, day) {
  return records(campus)
    .filter((e) => !e.duplicate && occurs(campus, e, day))
    .map((e) => ({ ...e, mark: campus.marks[markKey(e, day)] ?? campus.marks[e.alternate + '|' + day] }))
    .sort((a, b) => a.start.localeCompare(b.start))
}
export function validEvent(e) {
  if (
    !e ||
    typeof e.start !== 'string' ||
    typeof e.kind !== 'string' ||
    !['manual', 'uni', 'fum'].includes(e.origin) ||
    !Object.hasOwn(kinds, e.kind) ||
    typeof e.title !== 'string' ||
    !e.title.trim() ||
    typeof e.key !== 'string' ||
    !/^(manual|uni|fum):/.test(e.key)
  )
    return false
  if (!/^\d\d:\d\d$/.test(e.start) || !Number.isFinite(timeToMinutes(e.start))) return false
  if (!Number.isInteger(e.min) || e.min < 0 || timeToMinutes(e.start) + e.min > 1440) return false
  if (e.kind === 'note' && e.date === '') return true
  if (e.kind === 'exam' && e.min === 0) return false
  if (e.kind !== 'class' && typeof e.date !== 'string') return false
  return e.kind === 'class'
    ? e.min > 0 && Number.isInteger(e.day) && e.day >= 0 && e.day <= 6 && Object.hasOwn(types, e.type)
    : !!parseDateKey(e.date)
}
export function validCampus(c) {
  return (
    c &&
    typeof c.start === 'string' &&
    typeof c.end === 'string' &&
    typeof c.patches === 'object' &&
    typeof c.marks === 'object' &&
    Array.isArray(c.items) &&
    c.items.length <= 2000 &&
    c.patches &&
    c.marks &&
    c.items.every((e) => validEvent(e) && validEvent(effective(c, e))) &&
    timeToMinutes(c.start) < timeToMinutes(c.end) &&
    Number.isInteger(c.gap) &&
    c.gap >= 0 &&
    c.gap <= 120 &&
    Number.isInteger(c.lead) &&
    c.lead >= 0 &&
    c.lead <= 180 &&
    [c.from, c.until, c.anchor].every((d) => !d || parseDateKey(d))
  )
}

const str = (v) =>
  String(v ?? '')
    .trim()
    .slice(0, 300)
const time = (v) => minutesToTime(timeToMinutes(toLatinDigits(v)))
function importPlan(raw, previous) {
  const fum = raw?.format === 'fum-planner-1'
  const origin = fum ? 'fum' : 'uni'
  const term = raw?.activeTermNo ?? raw?.meta?.termNo
  const data = fum ? raw : (raw?.terms?.['term-' + term] ?? raw?.data ?? raw)
  if (
    !data ||
    (!fum && !Array.isArray(data.classes)) ||
    (fum && data.classes == null && data.deadlines == null)
  )
    throw Error('برنامهٔ معتبر پیدا نشد. خروجی کامل ترم یا ربات را انتخاب کن.')
  const next = structuredClone(previous)
  const stats = { added: 0, updated: 0, skipped: 0, removed: 0, kept: 0 }
  const seen = new Set()
  const scope = fum ? str(raw.term) : str(term)
  const fresh = []
  // Replace only the supplied source's complete sections. A disabled or malformed
  // section must never remove an existing schedule.
  const replace = new Set()
  const sets = fum
    ? { class: data.classes, due: data.deadlines }
    : { class: data.classes, exam: data.exams, note: data.notes }
  for (const [kind, rows] of Object.entries(sets)) {
    if (!Array.isArray(rows)) continue
    if (rows.length > 2000) throw Error('تعداد ردیف‌ها بیشتر از حد پشتیبانی‌شده است.')
    replace.add(kind)
    for (const row of rows) {
      if (!row || typeof row !== 'object') {
        stats.skipped++
        replace.delete(kind)
        continue
      }
      const linked = !fum && data.classes.find((c) => c && c.id === row.classId)
      const course = str(row.courseName || row.courseTitle || linked?.name)
      let item = {
        origin,
        kind,
        scope,
        course,
        place: str(row.locationFull || row.room || row.classNo || row.location),
        teacher: str(row.teacher || row.prof),
        note: str(row.note),
      }
      const remote = str(row.id ?? row.cmid)
      item.remote = remote
      if (kind === 'class') {
        const start = time(row.startTime || row.start)
        const end = row.endTime || row.end
        const name = str(row.courseName || row.name)
        Object.assign(item, {
          title: name,
          course: name,
          code: str(row.pooyaKey),
          day: Number(row.dayOfWeek ?? row.day),
          start,
          min: end ? timeToMinutes(time(end)) - timeToMinutes(start) : 90,
          type: row.weekType === 'all' ? 'normal' : row.weekType || row.type || 'normal',
        })
      } else if (kind === 'due') {
        const due =
          Number.isFinite(row.dueAt) && Math.abs(row.dueAt) < 8640000000000000
            ? atTehran(new Date(row.dueAt))
            : {}
        Object.assign(item, {
          title: str(row.title),
          date: due.day,
          start: due.time,
          min: 0,
          done: !!row.done,
          quiz: row.moduleType === 'quiz',
        })
      } else if (kind === 'exam') {
        Object.assign(item, {
          title: str(row.title || course),
          start: time(row.time || '09:00'),
          date: str(row.date),
          min: 90,
        })
      } else {
        Object.assign(item, {
          title: str(row.text),
          date: str(row.alertDate),
          start: time(row.alertTime || '09:00'),
          min: 0,
        })
      }
      const stable = remote || [item.title, item.day ?? item.date, item.start].join('|')
      item.key = [origin, scope, kind, stable].join(':')
      if (!validEvent(item)) {
        stats.skipped++
        replace.delete(kind)
        continue
      }
      fresh.push(item)
    }
  }
  // Pooya's slot ID contains the start time. Keep a local identity for a
  // unique meeting even when the teacher moves that slot.
  const sameCourse = (a, b) =>
    a.origin === b.origin &&
    a.scope === b.scope &&
    a.kind === 'class' &&
    b.kind === 'class' &&
    ((a.code && a.code === b.code) || a.title === b.title) &&
    a.day === b.day &&
    a.type === b.type
  for (const item of fresh) {
    if (fum && item.kind === 'class' && fresh.filter((e) => sameCourse(item, e)).length === 1) {
      const matches = previous.items.filter((e) => sameCourse(item, e))
      if (matches.length === 1) item.key = matches[0].key
      else if (!matches.length && item.code) {
        const sameKey = (e) =>
          e.origin === 'fum' && e.scope === item.scope && e.kind === 'class' && e.code === item.code
        const old = previous.items.filter(sameKey)
        if (old.length === 1 && fresh.filter(sameKey).length === 1) item.key = old[0].key
      }
    }
    if (seen.has(item.key)) {
      stats.skipped++
      replace.delete(item.kind)
      continue
    }
    seen.add(item.key)
    const index = next.items.findIndex((e) => e.key === item.key)
    if (index === -1) {
      next.items.push(item)
      stats.added++
    } else {
      next.items[index] = item
      stats.updated++
    }
    if (next.patches[item.key]) stats.kept++
    if (!fum && item.kind === 'class') {
      const attendance = Object.values(data.attendance || {}).find((r) => r?.courseName === item.title)
      item.limit =
        Number(attendance?.absenceLimit) || Number(data.settings?.attendanceDefaultAbsenceLimit) || 3
      for (const [day, mark] of Object.entries(attendance?.logs || {})) {
        if (parseDateKey(day) && ['present', 'absent'].includes(mark) && weekday(day) === item.day)
          next.marks[markKey(item, day)] ??= mark
      }
      for (const [key, cancelled] of Object.entries(data.canceledOccurrences || {})) {
        const [id, day, start] = key.split('|')
        if (cancelled && id === item.remote && parseDateKey(day) && time(start) === item.start)
          next.marks[markKey(item, day)] ??= 'cancel'
      }
    }
  }
  next.items = next.items.filter((e) => {
    if (e.origin !== origin || !replace.has(e.kind) || seen.has(e.key)) return true
    // Retain personalized meetings that disappear upstream for manual review.
    if (next.patches[e.key] && !next.patches[e.key].hidden) {
      e.retired = true
      stats.kept++
      return true
    }
    stats.removed++
    return false
  })
  if (!next.customTerm) {
    if (fum && parseDateKey(raw.anchor) && ['even', 'odd'].includes(raw.parity)) {
      next.anchor = raw.anchor
      next.parity = raw.parity
    } else if (!fum) {
      const s = data.settings || {}
      next.from = parseDateKey(s.profileClassStartDate) ? s.profileClassStartDate : ''
      next.until = parseDateKey(s.profileClassEndDate) ? s.profileClassEndDate : ''
      next.anchor =
        next.from || (Number(s.weekAnchorMs) > 0 ? atTehran(new Date(Number(s.weekAnchorMs))).day : '')
      next.parity = next.from ? 'odd' : s.weekAnchorType === 'even' ? 'even' : 'odd'
    }
  }
  if (fum) {
    next.fumUpdated = raw.updatedAt
    next.fumRead = Date.now()
    next.parityUnknown = !raw.parity && !next.customTerm
  }
  if (!validCampus(next)) throw Error('اطلاعات ترم قابل استفاده نیست.')
  return { next, stats }
}
function busy(day, plan) {
  const fixed = events(plan.campus, day).filter((e) => e.min && e.mark !== 'cancel')
  return [...fixed, ...plan.tasks.filter((t) => t.day === day && t.start && !t.suggested)].map((e) => {
    const from = timeToMinutes(e.start)
    return { ...e, from, to: from + e.min }
  })
}
const overlap = (a, b) => a.from < b.to && b.from < a.to
function blockers(day, plan, t) {
  const from = timeToMinutes(t.start)
  return busy(day, plan).filter(
    (e) => !(t.id && e.id === t.id) && !(t.key && e.key === t.key) && overlap({ from, to: from + t.min }, e),
  )
}
function fit(plan, day, now = atTehran()) {
  const c = plan.campus
  const start = Math.max(
    timeToMinutes(c.start),
    day === now.day ? timeToMinutes(now.time) + 1 : day < now.day ? 1440 : 0,
  )
  const end = timeToMinutes(c.end)
  const occupied = busy(day, plan).sort((a, b) => a.from - b.from)
  let cursor = start
  const gaps = []
  for (const b of occupied) {
    const until = Math.min(end, b.from - c.gap)
    if (cursor < until) gaps.push([cursor, until])
    cursor = Math.max(cursor, b.to + c.gap)
  }
  if (cursor < end) gaps.push([cursor, end])
  const waiting = plan.tasks
    .filter((t) => t.day === day && !t.start && !t.done)
    .sort((a, b) => (b.priority || 0) - (a.priority || 0) || a.id - b.id)
  const proposed = [],
    missed = []
  const free = gaps.map((g) => g.slice())
  for (const task of waiting) {
    const limit = task.before ? timeToMinutes(task.before) : end
    const gap = gaps.find(([a, b]) => a + task.min <= Math.min(b, limit))
    if (!gap) missed.push(task)
    else {
      proposed.push({ ...task, start: minutesToTime(gap[0]) })
      gap[0] += task.min + c.gap
    }
  }
  return { proposed, missed, free }
}

export { importPlan, busy, overlap, blockers, fit }

// Reserve one block per day before taking a second pass. Consider at most
// the next 30 days and never propose a block beyond the deadline.
function studyBlocks(plan, event, count, length, now = atTehran()) {
  const buckets = []
  for (let offset = 0; offset < 30; offset++) {
    const date = new Date(now.day + 'T12:00Z')
    date.setUTCDate(date.getUTCDate() + offset)
    const day = date.toISOString().slice(0, 10)
    if (day > event.date) break
    const limit = day === event.date ? timeToMinutes(event.start) - plan.campus.gap : 1440
    const available = []
    for (const [a, b] of fit(plan, day, now).free) {
      for (let m = a; m + length <= Math.min(b, limit); m += length + plan.campus.gap) {
        available.push({ day, start: minutesToTime(m), min: length })
      }
    }
    if (available.length) buckets.push(available)
    if (buckets.length >= count) break
  }
  const blocks = []
  for (let i = 0; blocks.length < count; i++) {
    const row = buckets.map((day) => day[i]).filter(Boolean)
    if (!row.length) break
    blocks.push(...row.slice(0, count - blocks.length))
  }
  return blocks.sort((a, b) => (a.day + a.start).localeCompare(b.day + b.start))
}

export { studyBlocks }
