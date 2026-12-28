import test from 'node:test'
import assert from 'node:assert/strict'
import {
  atTehran,
  blockers,
  defaults,
  events,
  fit,
  importPlan,
  parity,
  studyBlocks,
  validCampus,
} from '../ui/campus.js'
const day = '2026-03-21'
const now = { day, time: '06:45' }
const lecture = { id: 1, day: 0, name: 'تحلیل', start: '09:00', end: '10:30', prof: 'الف', type: 'odd' }
const uni = {
  meta: { app: 'uni-schedule', version: 2, termNo: 2 },
  data: {
    settings: { profileClassStartDate: day, profileClassEndDate: '2026-06-01' },
    classes: [lecture],
    exams: [{ id: 2, classId: 1, title: 'میان‌ترم', date: day, time: '12:00' }],
    notes: [{ id: 3, text: 'یادداشت' }],
    attendance: { math: { courseName: 'تحلیل', absenceLimit: 2, logs: { [day]: 'present' } } },
    canceledOccurrences: { '1|2026-04-04|09:00': true },
  },
}
const portal = {
  format: 'fum-planner-1',
  term: 'new',
  parity: 'odd',
  anchor: day,
  classes: [
    {
      id: 'slot',
      pooyaKey: 'al',
      courseName: 'تحلیل',
      dayOfWeek: 0,
      startTime: '۱۴:۰۰',
      endTime: '۱۵:۳۰',
      weekType: 'odd',
    },
  ],
  deadlines: [{ cmid: '8', title: 'پروژه', dueAt: Date.parse(day + 'T21:00:00Z') }],
}
const fromUni = () => importPlan(uni, defaults()).next
const task = (id, min, params = {}) => ({ id, day, min, title: 'تمرین', ...params })

test('Tehran midnight, term boundaries, parity and class cancellation', () => {
  assert.deepEqual(atTehran(new Date(day + 'T21:00:00Z')), { day: '2026-03-22', time: '00:30' })
  const c = fromUni()
  assert.equal(c.items.length, 3)
  assert.equal(events(c, day)[0].mark, 'present')
  assert.equal(events(c, day)[1].course, 'تحلیل')
  assert.equal(parity(c, '2026-03-28'), 'even')
  assert.deepEqual(events(c, '2026-03-28'), [])
  assert.equal(events(c, '2026-04-04')[0].mark, 'cancel')
  assert.deepEqual(events(c, '2026-03-07'), [])
  assert.deepEqual(events(c, '2026-06-13'), [])
})
test('UniSchedule active term store and file exports are equivalent', () => {
  const fromStore = importPlan({ activeTermNo: 2, terms: { 'term-2': uni.data } }, defaults()).next
  assert.deepEqual(fromStore, fromUni())
})
test('repeated FUM sync tracks a moved slot, preserving only local overrides', () => {
  const c = importPlan(portal, defaults()).next
  const key = c.items[0].key
  c.patches[key] = { place: 'سالن ۲' }
  const moved = {
    ...portal,
    classes: [{ ...portal.classes[0], id: 'new', startTime: '13:00', teacher: 'الف' }],
  }
  const res = importPlan(moved, c).next
  const updated = importPlan(moved, res).next
  assert.equal(updated.items.length, 2)
  const e = events(updated, day)[0]
  assert.equal(e.start, '13:00')
  assert.equal(e.teacher, 'الف')
  assert.equal(e.place, 'سالن ۲')
  assert.equal(events(updated, '2026-03-22')[0].start, '00:30')
})
test('a disabled feed, a skipped row and a different source cannot erase classes', () => {
  const c = importPlan(portal, fromUni()).next
  assert.equal(importPlan({ ...portal, classes: null }, c).next.items.length, 5)
  const bad = importPlan({ ...portal, classes: [{ id: 1, startTime: '09:00' }] }, c)
  assert.equal(bad.stats.skipped, 1)
  assert.equal(bad.next.items.length, 5)
  assert.throws(() => importPlan({}, c))
  assert.equal(validCampus({ ...c, start: '22:00', end: '08:00' }), false)
})
test('absolute times, half-open boundaries, cancellation and free intervals', () => {
  const p = { campus: fromUni(), tasks: [task(1, 30, { start: '08:00' })] }
  assert.equal(blockers(day, p, { start: '08:30', min: 30 }).length, 0)
  assert.equal(blockers(day, p, { start: '08:30', min: 31 }).length, 1)
  assert.equal(blockers('2026-04-04', p, { start: '09:00', min: 30 }).length, 0)
  assert.deepEqual(fit(p, day, now).free, [
    [520, 530],
    [640, 710],
    [820, 1260],
  ])
})
test('arrangement respects priorities, existing tasks, breaks and now', () => {
  const p = { campus: fromUni(), tasks: [task(1, 30), task(2, 45, { priority: 1 }), task(3, 720)] }
  const snapshot = structuredClone(p)
  const { proposed, missed } = fit(p, day, now)
  assert.deepEqual(
    proposed.map((t) => [t.id, t.start]),
    [
      [2, '08:00'],
      [1, '10:40'],
    ],
  )
  assert.equal(missed[0].id, 3)
  assert.deepEqual(p, snapshot)
  assert.deepEqual(fit(p, day, { day, time: '20:35' }).proposed, [])
  assert.deepEqual(fit(p, day, { day: '2026-03-22', time: '00:00' }).free, [])
})
test('study plans spread across days and report a shortfall before an exam', () => {
  const p = { campus: fromUni(), tasks: [] }
  const target = { date: '2026-03-23', start: '10:00' }
  assert.deepEqual(
    studyBlocks(p, target, 3, 45, now).map((s) => s.day),
    [day, '2026-03-22', '2026-03-23'],
  )
  assert.equal(studyBlocks(p, { date: day, start: '12:00' }, 3, 45, now).length, 2)
})

test('A class appearing in both sources is shown once without losing the original data', () => {
  const same = { ...portal, classes: [{ ...portal.classes[0], startTime: '09:00', endTime: '10:30' }] }
  const c = importPlan(same, fromUni()).next
  assert.equal(c.items.filter((e) => e.kind === 'class').length, 2)
  assert.equal(events(c, day).filter((e) => e.kind === 'class').length, 1)
  assert.equal(events(c, day)[0].mark, 'present')
})

test('a local rename, move or hide applies to both copies, not to manual entries', () => {
  const same = { ...portal, classes: [{ ...portal.classes[0], startTime: '09:00', endTime: '10:30' }] }
  const c = importPlan(same, fromUni()).next
  const original = events(c, day)[0]
  c.patches[original.key] = { title: 'تمرین تحلیل', start: '08:30' }
  c.items.push({ ...c.items[0], key: 'manual:extra', origin: 'manual' })
  const after = importPlan(same, c).next
  assert.deepEqual(
    events(after, day)
      .filter((e) => e.kind === 'class')
      .map((e) => e.start),
    ['08:30', '09:00'],
  )
  after.patches[original.key].hidden = true
  assert.deepEqual(
    events(after, day)
      .filter((e) => e.kind === 'class')
      .map((e) => e.key),
    ['manual:extra'],
  )
})
