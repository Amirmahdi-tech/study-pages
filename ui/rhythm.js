import { atTehran, clock, fit, minutes } from './campus.js'
import { toPersianDigits as digits } from './uni/jalali.js'

const minute = 60000
// Split active time at Tehran hour boundaries. A legacy session only
// supplies its end and net duration. Never infer sessions from daily sums.
export function goldenHour(sessions) {
  const totals = Array(24).fill(0)
  const dates = new Set()
  const days = totals.map(() => new Set())
  for (const s of sessions.slice(-60)) {
    let remaining = s.min * minute
    const ranges = Array.isArray(s.spans) ? s.spans.slice(-120) : []
    let until = s.end
    for (const pair of [...ranges.reverse(), null]) {
      if (!remaining) break
      if (
        pair &&
        (!Array.isArray(pair) ||
          !pair.every(Number.isSafeInteger) ||
          pair.length !== 2 ||
          pair[0] < 1 ||
          pair[1] > until ||
          pair[0] >= pair[1])
      )
        continue
      const end = pair ? pair[1] : until
      let start = Math.max(end - remaining, pair ? pair[0] : 0)
      until = start
      remaining -= end - start
      while (start < end) {
        const { day, time } = atTehran(new Date(start))
        const hour = Math.floor(minutes(time) / 60)
        const span = Math.min(end - start, (60 - (minutes(time) % 60)) * minute - (start % minute))
        totals[hour] += span
        dates.add(day)
        days[hour].add(day)
        start += span
      }
    }
  }
  const best = totals.reduce(
    (winner, n, h) =>
      n > totals[winner] || (n === totals[winner] && days[h].size > days[winner].size) ? h : winner,
    0,
  )
  return {
    totals: totals.map((n) => n / minute),
    days: dates.size,
    hour: dates.size >= 3 && days[best].size >= 2 ? best : null,
    repeat: days[best].size,
  }
}

export const overdue = (state, now) =>
  state.tasks.filter(
    (t) =>
      !t.done &&
      !t.suggested &&
      t.id !== state.timer?.id &&
      (t.day < now.day || (t.day === now.day && t.start && minutes(t.start) + t.min <= minutes(now.time))),
  )
const due = (t) =>
  typeof t.deadline === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t.deadline)
    ? t.deadline
    : t.before
      ? t.day + 'T' + t.before
      : ''
const order = (a, b) =>
  (due(a) || 'z').localeCompare(due(b) || 'z') ||
  Number(!!b.priority) - Number(!!a.priority) ||
  a.day.localeCompare(b.day) ||
  b.min - a.min
function gapsFor(state, day, now) {
  const free = fit(state, day, now).free
  const t = state.timer
  if (!t?.end) return free
  const until = atTehran(new Date(t.end + 59999))
  if (until.day < day) return free
  const cutoff = until.day > day ? 1440 : minutes(until.time) + state.campus.gap
  return free.map(([a, b]) => [Math.max(a, cutoff), b]).filter(([a, b]) => a < b)
}
// Keep scheduled work fixed. Within the earliest possible day prefer a
// start in the most studied hour when doing so won't fragment a tight gap.
export function rescue(state, now, days, selected) {
  const candidates = overdue(state, now)
    .filter((t) => !selected || selected.has(t.id))
    .sort(order)
  const { hour } = goldenHour(state.sessions)
  const preferred = place(state, now, days, candidates, hour)
  if (hour === null || (!preferred.missed.length && preferred.moves.every((m) => m.day === now.day)))
    return preferred
  // Compare the peak-hour layout with a tightly packed one. Don't strand
  // a higher-priority task or postpone it just to match a previous habit.
  const packed = place(state, now, days, candidates, null)
  const dateMap = (plan) => new Map(plan.moves.map((m) => [m.id, m.day]))
  const first = dateMap(preferred),
    second = dateMap(packed)
  for (const t of candidates) {
    const a = first.get(t.id) || 'z',
      b = second.get(t.id) || 'z'
    if (a !== b) return a < b ? preferred : packed
  }
  return preferred
}
function place(state, now, days, candidates, hour) {
  const slots = days.map((day) => ({ day, free: gapsFor(state, day, now) }))
  const moves = [],
    missed = []
  for (const task of candidates) {
    const limit = due(task)
    let move
    for (const { day, free } of slots) {
      if (limit && day > limit.slice(0, 10)) break
      const end = limit && day === limit.slice(0, 10) ? minutes(limit.slice(11)) : 1440
      const options = free
        .flatMap(([a, b], index) => {
          const last = Math.min(b, end) - task.min
          if (!Number.isFinite(last) || a > last) return []
          const prime = hour !== null && a < (hour + 1) * 60 && hour * 60 <= last
          const from = prime ? Math.max(a, hour * 60) : a
          return [{ index, from, prime, slack: last - a }]
        })
        .sort((a, b) => Number(b.prime) - Number(a.prime) || a.slack - b.slack || a.from - b.from)
      if (!options.length) continue
      const { index, from, prime } = options[0]
      const [a, b] = free[index]
      const gap = state.campus.gap
      free.splice(
        index,
        1,
        ...[
          [a, from - gap],
          [from + task.min + gap, b],
        ].filter(([l, r]) => r > l),
      )
      move = { id: task.id, day, start: clock(from), prime }
      moves.push(move)
      break
    }
    if (!move) missed.push(task.id)
  }
  return { moves, missed }
}

