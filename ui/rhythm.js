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
export function gapsFor(state, day, now) {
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
const interval = (h) => hourLabel(h) + ' – ' + hourLabel(h + 1)
const amount = (v, api) => (v > 0 && v < 1 ? 'کمتر از یک دقیقه' : api.duration(Math.round(v)))

// Midnight at the foot, noon at the zenith. Each petal starts at the same
// radius, with its length proportional to credited minutes in this hour.
function astrolabe(totals, hour, selected, api) {
  const max = Math.max(1, ...totals)
  const dial = totals
    .map((v, i) => {
      const len = (40 * v) / max
      const angle = (i - 12) * 15
      const r = 151
      return `<g transform="rotate(${angle})">
      <path d="M-9 -87Q-10 -119 0 -132Q10 -119 9 -87Q0 -83 -9 -87Z" fill="#214052" stroke="#7da8ad66" stroke-width=".8"/>
      <path d="M0 -128V-89M-5 -106L0 -98L5 -106" stroke="#66959977" fill="none"/>
      ${v ? `<path d="M-8 -87L-8 -${87 + len * 0.68}Q-7 -${91 + len * 0.85} 0 -${92 + len}Q7 -${91 + len * 0.85} 8 -${87 + len * 0.68}L8 -87Z" fill="url(#${i === hour ? 'honey' : 'jade'})"/>` : ''}
      <path d="M0 -135v-4M-9 -136v-1M9 -136v-1" stroke="#ddbe83"/>
      <text y="-${r}" transform="translate(0 -${r}) rotate(${-angle}) translate(0 ${r})" dy="5" text-anchor="middle" fill="${i === hour ? '#ffd688' : '#d7e9ed'}" font-size="13" font-weight="650">${api.fa(i)}</text>
    </g>`
    })
    .join('')
  return `<div class="dialSide"><div class="timeWheel" role="slider" tabindex="0" aria-label="ساعت شروع به وقت تهران" aria-valuemin="0" aria-valuemax="23" aria-valuenow="${selected}" aria-valuetext="${interval(selected)}، ${amount(totals[selected], api)}">
  <svg viewBox="-170 -170 340 340" aria-hidden="true">
  <defs>
    <linearGradient id="honey"><stop stop-color="#d69038"/><stop offset=".55" stop-color="#fff0b5"/><stop offset="1" stop-color="#feb74d"/></linearGradient>
    <linearGradient id="jade"><stop stop-color="#329b93"/><stop offset=".6" stop-color="#98f3d7"/><stop offset="1" stop-color="#37bbb2"/></linearGradient>
    <radialGradient id="nocturne"><stop stop-color="#173c50"/><stop offset=".78" stop-color="#081e2b"/><stop offset="1" stop-color="#0a2437"/></radialGradient>
  </defs>
  <circle r="166" fill="url(#nocturne)" stroke="url(#honey)" stroke-width="2"/>
  <circle r="162" fill="none" stroke="#cba873" stroke-dasharray="1 3.24" stroke-width="2"/>
  <g stroke="#dfb579" fill="none"><circle r="141" stroke-width=".65"/><circle r="83"/><circle r="79" stroke-dasharray="1.7 3.47" stroke-width="3"/><circle r="74" stroke-width=".65"/></g>
  ${dial}
  <g class="hand" transform="rotate(${(selected - 12) * 15})">
    <circle cy="-151" r="11.5" fill="#ffe3a6" fill-opacity=".14" stroke="#ffda93" stroke-width="1.6"/>
    <path d="M-7 -77L0 -91L7 -77Z" fill="#ffdd8a" stroke="#152437"/>
  </g>
  <g transform="translate(0 -41)" fill="#fed487" class="daySun">
   ${Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5})" d="M-1.5 -12L0 -${i % 2 ? 16 : 20}L1.5 -12Z"/>`).join('')}
   <circle r="10"/>
  </g>
  <path class="nightMoon" fill="#ffdf9d" d="M7 -55A15 15 0 1 0 17 -36A13 13 0 0 1 7 -55M14 -55l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
  <path stroke="#bc996b" d="M-36 12H36M-18 47H18"/><path fill="#fadb9b" d="M-5 47L0 44L5 47L0 50Z"/>
  </svg>
  <div aria-hidden="true" class="dialValue"><bdi dir="ltr">${interval(selected)}</bdi><span>${amount(totals[selected], api)}</span></div>
  </div>
  <div class="dialSteps">${api.control('earlierHour', 'یک ساعت قبل', 'prev', 18)}<span>ساعت رو روی صفحه انتخاب کن</span>${api.control('laterHour', 'یک ساعت بعد', 'next', 18)}</div></div>`
}
export function rhythmView(api) {
  const { hour, days, totals, repeat } = goldenHour(api.state.sessions)
  const peak = hour !== null
  const selected =
    hour ?? (days ? totals.indexOf(Math.max(...totals)) : Math.floor(minutes(atTehran().time) / 60))
  const caption = peak ? '<bdi dir="ltr">' + interval(hour) + '</bdi>' : 'ساعت طلایی مطالعه'
  const text = peak
    ? amount(totals[hour], api) + ' تمرکز در این بازه، طی ' + api.fa(repeat) + ' روز.'
    : days >= 3
      ? 'پُرترین ساعتت هنوز در دو روز تکرار نشده.'
      : days
        ? 'برای شناخت الگوی تمرکزت، ' + api.fa(3 - days) + ' روز دیگه هم مطالعه کن.'
        : 'اولین نوبت تمرکزت رو کامل کن تا زمانش روی این ساعت ثبت بشه.'
  return `<section class="rhythm ${selected < 6 || selected >= 18 ? 'nocturnal' : ''}">
  <div class="celestial">
  <div class="ephemeris">
   <h2>${peak ? 'ساعت طلایی مطالعه' : 'الگوی تمرکز'} <span>به وقت تهران</span></h2>
   <strong>${caption}</strong>
   <p>${text}</p>
   ${peak ? `<button class="reserve" data-act="reservePeak">${api.icon('open', 19)}پیدا کردن وقت آزاد در این ساعت</button>` : `<div class="requirements"><span>${api.icon(days >= 3 ? 'check' : 'plan', 17)}${api.fa(Math.min(3, days))} از ۳ روز مطالعه</span><span>${api.icon(repeat >= 2 ? 'check' : 'clock', 17)}${api.fa(Math.min(2, repeat))} از ۲ روز در یک ساعت</span></div><a class="reserve" href="#timer">${api.icon('timer', 18)}رفتن به اتاق تمرکز</a>`}
   <div class="colorKey"><i></i>تمرکز در هر ساعت${peak ? '<i></i>بیشترین زمان' : ''}</div>
  </div>${astrolabe(totals, hour, selected, api)}</div>
  <details><summary>روش محاسبه و جزئیات</summary>
  <p>این ساعت از ۶۰ نوبت کامل اخیر به دست میاد و با تغییر هفته عوض نمی‌شه. بعد از سه روز مطالعه، اگه پُرترین ساعت در دو روز یا بیشتر تکرار شده باشه، به رنگ طلایی درمیاد. طول هر پره متناسب با زمان تمرکزه. زمان نوبت‌های قدیمی از روی پایان و مدت تخمین زده می‌شه. این نمودار میزان یادگیری رو نمی‌سنجه.</p>
  ${totals.map((v, i) => (v ? `<div><bdi dir="ltr">${interval(i)}</bdi><span>${amount(v, api)}</span></div>` : '')).join('')}</details></section>`
}
export function connectDial(api) {
  const wheel = api.$('.timeWheel')
  if (!wheel) return
  const { totals } = goldenHour(api.state.sessions)
  let h = Number(wheel.getAttribute('aria-valuenow'))
  function select(hour) {
    h = (hour + 24) % 24
    const text = amount(totals[h], api)
    wheel.setAttribute('aria-valuenow', h)
    wheel.setAttribute('aria-valuetext', interval(h) + '، ' + text)
    wheel.closest('.rhythm').classList.toggle('nocturnal', h < 6 || h >= 18)
    wheel.querySelector('.hand').setAttribute('transform', `rotate(${(h - 12) * 15})`)
    wheel.querySelector('bdi').textContent = interval(h)
    wheel.querySelector('span').textContent = text
  }
  wheel.onkeydown = (e) => {
    const actions = {
      Home: 0,
      End: 23,
      ArrowUp: h + 1,
      ArrowDown: h - 1,
      ArrowRight: h + 1,
      ArrowLeft: h - 1,
    }
    if (!Object.hasOwn(actions, e.key)) return
    e.preventDefault()
    select(actions[e.key])
  }
  function point(e) {
    const b = wheel.getBoundingClientRect()
    const x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    if (Math.hypot(x, y) < b.width * 0.21) return
    select(Math.round((Math.atan2(x, -y) * 12) / Math.PI) + 12)
  }
  wheel.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    wheel.setPointerCapture(e.pointerId)
    point(e)
  }
  wheel.onpointermove = (e) => {
    if (wheel.hasPointerCapture(e.pointerId)) point(e)
  }
  for (const [act, dir] of [
    ['earlierHour', -1],
    ['laterHour', 1],
  ]) {
    api.$('[data-act=' + act + ']').onclick = () => {
      select(h + dir)
      wheel.focus({ preventScroll: true })
    }
  }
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
