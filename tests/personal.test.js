import test from 'node:test'
import assert from 'node:assert/strict'
import { readPersonal, logFocus, stamps, studyWindow } from '../ui/personal.js'
import { defaults } from '../ui/campus.js'

test('older backups preserve their totals and get safe appearance defaults', () => {
  const plan = { log: { '2026-05-01': 40 }, sessions: [null, {}], place: -2, room: 'injected', face: 34 }
  readPersonal(plan)
  assert.deepEqual(plan.log, { '2026-05-01': 40 })
  assert.deepEqual([plan.face, plan.place, plan.room], [0, 0, 0])
  assert.deepEqual(plan.sessions, [])
})
test('session history records the task title at completion and uses Tehran midnight', () => {
  const end = Date.parse('2026-12-30T20:31:00Z')
  const plan = { timer: { id: 1, end }, tasks: [{ id: 1, title: 'هندسه' }], log: {}, focus: 25 }
  logFocus(plan)
  plan.tasks = []
  assert.equal(plan.sessions[0].title, 'هندسه')
  assert.equal(plan.log['2026-12-31'], 25)
  for (let i = 0; i < 62; i++) logFocus(plan)
  assert.equal(plan.sessions.length, 60)
  assert.equal(plan.log['2026-12-31'], 63 * 25)
})
test('milestones use distinct active days, exclude future dates and work without session details', () => {
  const plan = {
    log: { '2026-04-02': 30, '2026-02-01': 25, '2026-04-01': 0, '2026-05-12': 35, '2026-04-06': 40 },
  }
  const entries = stamps(plan, '2026-04-07')
  assert.equal(entries[0].date, '2026-02-01')
  assert.equal(entries[1].date, '2026-04-06')
  assert.equal(entries[2].left, 4)
})
test('home prefers a full focus interval and respects breaks and the end of the day', () => {
  const day = '2026-03-21'
  const plan = { campus: defaults(), focus: 25, tasks: [{ day, start: '08:30', min: 60 }] }
  assert.deepEqual(studyWindow(plan, day, { day, time: '07:30' }), [580, 1260])
  assert.deepEqual(studyWindow(plan, day, { day, time: '20:40' }), [1241, 1260])
  assert.equal(studyWindow(plan, day, { day, time: '21:01' }), undefined)
})
test('Private desk goals remain in the recent log and seats are validated on restore', () => {
  const plan = {
    tasks: [],
    focus: 25,
    log: {},
    timer: { end: Date.now(), hall: true, studyGoal: 'مرور فصل پنجم' },
    favoriteSeat: 14,
  }
  readPersonal(plan)
  assert.equal(plan.favoriteSeat, undefined)
  logFocus(plan)
  assert.equal(plan.sessions[0].title, 'مرور فصل پنجم')
  assert.equal(plan.sessions[0].hall, true)
})