const hourLabel = (h) => digits(String(h).padStart(2, '0') + ':00')
// The long pointer marks the strongest hour on a 24-hour dial. Noon is
// at the top, midnight at the foot. Without history there is no pointer.
function sundial(hour) {
  const ticks = Array.from(
    { length: 48 },
    (_, i) => `<path transform="rotate(${i * 7.5})" d="M0 -44v${i % 6 === 0 ? 8 : i % 2 ? 3 : 5}"/>`,
  ).join('')
  const sun = Array.from(
    { length: 16 },
    (_, i) => `<path transform="rotate(${i * 22.5})" d="M-2 -13Q0 -18 0 -27Q1 -17 2 -13Z"/>`,
  ).join('')
  return `<svg class="gnomon" viewBox="-50 -50 100 100" aria-hidden="true">
 <g fill="none" stroke="currentColor" stroke-width="1.2"><circle r="48"/><circle r="33"/>${ticks}</g>
 <g fill="currentColor">${sun}<circle r="10"/></g>
 ${hour === null ? '' : `<g transform="rotate(${(hour - 12) * 15})"><path fill="var(--ink)" d="M0 -46L3 2 0 15 -3 2Z"/><circle r="4" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/></g>`}
 </svg>`
}
export function rhythmView(api) {
  const { hour, days, totals, repeat } = goldenHour(api.state.sessions)
  const max = Math.max(...totals, 1)
  const peak = hour !== null
  const caption = peak
    ? '<bdi dir="ltr">' + hourLabel(hour) + ' – ' + hourLabel(hour + 1) + '</bdi>'
    : 'در حال شناخت ریتم تو'
  return `<section class="panel rhythm">
 <div class="sunHeader"><div><h2>ساعت طلایی مطالعه</h2><strong>${caption}</strong></div>${sundial(hour)}</div>
 <div class="hourBars" dir="ltr" aria-hidden="true">${totals.map((v, i) => `<i style="height:${Math.max(4, (100 * v) / max)}%" class="${i === hour ? 'peak' : v ? 'ink' : ''}"></i>`).join('')}</div>
 <div class="hourTicks" dir="ltr">${[0, 6, 12, 18, 24].map((h) => '<span>' + api.fa(h) + '</span>').join('')}</div>
 <p>${peak ? api.duration(Math.round(totals[hour])) + ' تمرکز در این بازه، طی ' + api.fa(repeat) + ' روز.' : 'برای پیدا کردن این ساعت، حداقل سه روز مطالعه و تکرار یک ساعت در دو روز لازمه. تا حالا ' + api.fa(days) + ' روز ثبت شده.'}</p>
 <details><summary>روش محاسبه و جزئیات</summary><p>از ۶۰ نوبت کامل اخیر، ساعتی رو پیدا می‌کنیم که بیشترین دقیقهٔ تمرکز رو داشته. این عدد میزان یادگیری رو نمی‌سنجه. زمان نوبت‌های قدیمی از روی پایان و مدت تخمین زده می‌شه.</p>
 ${totals.map((v, i) => (v ? `<div><bdi dir="ltr">${hourLabel(i)} – ${hourLabel(i + 1)}</bdi><span>${api.duration(Math.round(v))}</span></div>` : '')).join('')}</details>
 ${peak ? '<button class="link" data-act="reservePeak">پیشنهاد وقت آزاد در این ساعت ' + api.icon('next', 16) + '</button>' : ''}</section>`
}
export function reservePeak(api) {
  const { hour } = goldenHour(api.state.sessions)
  if (hour === null) return
  const now = atTehran()
  for (let i = 0; i < 7; i++) {
    const day = api.shift(now.day, i)
    for (const [a, b] of gapsFor(api.state, day, now)) {
      const from = Math.max(a, hour * 60)
      if (from < (hour + 1) * 60 && from + api.state.focus <= b)
        return api.editTask({ day, start: clock(from), min: api.state.focus })
    }
  }
  api.notify('تا هفت روز آینده در این ساعت برای یک نوبت کامل جا نیست.')
}

