import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, markKey } from '../ui/campus.js'
import { semester } from '../ui/academy.js'
import * as bindery from '../ui/bindery.js'
import { dayBooks } from '../ui/archive.js'
import { weeklyInsights } from '../ui/insights.js'
import { streaks } from '../ui/personal.js'

const shift = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
const days = Array.from({ length: 7 }, (_, i) => shift('2026-03-21', i))
const today = days[2]
test('journal streak includes yesterday until the next day starts and ignores gaps', () => {
  const log = Object.fromEntries([0, 1, 3, 4, 5].map((i) => [days[i], 20]))
  assert.deepEqual(streaks({ log }, today, shift), { current: 2, best: 2, days: 2, minutes: 40 })
  assert.equal(streaks({ log }, days[6], shift).best, 3)
  assert.equal(streaks({ log }, shift(days[6], 1), shift).current, 0)
  assert.equal(streaks({ log: {} }, today, shift).current, 0)
})
test('weekly report matches elapsed weekdays and preserves unattributed daily minutes', () => {
  const log = { [today]: 65, [days[0]]: 20, [shift(today, -7)]: 35, [shift(today, -6)]: 90 }
  const sessions = [
    { title: 'جبر', min: 20, end: Date.parse(days[1] + 'T20:40:00Z') },
    { title: 'جبر', min: 35, end: Date.parse(today + 'T15:00:00Z') },
  ]
  const { total, previous, subjects, hits } = weeklyInsights({ goal: 60, log, sessions }, days, today, shift)
  assert.equal(total, 85)
  assert.equal(previous, 35)
  assert.equal(hits, 1)
  assert.deepEqual(subjects, [
    ['جبر', 55],
    ['بدون جزئیات نوبت', 30],
  ])
})
test('semester projection excludes cancelled or hidden classes and prioritizes the in-progress meeting', () => {
  const c = { ...defaults(), anchor: days[0], from: days[0], until: days[6] }
  const course = { key: 'manual:a', kind: 'class', day: 2, type: 'normal', start: '09:00', min: 60 }
  const items = [
    course,
    { ...course, key: 'manual:b', type: 'odd', start: '10:00' },
    { ...course, key: 'manual:c', type: 'even' },
    { ...course, day: 3, hidden: true },
    { ...course, key: 'manual:d', day: 4 },
  ]
  const project = (time) => semester(c, items, days, { day: today, time }, shift)
  assert.equal(project('09:25').next.start, '09:00')
  assert.equal(project('10:00').next.start, '10:00')
  assert.equal(project('10:05').byDay.flat().length, 3)
  c.marks[markKey(items[1], today)] = 'cancel'
  assert.equal(project('10:10').next.date, days[4])
  assert.equal(project('10:10').byDay.flat().length, 2)
  c.until = days[3]
  assert.equal(project('10:10').next, undefined)
})
test('upcoming university deadlines skip past, submitted and undated work', () => {
  const due = { kind: 'due', date: today, start: '10:00', min: 0 }
  const items = [
    { ...due, date: days[3] },
    due,
    { ...due, date: '' },
    { ...due, done: true },
    { ...due, start: '09:30' },
  ]
  const { upcoming } = semester(defaults(), items, days, { day: today, time: '10:00' }, shift)
  assert.deepEqual(
    upcoming.map((e) => e.date),
    [today, days[3]],
  )
})
test('book heights share one scale and a planned task is never credited as focus', () => {
  const state = {
    log: { [today]: 60, [days[0]]: 120 },
    goal: 60,
    tasks: [
      { day: days[4], title: 'مرور', start: '10:30', min: 35 },
      { day: days[4], suggested: true, min: 5 },
    ],
    sessions: [{ title: 'جبر', min: 60, end: Date.parse(days[1] + 'T21:20:00Z') }],
  }
  const books = dayBooks(
    { state, week: () => days, weekdays: days, today, fa: String, dateText: String, duration: String },
    today,
  )
  assert.equal(books.length, 7)
  assert.ok(books[0].height > books[2].height && books[2].height > books[1].height)
  assert.equal(books[2].met, true)
  assert.deepEqual(books[2].entries, [['جبر', '60']])
  assert.equal(books[4].value, 0)
  assert.equal(books[4].planned, true)
  assert.deepEqual(books[4].entries, [['مرور', '۱۰:۳۰ · 35']])
})

test('the shelf meshes build with the local Three.js bundle and have finite coordinates', () => {
  for (const build of Object.values(bindery)) {
    const geometry = build()
    const { position, normal, uv } = geometry.attributes
    assert.equal(position.count, normal.count)
    assert.equal(position.count, uv.count)
    for (const attribute of [position, normal, uv]) assert.ok(attribute.array.every(Number.isFinite))
    geometry.dispose()
  }
})
