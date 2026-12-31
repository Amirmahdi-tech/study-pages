import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextMove } from '../ui/flight.js'
import { permissions } from '../ui/agents.js'
import { sceneryIndex, studyWindow } from '../ui/personal.js'
import { defaults } from '../ui/campus.js'

const day = '2026-03-21',
  now = { day, time: '09:00' }
const task = { id: 1, day, title: 'تمرین', min: 50 }
const plan = () => ({ campus: defaults(), tasks: [task], focus: 25 })
test('home keeps the running, paused or rest session before any suggestion', () => {
  const s = plan()
  for (const timer of [{ id: 1, end: 1 }, { remaining: 1 }, { break: true }]) {
    s.timer = timer
    assert.equal(nextMove(s, now).kind, 'timer')
  }
})
test('a full focus round fits before class only with the requested buffer', () => {
  const s = plan()
  s.campus.items = [{ kind: 'exam', key: 'exam', date: day, start: '09:34', min: 45, title: 'امتحان' }]
  assert.equal(nextMove(s, now).kind, 'event')
  s.campus.items[0].start = '09:35'
  assert.equal(nextMove(s, now).kind, 'study')
  assert.equal(nextMove(s, { day, time: '09:35' }).kind, 'event')
  assert.equal(nextMove(s, { day, time: '10:24' }).kind, 'plan')
  s.campus.marks['exam|' + day] = 'cancel'
  assert.equal(nextMove(s, { day, time: '09:35' }).kind, 'study')
})
test('late start shows details instead of launching past a booked slot', () => {
  const s = plan()
  s.tasks = [{ ...task, start: '08:35' }]
  assert.equal(nextMove(s, now).kind, 'study')
  assert.equal(nextMove(s, { day, time: '09:01' }).kind, 'task')
  assert.equal(nextMove(s, { day, time: '09:25' }).kind, 'plan')
})
test('window accounts for a live focus session and the following break', () => {
  const s = plan()
  s.timer = { end: Date.parse(day + 'T09:22:25+03:30') }
  assert.deepEqual(studyWindow(s, day, now), [573, 1260])
})
test('suggestions respect work hours, priority, and unfinished real tasks before samples', () => {
  const s = plan()
  s.tasks = [
    { ...task, suggested: true, priority: 1 },
    { ...task, id: 2 },
    { ...task, id: 3, priority: 1 },
  ]
  assert.equal(nextMove(s, now).item.id, 3)
  assert.equal(nextMove(s, { day, time: '21:01' }).kind, 'plan')
  s.tasks = [
    { ...task, done: true },
    { ...task, before: '09:10' },
  ]
  assert.equal(nextMove(s, now).kind, 'plan')
})
test('old landscape preferences survive the new default', () => {
  assert.equal(sceneryIndex({}), 4)
  assert.equal(sceneryIndex({ islands: true, place: 1 }), 3)
  assert.equal(sceneryIndex({ islands: false, place: 2 }), 2)
})
test('draft export is allowlisted, denied by default and cannot authorize a write', () => {
  assert.deepEqual(
    permissions({
      schedule: 'yes',
      totals: false,
      availability: true,
      proposal: true,
      notes: true,
      token: 'secret',
    }),
    {
      availability: 'read',
      schedule: 'deny',
      totals: 'deny',
      proposal: 'ask',
    },
  )
  assert.ok(Object.values(permissions(null)).every((mode) => mode === 'deny'))
})