export function rescueDialog(api) {
  const { state, fa, safe, dateText, shift, modal, notify, $ } = api
  const now = atTehran()
  const list = overdue(state, now).sort(order)
  if (!list.length)
    return modal('نجات روز', '<p>کاری از روزهای قبل یا بازه‌های تمام‌شدهٔ امروز باقی نمونده.</p>')
  const label = (d) => (d === now.day ? 'امروز' : dateText(d, { day: 'numeric', month: 'long' }))
  let signature
  function preview() {
    const selected = new Set([...form.querySelectorAll('[name=move]:checked')].map((input) => +input.value))
    const days = Array.from({ length: form.elements.more.checked ? 3 : 1 }, (_, i) => shift(now.day, i))
    const result = rescue(api.state, atTehran(), days, selected)
    signature = JSON.stringify(result)
    const placements = new Map(result.moves.map((m) => [m.id, m]))
    for (const row of form.querySelectorAll('.rescueItem')) {
      const id = +row.querySelector('input').value
      const slot = placements.get(id)
      row.querySelector('output').textContent = slot
        ? label(slot.day) + '، ' + digits(slot.start) + (slot.prime ? ' · ساعت طلایی' : '')
        : selected.has(id)
          ? 'زمان مناسب پیدا نشد'
          : 'بدون تغییر'
    }
    form.querySelector('.primary').disabled = !result.moves.length
    form.querySelector('.rescueCount').textContent =
      fa(result.moves.length) +
      ' جابه‌جایی' +
      (result.missed.length ? ' · ' + fa(result.missed.length) + ' مورد بدون جای خالی' : '')
    return result
  }
  modal(
    'نجات روز',
    `<p>فقط کارهای انتخابی جابه‌جا می‌شن. کلاس‌ها و برنامه‌های بعدی سر جاشون می‌مونن.</p>
 <label class="checkline"><input name="more" type="checkbox">اگه امروز جا نشد، دو روز بعد رو هم ببین</label>
 ${list.map((t) => `<label class="rescueItem"><input type="checkbox" name="move" value="${t.id}" checked><span><b>${safe(t.title)}</b><small>${label(t.day)} ${t.start ? digits(t.start) : ''} · ${api.duration(t.min)}${t.priority ? ' · مهم' : ''}</small></span><output></output></label>`).join('')}
 <strong class="rescueCount" aria-live="polite"></strong>`,
    () => {
      const previous = signature
      const { moves } = preview()
      if (now.day !== atTehran().day) {
        rescueDialog(api)
        return false
      }
      if (previous !== signature || !moves.length) {
        notify('زمان‌ها تغییر کردن. دوباره بررسی کن.')
        return false
      }
      for (const { id, day, start } of moves)
        Object.assign(
          api.state.tasks.find((t) => t.id === id),
          { day, start },
        )
      api.select(moves[0].day)
      notify(fa(moves.length) + ' برنامه جابه‌جا شد.')
    },
    'ثبت جابه‌جایی‌ها',
  )
  const form = $('dialog form')
  form.onchange = preview
  preview()
}
