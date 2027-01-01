import { atTehran, clock, minutes, events, busy } from './campus.js'
import { toPersianDigits as digits } from './uni/jalali.js'
import { studyWindow, sceneryIndex } from './personal.js'

// A running session takes precedence. Avoid suggesting a fresh full round
// across a scheduled event, even when the next task has no fixed time.
export function nextMove(state, now) {
  const { day, time } = now
  const minute = minutes(time)
  const timer = state.timer
  if (timer?.end || timer?.remaining || timer?.break) {
    return {
      kind: 'timer',
      title: timer.break
        ? 'استراحت'
        : state.tasks.find((t) => t.id === timer.id)?.title || timer.studyGoal || 'تمرکز آزاد',
    }
  }
  const tasks = state.tasks.filter((t) => t.day === day && !t.done)
  const fixed = events(state.campus, day).filter((t) => t.mark !== 'cancel' && !t.done)
  const rows = [...fixed, ...tasks.filter((t) => t.start)]
    .filter((t) => minutes(t.start) + Math.max(1, t.min) > minute)
    .sort((a, b) => a.start.localeCompare(b.start))
  const current = rows.filter((t) => t.start <= time)
  const next = current.find((t) => t.kind) || rows[0]
  const finish = minute + state.focus
  if (current.length) {
    if (next.kind) return { kind: 'event', item: next }
    if (
      finish <= minutes(next.start) + next.min &&
      !rows.some((t) => t !== next && minutes(t.start) < finish + state.campus.gap)
    )
      return { kind: 'study', item: next }
    return { kind: 'task', item: next }
  }
  const waiting = tasks
    .filter((t) => !t.start && t.min >= state.focus && (!t.before || minutes(t.before) >= finish))
    .sort(
      (a, b) => Number(!!a.suggested) - Number(!!b.suggested) || Number(!!b.priority) - Number(!!a.priority),
    )
  const gap = state.campus.gap
  if (
    waiting.length &&
    time >= state.campus.start &&
    finish <= minutes(state.campus.end) &&
    (!next || finish + gap <= minutes(next.start)) &&
    !busy(day, state).some((t) => t.to + gap > minute && t.from < finish + gap)
  )
    return { kind: 'study', item: waiting[0] }
  if (next) return { kind: next.kind ? 'event' : 'task', item: next }
  return { kind: 'plan' }
}
// Keep the weekly heads-up in the quiet state, including days after the
// current calendar week. Do not offer to start tomorrow's task today.
function comingUp(api, now) {
  for (let i = 1; i <= 7; i++) {
    const day = api.shift(now.day, i)
    const rows = [...events(api.state.campus, day), ...api.state.tasks.filter((t) => t.day === day)]
    const next = rows
      .filter((t) => !t.done && t.start && t.mark !== 'cancel')
      .sort((a, b) => a.start.localeCompare(b.start))[0]
    if (next) {
      const date = i === 1 ? 'فردا' : api.dateText(day, { weekday: 'long', day: 'numeric', month: 'long' })
      return date + '، ' + digits(next.start) + ' · ' + next.title
    }
  }
}
function recommendation(api, now) {
  const { state: s, safe, fa, icon } = api
  const { kind, item: t, title } = nextMove(s, now)
  const action = (act, label, symbol, id = '') =>
    `<button data-act="${act}" data-id="${id}">${icon(symbol, 18)}${label}</button>`
  const when = t?.start ? (t.start <= now.time ? 'الان' : digits(t.start)) : ''
  let line, primary
  if (kind === 'timer') {
    line = (s.timer.end ? 'در جریان' : s.timer.remaining ? 'مکث' : 'آمادهٔ شروع') + ' · ' + title
    primary = '<a href="#timer">' + icon('timer', 18) + 'بازگشت به زمان‌سنج</a>'
  } else if (kind === 'study') {
    line = (when || (t.suggested ? 'پیشنهاد امروز' : 'نوبت بعدی')) + ' · ' + t.title
    primary = action('startTask', 'شروع ' + fa(s.focus) + ' دقیقه تمرکز', 'play', t.id)
  } else if (kind === 'task' || kind === 'event') {
    line = when + ' · ' + t.title
    primary =
      kind === 'event'
        ? action('u-info', 'جزئیات دانشگاه', 'campus', t.index + '|' + now.day)
        : action('details', 'دیدن برنامه', 'book', t.id)
  } else {
    const left = s.goal - (s.log[now.day] || 0)
    const available = studyWindow(s, now.day, now)
    line =
      comingUp(api, now) ||
      (left <= 0
        ? 'به هدف مطالعهٔ امروز رسیدی.'
        : available
          ? api.duration(left) + ' تا هدف امروزت مونده.'
          : 'بازهٔ آزادی برای امروز نمونده.')
    primary = available
      ? action('addToday', 'افزودن برنامه', 'plus')
      : action('openWindow', 'برنامه‌ریزی فردا', 'plan')
  }
  return `<p title="${safe(line)}">${safe(line)}</p><div class="voyageActions">${primary}
  ${kind === 'plan' ? '<a href="#week">' + icon('grid', 17) + 'جدول هفته</a>' : action('addToday', 'افزودن برنامه', 'plus')}</div>`
}
export function bearings(api, now = atTehran()) {
  const { state: s, today, fa, icon } = api
  const value = s.log[today] || 0
  const percent = Math.min(100, Math.floor((100 * value) / s.goal))
  const slot = studyWindow(s, today, now)
  const dial = `<svg viewBox="-30 -30 60 60" width="56" height="56" aria-hidden="true">
    <g fill="none" stroke-linecap="round" transform="rotate(-90)">
      <circle r="26" stroke="#bedbff44" stroke-width="3"/>
      <circle r="26" pathLength="100" stroke-dasharray="${percent} 100" stroke="#ffcf7f" stroke-width="3.5"/>
      ${Array.from({ length: 24 }, (_, i) => `<path stroke="#cfb885" d="M20 0h${i % 6 ? 1 : 3}" transform="rotate(${i * 15})"/>`).join('')}
    </g><g transform="rotate(${25 + percent * 3.6})"><path d="M0 -19L6 0H-6Z" fill="#ffcf7f"/><path d="M0 19L6 0H-6Z" fill="#e6f4fc"/>
    <circle r="3" fill="#0d2237"/></g></svg>`
  return `<a href="#stats" title="${fa(percent)}٪ از هدف روزانه">${dial}<span>تمرکز امروز<b>${fa(value)} از ${fa(s.goal)} دقیقه</b></span></a>
  <button data-act="openWindow">${icon('open', 22)}<span>${slot ? 'فرصت مطالعه' : 'برنامهٔ فردا'}<b>${slot ? '<bdi dir="ltr">' + digits(clock(slot[0]) + ' – ' + clock(slot[1])) + '</bdi>' : 'انتخاب زمان'}</b></span>${icon('next', 16)}</button>
  <div class="ports">${[
    ['timer', 'تمرکز'],
    ['campus', 'دانشگاه'],
    ['library', 'کتابخانه'],
  ]
    .map(([key, label]) => `<a class="${key}Pin" href="#${key}">${icon(key, 19)}${label}</a>`)
    .join('')}</div>`
}
export function flight(api) {
  const { state, today, dateText, control, safe, icon } = api
  const now = atTehran()
  const done = state.log[today] || 0
  const lamps = Math.min(10, Math.floor((10 * done) / state.goal))
  const toNext = Math.ceil((state.goal * (lamps + 1)) / 10) - done
  return `<section class="skyPort voyage">
   <div class="hero panorama place${sceneryIndex(state)}">
    <div class="nightSky" aria-hidden="true">${[
      [20, 29],
      [27, 17],
      [36, 12],
      [62, 23],
      [78, 12],
      [55, 58],
      [13, 64],
      [30, 75],
      [58, 9],
    ]
      .map(([x, y], i) => `<i style="left:${x}%;top:${y}%;animation-delay:-${i * 1.35}s"></i>`)
      .join('')}</div>
    <div class="shipyard"><div class="aerostat" role="group" aria-label="کشتی هوایی، هر پنجرهٔ روشن برابر یک‌دهم هدف امروز">
      <button type="button" hidden aria-expanded="false" aria-label="نمای نزدیک کشتی" title="نمای نزدیک کشتی">${icon('cube', 18)}${icon('shrink', 18)}</button>
    </div>${control('place', 'تغییر منظره', 'photo')}</div>
    <div class="inspection" hidden>
      <div class="rudder"><button aria-label="چرخش به راست">${icon('prev', 19)}</button>
        <span>برای چرخاندن بکش</span><button aria-label="چرخش به چپ">${icon('next', 19)}</button></div>
      <div class="lampLog"><b>${api.fa(lamps)} پنجره از ۱۰ پنجره روشنه</b><span>${lamps === 10 ? 'امروز به هدفت رسیدی.' : api.duration(toNext) + ' تمرکز تا چراغ بعدی'}</span></div>
    </div>
    <div class="briefing">
      <div class="daymark">${icon('plan', 17)}${dateText(today)}<bdi title="ساعت تهران">${digits(now.time)}</bdi></div>
      <h1 class="${state.name.length > 11 ? 'longGreeting' : ''}">سلام، <bdi>${safe(state.name)}</bdi>!</h1>
      <div class="nextMove">${recommendation(api, now)}</div>
    </div>
   </div>
   <div class="bearings">${bearings(api, now)}</div></section>`
}
let ship
export async function fly(api) {
  const host = api.$('.aerostat')
  if (!host) {
    ship?.dispose()
    ship = null
    return
  }
  const progress = Math.min(1, (api.state.log[api.today] || 0) / api.state.goal)
  if (ship && !ship.lost()) {
    ship.attach(host, progress)
    return
  }
  try {
    const { launch } = await import('./airship.js')
    if (host.isConnected) ship = launch(host, progress)
  } catch {
    // The prerendered hull and every navigation target work without WebGL.
    host.classList.remove('flying')
  }
}
export function updateFlight(api) {
  const stamp = api.$('.daymark bdi')
  if (!stamp) return
  const now = atTehran()
  stamp.textContent = digits(now.time)
  for (const [selector, view] of [
    ['.nextMove', recommendation],
    ['.bearings', bearings],
  ]) {
    const el = api.$(selector)
    if (!el.contains(document.activeElement)) el.innerHTML = view(api, now)
  }
}
