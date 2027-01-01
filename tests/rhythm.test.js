import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults } from '../ui/campus.js'
import { goldenHour, rescue, overdue } from '../ui/rhythm.js'

const yesterday = '2026-03-20',
  today = '2026-03-21',
  tomorrow = '2026-03-22'
const now = { day: today, time: '10:00' }
const plan = () => ({ tasks: [], sessions: [], campus: defaults() })
const stamp = (t) => Date.parse(today + 'T' + t + ':00+03:30')
const task = (id, props = {}) => ({ day: yesterday, id, start: '08:00', min: 40, ...props })

test('golden hour splits nights and omits paused minutes', () => {
  const spans = [
    [stamp('09:40'), stamp('09:55')],
    [stamp('14:55'), stamp('15:05')],
  ]
  const { totals, hour } = goldenHour([
    { end: stamp('15:05'), min: 25, spans },
    { end: stamp('00:05'), min: 15 },
  ])
  assert.equal(totals[9], 15)
  assert.equal(totals[14], 5)
  assert.equal(totals[15], 5)
  assert.equal(totals[23], 10)
  assert.equal(totals[0], 5)
  assert.equal(
    totals.reduce((a, b) => a + b),
    40,
  )
  assert.equal(hour, null)
})
test('historical hour requires multiple study days with a repeated peak', () => {
  const recent = [1, 2, 3].map((n) => ({ end: stamp('14:50') - 86400000 * n, min: 40 }))
  assert.equal(goldenHour(recent.slice(1)).hour, null)
  assert.equal(goldenHour(recent).hour, 14)
  const p = plan()
  p.sessions = recent
  p.tasks = [task(1), task(2, { priority: 1 })]
  const { moves } = rescue(p, now, [today])
  assert.equal(moves[0].id, 2)
  assert.equal(moves[0].start, '14:00')
  assert.notEqual(moves[1].start, '14:00')
})
test('rescue skips active, unfinished current time slots, completed work, and suggestions', () => {
  const p = plan()
  p.timer = { id: 1 }
  p.tasks = [
    task(1),
    task(2, { done: true }),
    task(3, { suggested: true }),
    task(4, { day: today, start: '09:45' }),
    task(5, { day: today, start: '09:20' }),
    task(6, { day: today, start: '' }),
  ]
  assert.deepEqual(
    overdue(p, now).map((t) => t.id),
    [5],
  )
})
test('rescue respects class gaps, future work, hard deadlines and explicit selection without mutation', () => {
  const p = plan()
  p.campus.end = '13:00'
  p.campus.items = [
    { title: 'کلاس', key: 'manual:a', kind: 'class', day: 0, type: 'normal', start: '10:30', min: 60 },
  ]
  p.tasks = [
    task(1),
    task(2, { day: today, start: '12:30', min: 30 }),
    task(3, { before: '09:00' }),
    task(4, { deadline: today + 'T11:00' }),
    task(5),
    task(6),
  ]
  const original = structuredClone(p)
  const { moves, missed } = rescue(p, now, [today, tomorrow], new Set([1, 3, 4, 5]))
  assert.deepEqual(missed, [3, 4])
  assert.deepEqual(
    moves.map((m) => [m.day, m.start]),
    [
      [today, '11:40'],
      [tomorrow, '08:00'],
    ],
  )
  assert.deepEqual(p, original)
  assert.equal(rescue(p, now, [today]).moves.length, 1)
})
test('a peak-hour start gives way when it would leave a second task behind', () => {
  const p = plan()
  p.sessions = [1, 2, 3].map((n) => ({ end: stamp('14:50') - 86400000 * n, min: 30 }))
  p.campus.start = '13:30'
  p.campus.end = '15:00'
  p.tasks = [task(1), task(2)]
  assert.deepEqual(
    rescue(p, now, [today]).moves.map((m) => m.start),
    ['13:30', '14:20'],
  )
})
