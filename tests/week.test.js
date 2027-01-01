import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults } from '../ui/campus.js'
import { layoutDay, timetable } from '../ui/week.js'

const days = Array.from({ length: 7 }, (_, i) => '2026-03-' + (21 + i))
const now = { day: days[0], time: '07:50' }
const event = (start, min) => ({ start, min, day: days[0] })
const plan = () => ({ campus: defaults(), tasks: [] })

test('overlapping appointments and nearby reminders remain individually accessible', () => {
  const items = [event('09:30', 60), event('09:15', 0), event('10:30', 30), event('08:00', 90)]
  const layout = layoutDay(items)
  assert.deepEqual(
    layout.map((g) => [g.top, g.bottom, g.items.length]),
    [
      [480, 630, 3],
      [630, 660, 1],
    ],
  )
  assert.deepEqual(
    layout[0].items.map((t) => t.start),
    ['08:00', '09:15', '09:30'],
  )
  assert.equal(items[0].start, '09:30')
})

test('whole days include the edges of the clock and do not manufacture time for notes', () => {
  const state = plan()
  state.tasks = [event('00:00', 5), event('23:59', 1), event('', 25)]
  state.campus.items = [
    {
      key: 'manual:alert',
      origin: 'manual',
      date: days[1],
      start: '09:00',
      kind: 'note',
      min: 0,
      title: 'ثبت‌نام',
    },
  ]
  const data = timetable(state, days, now)
  assert.equal(data.begin, 0)
  assert.equal(data.end, 1440)
  assert.equal(data.columns[0].unscheduled.length, 1)
  assert.equal(data.columns[0].groups.at(-1).bottom, 1440)
  assert.equal(data.columns[1].groups.length, 1)
  assert.deepEqual(data.columns[1].free, [[480, 1260]])
})

test('alternating classes, canceled occurrences and elapsed time match the planner', () => {
  const state = plan()
  state.campus.anchor = days[0]
  state.campus.items = [
    {
      kind: 'class',
      key: 'manual:1',
      origin: 'manual',
      day: 0,
      type: 'odd',
      start: '09:00',
      min: 90,
      title: 'کلاس',
    },
  ]
  const day = () => timetable(state, days, { ...now, time: '08:10' }).columns[0]
  assert.deepEqual(day().free, [
    [491, 530],
    [640, 1260],
  ])
  state.campus.marks['manual:1|' + days[0]] = 'cancel'
  assert.equal(day().groups[0].items[0].mark, 'cancel')
  assert.deepEqual(day().free, [[491, 1260]])
  state.campus.parity = 'even'
  assert.equal(day().groups.length, 0)
  assert.deepEqual(timetable(state, days, { day: days[1], time: '14:27' }).columns[0].free, [])
})
