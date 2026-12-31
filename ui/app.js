import { createHall, hallRoute } from './hall.js'
import { overdue, rescueDialog, reservePeak } from './rhythm.js'
import { createArchive } from './archive.js'
import { reportView } from './insights.js'
import { createCompanion } from './companion.js'
import { createPersonal, readPersonal, logFocus } from './personal.js'
import { createWeek } from './week.js'
import { instrument, drawTime, miniature } from './instruments.js'
import { atmosphere, celebrate, landscape } from './scenes.js'
import { createUniversity } from './university.js'
import {
  defaults,
  atTehran,
  minutes,
  clock as hm,
  validCampus,
  events,
  blockers,
  parseDateKey,
} from './campus.js'
import { toPersianDigits } from './uni/jalali.js'
const $ = (selector) => document.querySelector(selector)
const paths = {
  volume: 'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 5Q25 12 19 19',
  muted: 'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
  bell: 'M6 10a6 6 0 0 1 12 0q0 5 2 7H4q2-2 2-7M10 20q2 2 4 0M12 3V2',
  silent: 'M4 4L20 20M9 5a6 6 0 0 1 9 5v3M6 9q0 6-2 8h12M10 20q2 2 4 0',
  hall: 'M2 19h20M5 19v-4M19 19v-4M8 13h8M12 13v6M5 10a3 3 0 1 0 0-6 3 3 0 1 0 0 6M19 10a3 3 0 1 0 0-6 3 3 0 1 0 0 6M2 15v-1q0-2 3-2M22 15v-1q0-2-3-2',
  send: 'M22 2 2 10l8 4 4 8 8-20ZM10 14 22 2',
  leaf: 'M20 3Q5 3 5 13Q5 20 11 20Q21 20 20 3ZM3 22L15 9',
  pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  upload: 'M4 15v5h16v-5M12 16V3M6 9l6-6 6 6',
  pip: 'M3 18V5H21V10M10 13H22V21H10ZM5 7L8 10M5 10H8V7',
  lock: 'M5 11H19V21H5ZM8 11V7A4 4 0 1 1 16 7V11M12 15V17',
  flag: 'M5 21V4Q9 1 13 4T21 4V14Q17 17 13 14T5 14',
  pen: 'M3 21L8 20L21 7L17 3L4 16ZM14 6L18 10',
  photo:
    'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3M3 16L9 10L14 15L17 12L21 16M17 8A1 1 0 1 1 15 8A1 1 0 1 1 17 8',
  shrink: 'M4 9H9V4M15 4V9H20M4 15H9V20M15 20V15H20',
  ticket: 'M3 5H21V10A2 2 0 0 0 21 14V19H3V14A2 2 0 0 0 3 10ZM14 5V7M14 11V13M14 17V19',
  grid: 'M4 3H20Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 4 3M3 9H21M3 15H21M9 3V21M15 3V21',
  open: 'M12 4A8 8 0 1 0 20 12M12 8V12L15 14M18 2V8M15 5H21',
  campus: 'M2 9L12 4L22 9L12 14ZM6 11V17Q12 22 18 17V11M22 9V15',
  sync: 'M3 10A9 9 0 0 1 19 6L21 9M21 4V9H16M21 14A9 9 0 0 1 5 18L3 15M3 20V15H8',
  home: 'M3 10 12 3 21 10V19Q21 21 19 21H15V14H9V21H5Q3 21 3 19Z',
  plan: 'M6 5H18Q21 5 21 8V18Q21 21 18 21H6Q3 21 3 18V8Q3 5 6 5ZM8 3V7M16 3V7M3 10H21M8 15L11 18L16 13',
  library: 'M4 4V20M8 4V20M12 7V20M16 4L21 19',
  stats: 'M4 20V11M12 20V4M20 20V8',
  moon: 'M21 13A9 9 0 0 1 11 3 9.1 9.1 0 1 0 21 13Z',
  sun: 'M17 12A5 5 0 1 1 7 12 5 5 0 1 1 17 12M12 2V4M2 12H4M20 12H22M12 20V22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
  down: 'M6 9 12 15 18 9',
  prev: 'M9 6 15 12 9 18',
  next: 'M15 6 9 12 15 18',
  plus: 'M5 12H19M12 5V19',
  close: 'M6 6L18 18M18 6L6 18',
  search: 'M18 10.5A7.5 7.5 0 1 1 3 10.5 7.5 7.5 0 1 1 18 10.5M16 16L21 21',
  list: 'M3 6L5 8L8 4M3 16L5 18L8 14M12 6H21M12 16H21',
  timer: 'M20.5 14A8.5 8.5 0 1 1 3.5 14 8.5 8.5 0 1 1 20.5 14M12 14L15 10M9 2H15M12 2V5M20 5L18 7',
  clock: 'M21 12A9 9 0 1 1 3 12 9 9 0 1 1 21 12M12 7V12L15 14',
  play: 'M6 4.7Q6 3 7.5 4L19 11Q20.5 12 19 13L7.5 20Q6 21 6 19.3Z',
  pause: 'M6 5H9V19H6ZM15 5H18V19H15Z',
  reset: 'M3 4V10H9M3 10A9 9 0 1 1 4 16',
  settings:
    'M3 7H12M16 7H21M3 17H8M12 17H21M16 7A2 2 0 1 1 12 7 2 2 0 1 1 16 7M12 17A2 2 0 1 1 8 17 2 2 0 1 1 12 17',
  more: 'M5 12H5.1M12 12H12.1M19 12H19.1',
  check: 'M4 12L10 18L20 6',
  sigma: 'M19 7V4H5L13 12L5 20H19V17',
  graph:
    'M11 5A3 3 0 1 1 5 5 3 3 0 1 1 11 5M22 12A3 3 0 1 1 16 12 3 3 0 1 1 22 12M9 19A3 3 0 1 1 3 19 3 3 0 1 1 9 19M8 8L6 16M11 6L16 10M9 18L16 14',
  cube: 'M12 2 21 7V17L12 22 3 17V7ZM3 7 12 12 21 7M12 12V22',
  book: 'M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20',
  expand: 'M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15',
  coffee: 'M3 9H17V15Q17 20 12 20H8Q3 20 3 15ZM17 9H19A3 3 0 1 1 19 15H17M6 3V5M10 3V5M14 3V5',
}
function icon(name, size = 21) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${['play', 'pause'].includes(name) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${name === 'more' ? 3.5 : 1.85}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
}
const sources = [
  ['مبانی ریاضی', 'منطق، مجموعه‌ها و رابطه‌ها', 'mabani-study.html', 'sigma'],
  ['آزمایشگاه سه‌بعدی گراف', 'کاوش تعاملی رأس‌ها و یال‌ها', 'graph-3d-lab.html', 'graph'],
  ['گروه‌های دوری', 'مبانی جبر و تمرین با چرخ گروه', 'cyclic-groups.html', 'cube'],
  ['انواع گراف', 'تعریف، مثال و آزمون سه‌بعدی', 'graph-types-3d.html', 'graph'],
  ['معادله و قاعدهٔ حذف', 'حل معادله و جدول کیلی', 'group-equation.html', 'cube'],
  ['یال پل و دور', 'برهان خلف و آزمون نظریهٔ گراف', 'bridge-theorem.html', 'graph'],
  ['LEONIDA VI', 'بازی سه‌بعدی برای زنگ تفریح', 'leonida-vi/', 'coffee'],
]
const tabs = {
  home: 'خانه',
  plan: 'برنامه‌ریزی',
  campus: 'دانشگاه',
  timer: 'تمرکز',
  hall: 'هم‌میز',
  library: 'کتابخانه',
  stats: 'آمار مطالعه',
}
const titles = { ...tabs, profile: 'پروفایل من', week: 'برنامهٔ هفتگی' }
const storageKey = 'darsbarg-v1'
const fa = (n) => Number(n).toLocaleString('fa-IR', { useGrouping: false })
function dateText(d, options) {
  const date = new Date(d + 'T12:00')
  const format = (parts) => date.toLocaleDateString('fa-IR-u-ca-persian', parts)
  if (options) return format(options)
  return (
    format({ weekday: 'long' }) +
    '، ' +
    format({ day: 'numeric', month: 'long' }) +
    ' ' +
    format({ year: 'numeric' })
  )
}
const mini = document.body.classList.contains('mini')
const monthLabel = (d) => dateText(d, { month: 'long', year: 'numeric' })
const monthDay = (d) =>
  Number(new Date(d + 'T12:00').toLocaleDateString('en-u-ca-persian', { day: 'numeric' }))
function calendar(day) {
  const start = shift(day, 1 - monthDay(day))
  const offset = (new Date(start + 'T12:00').getDay() + 1) % 7
  let cells = ''
  for (let n = 0; n < 31; n++) {
    const d = shift(start, n)
    if (n > 0 && monthDay(d) === 1) break
    cells +=
      '<button data-act="select" data-id="' +
      d +
      '" aria-pressed="' +
      (d === selected) +
      '" aria-label="' +
      dateText(d) +
      '" class="' +
      (tasksOn(d).length || events(state.campus, d).length ? 'hasPlan' : '') +
      '">' +
      fa(n + 1) +
      '</button>'
  }
  modal(
    'انتخاب تاریخ',
    `<div class="stepper">${control('lastMonth', 'ماه قبل', 'prev', 20, shift(start, -1))}<strong>${monthLabel(day)}</strong>${control('nextMonth', 'ماه بعد', 'next', 20, shift(start, 31))}</div>
    <div class="month">${weekdays.map((w) => '<span>' + w[0] + '</span>').join('')}${'<i></i>'.repeat(offset)}${cells}</div>
    <button class="link" data-act="today">بازگشت به امروز</button>`,
  )
}
// Store local calendar dates as sortable keys. Format them in the Persian calendar.
function dayKey(date = new Date()) {
  return atTehran(date).day
}
function shift(d, n) {
  const date = new Date(d + 'T12:00Z')
  date.setUTCDate(date.getUTCDate() + n)
  return date.toISOString().slice(0, 10)
}
function week(d) {
  const start = shift(d, -((new Date(d + 'T12:00').getDay() + 1) % 7))
  return Array.from({ length: 7 }, (_, i) => shift(start, i))
}
function duration(min) {
  return min >= 60
    ? fa(Math.floor(min / 60)) + ' ساعت' + (min % 60 ? ' و ' + fa(min % 60) + ' دقیقه' : '')
    : fa(min) + ' دقیقه'
}
const safe = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
let today = dayKey(),
  selected = today,
  reportDay = today
let state = {
  campus: defaults(),
  name: 'امیرمهدی',
  dark: false,
  quiet: false,
  goal: 60,
  focus: 25,
  rest: 5,
  log: {},
  timer: null,
  tasks: [
    { id: 1, title: 'مرور منطق و مجموعه‌ها', source: 0, min: 45 },
    { id: 2, title: 'تمرین نظریهٔ گراف', source: 1, min: 30 },
    { id: 3, title: 'مطالعهٔ گروه‌های دوری', source: 2, min: 40 },
  ].map((t) => ({ ...t, day: today, suggested: true })),
}
readPersonal(state)
// If storage is unavailable or malformed, keep this session usable without overwriting it.
function readSaved(raw) {
  try {
    const value = JSON.parse(raw)
    value.campus ??= defaults()
    value.goal ??= 60
    if (!Number.isInteger(value.goal) || value.goal < 1 || value.goal > 720) return null
    if (!validCampus(value.campus)) return null
    if (
      !Array.isArray(value?.tasks) ||
      !value.tasks.every(
        (t) =>
          Number.isSafeInteger(t?.id) &&
          !t.kind &&
          !t.key &&
          (t.source == null || Number.isInteger(t.source)) &&
          typeof t.title === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(t.day) &&
          !!parseDateKey(t.day) &&
          (t.start == null ||
            t.start === '' ||
            (/^\d{2}:\d{2}$/.test(t.start) && minutes(t.start) + t.min <= 1440)) &&
          Number.isInteger(t.min) &&
          t.min > 0 &&
          t.min <= 720,
      ) ||
      !value.log ||
      typeof value.log !== 'object' ||
      Array.isArray(value.log) ||
      !Object.values(value.log).every((n) => Number.isSafeInteger(n) && n >= 0) ||
      typeof value.name !== 'string' ||
      !Number.isInteger(value.focus) ||
      !Number.isInteger(value.rest) ||
      value.focus < 1 ||
      value.focus > 120 ||
      value.rest < 1 ||
      value.rest > 60
    )
      return null
    if (
      value.timer?.groupMinutes &&
      (!Number.isInteger(value.timer.groupMinutes) ||
        value.timer.groupMinutes < 1 ||
        value.timer.groupMinutes > 120)
    )
      return null
    readPersonal(value)
    return value
  } catch {
    return null
  }
}
let temporary = false
try {
  const saved = localStorage.getItem(storageKey)
  if (saved) {
    const data = readSaved(saved)
    if (data) state = data
    else temporary = true
  } else {
    state.dark = localStorage.getItem('darsbarg-theme') === 'dark'
    localStorage.setItem(storageKey, JSON.stringify(state))
  }
} catch {
  temporary = true
}
function save() {
  if (temporary) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    temporary = true
    notify('دسترسی به حافظهٔ مرورگر ممکن نیست. تغییرها موقت‌اند.')
  }
}
const dialog = $('dialog')
const main = $('main')
const tasksOn = (d) => state.tasks.filter((t) => t.day === d)
const findTask = (id) => state.tasks.find((t) => t.id === Number(id))
const route = () =>
  hallRoute() ? 'hall' : Object.hasOwn(titles, location.hash.slice(1)) ? location.hash.slice(1) : 'home'
let timeout
function notify(text) {
  $('#notice').textContent = text
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('#notice').textContent = ''), 3600)
}
function control(action, label, symbol, size = 20, id = '') {
  return `<button type="button" data-act="${action}" data-id="${id}" title="${safe(label)}" aria-label="${safe(label)}">${icon(symbol, size)}</button>`
}
function heading(title, symbol) {
  return `<h2>${icon(symbol, 24)}${title}</h2>`
}
function hero() {
  const next = university.nextUp()
  const list = tasksOn(today)
  const remaining = list.filter((t) => !t.done)
  const line = !list.length
    ? 'اولین جلسهٔ مطالعهٔ امروزت رو بچین.'
    : !remaining.length
      ? 'همهٔ برنامه‌های امروزت رو انجام دادی!'
      : remaining.every((t) => t.suggested)
        ? `برای امروز ${fa(remaining.length)} پیشنهاد مطالعه داری.`
        : `امروز ${fa(remaining.length)} جلسهٔ دیگه برای مطالعه داری.`
  if (state.islands !== false) return personal.map(next, line)
  return `<div class="morning"><section class="hero place${state.place}">
    ${control('place', 'تغییر منظره', 'photo')}
    <svg class="airmail" viewBox="0 0 300 120" aria-hidden="true">
      <path d="M5 97C55 117 152 80 131 57S88 86 152 84Q200 83 248 35" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="6 7" stroke-linecap="round"/>
      <g class="plane"><path fill="#4271b6" d="M248 36l4 21 35-51z"/><path fill="#badfff" d="M252 57l6-16 29-35-39 30z"/><path fill="#fff" d="M219 29l68-23-39 30zM258 41l29-35-10 50z"/></g></svg>
    <p class="date">${icon('plan', 18)}${dateText(today)}</p>
    <h1>سلام، ${safe(state.name)}!<svg viewBox="0 0 56 54" aria-hidden="true"><g stroke="#ffae14" stroke-width="3.5" stroke-linecap="round"><path d="M28 3v6M10 9l5 5M3 27l6 1M10 46l5-5M28 51v-6M47 45l-5-4M53 27l-6 1M46 9l-4 5"/><circle cx="28" cy="27" r="12" fill="#ffcb42"/></g></svg></h1>
    <p class="upNext" data-base="${safe(line)}">${next ? safe(next) : line}</p>
    <div class="heroActions"><button class="primary" data-act="addToday">${icon('plus')}افزودن برنامه</button>
    <a href="#week">${icon('ticket')}جدول هفته</a></div>
  </section><div class="outlook">${personal.outlook()}</div></div>`
}
function tile(index) {
  const symbol = sources[index]?.[3] || 'book'
  return `<span class="tile ${symbol}">${icon(symbol, 25)}</span>`
}
function taskRow(t) {
  const conflict = t.start && blockers(t.day, state, t).length
  return `<div class="task${t.done ? ' done' : ''}">
    <button data-act="toggle" data-id="${t.id}" role="checkbox" aria-checked="${!!t.done}" aria-label="انجام ${safe(t.title)}"><span>${t.done ? icon('check', 16) : ''}</span></button>
    <button class="taskBody" data-act="details" data-id="${t.id}">
      <span class="taskMark">${icon(sources[t.source]?.[3] || 'book', 18)}</span>
      <span class="description"><strong>${safe(t.title)}</strong>
      <small>${t.start ? '<bdi dir="ltr">' + toPersianDigits(t.start) + ' – ' + toPersianDigits(minutes(t.start) + t.min === 1440 ? '24:00' : hm(minutes(t.start) + t.min)) + '</bdi>' : sources[t.source]?.[0] || 'مطالعهٔ شخصی'}<i></i>${icon('clock', 14)}${duration(t.min)}${conflict ? '<em class="warn">تداخل</em>' : ''}${t.priority ? ' · مهم' : ''}</small></span>
    </button>
    ${control('startTask', 'تمرکز روی ' + t.title, 'play', 15, t.id)}
    ${control('edit', 'ویرایش ' + t.title, 'more', 22, t.id)}
  </div>`
}
const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']
function rescueLink() {
  const count = overdue(state, atTehran()).length
  return `<button class="recovery" data-act="rescue" ${!count && route() !== 'plan' ? 'hidden' : ''}>${icon('reset', 18)}<b>نجات روز</b><span>${count ? fa(count) + ' کار عقب‌افتاده' : 'بررسی کارهای عقب‌افتاده'}</span>${icon('next', 15)}</button>`
}
function schedule() {
  const list = tasksOn(selected)
  const title = selected === today ? 'برنامهٔ امروز' : dateText(selected, { day: 'numeric', month: 'long' })
  return `<section class="panel schedule">
    <div class="sectionHead">${heading(title, 'list')}
      <div class="stepper">${control('prev', 'هفتهٔ قبل', 'prev')}
        <button data-act="date">${dateText(selected, { month: 'long', year: 'numeric' })}</button>
        ${control('next', 'هفتهٔ بعد', 'next')}
      </div>
    </div>
    <div class="week">${week(selected)
      .map(
        (
          d,
          i,
        ) => `<button data-act="select" data-id="${d}" aria-pressed="${d === selected}" aria-label="${dateText(d)}" class="${tasksOn(d).length || events(state.campus, d).length ? 'hasPlan' : ''}">
      <span>${weekdays[i]}</span><b>${dateText(d, { day: 'numeric' })}</b></button>`,
      )
      .join('')}</div>
    ${selected !== today ? '<button class="link" data-act="today">بازگشت به امروز</button>' : ''}
    ${route() === 'plan' && list.some((t) => t.suggested) ? '<small class="suggestion">جلسه‌های پیشنهادی با شروع یا ویرایش به برنامه‌ات اضافه می‌شن.</small>' : ''}
    ${selected === today ? rescueLink() : ''}
    ${university.agenda(selected, list)}
    <button class="addRow" data-act="add">${icon('plus', 19)}افزودن برنامه</button>
  </section>`
}
function lessonURL(path) {
  return mini ? path + '?mini' : path
}
function sourceRow(s, i) {
  return `<a class="source" href="${lessonURL(s[2])}">${tile(i)}<span class="description"><strong>${s[0]}</strong><small>${s[1]}</small></span>${icon('next', 18)}</a>`
}
const normalize = (s) => s.replaceAll('ي', 'ی').replaceAll('ك', 'ک').replace(/[\s‌]/g, '').toLowerCase()
function library() {
  return `<section class="libraryIntro">
    <h1>کتابخانهٔ من</h1>
    <label>${icon('search')}<input type="search" id="bookQuery" aria-label="جستجو در کتابخانه" placeholder="جستجو…"></label>
  </section>
  <a class="toHall" href="#hall">${icon('hall')}مطالعهٔ جمعی در هم‌میز ${icon('next', 16)}</a>
  <section class="books" aria-label="درس‌ها و زنگ تفریح">${sources.map(sourceRow).join('')}</section>
  <p class="empty" role="status" hidden>درسی با این عبارت پیدا نشد.</p>`
}
main.addEventListener('input', (e) => {
  if (e.target.id !== 'bookQuery') return
  const query = normalize(e.target.value)
  const books = main.querySelectorAll('.books .source')
  books.forEach((el) => {
    el.hidden = !normalize(el.textContent).includes(query)
  })
  $('.libraryPage .empty').hidden = !!$('.books .source:not([hidden])')
})
function shelf() {
  return `<section class="panel shelf"><div class="sectionHead">${heading('کتابخانه', 'library')}
  <a href="#library" class="link">مشاهده همه ${icon('next', 15)}</a></div>
  <div class="books">${sources.slice(0, 3).map(sourceRow).join('')}</div></section>`
}

// Use an absolute deadline so suspended WebViews and page reloads keep time.
function secondsLeft() {
  const t = state.timer
  return t?.end
    ? Math.max(0, Math.ceil((t.end - Date.now()) / 1000))
    : (t?.remaining ?? (t?.break ? state.rest : state.focus) * 60)
}
function clock(seconds = secondsLeft()) {
  return [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
}
function clockPaint() {
  const total = (state.timer?.break ? state.rest : state.timer?.groupMinutes || state.focus) * 60
  const seconds = secondsLeft()
  drawTime(clock(seconds), seconds, total)
}
let immersive = false
function timerPanel() {
  const t = state.timer
  const task = findTask(t?.id)
  const title = t?.break ? 'زمان استراحت' : 'زمان تمرکز'
  const transport = (act, symbol, label) =>
    `<button class="transportKey" data-act="${act}"><i>${icon(symbol, act === 'run' ? 27 : 21)}</i><span>${label}</span></button>`
  const run = transport('run', t?.end ? 'pause' : 'play', t?.end ? 'مکث' : t?.remaining ? 'ادامه' : 'شروع')
  const activeTask = task
    ? `<div class="activeTask">${safe(task.title)} ${sources[task.source] ? `<a class="link" href="${lessonURL(sources[task.source][2])}">باز کردن درس</a>` : ''}</div>`
    : ''
  const device = instrument(clock(), t?.break)
  const done = state.log[today] || 0
  const status = t?.end
    ? 'پایان در ساعت ' + toPersianDigits(atTehran(new Date(t.end)).time)
    : t?.remaining
      ? 'در حال مکث'
      : title
  const presets = t?.break ? [5, 10, 15] : [15, 25, 50]
  const length = t?.break ? state.rest : t?.groupMinutes || state.focus

  const tools = control('settings', 'تنظیم زمان', 'settings')
  const pop = `<button type="button" data-act="popClock">${icon('pip', 20)}<span>ساعت شناور</span></button>`
  const reset = transport('reset', 'reset', 'از نو')
  const goal = `<a class="dailyAim" href="#stats">${icon('stats', 16)} تمرکز امروز · ${fa(done)} از ${fa(state.goal)} دقیقه ${icon('next', 14)}</a>`
  const classes = `room${state.room} ${t?.break ? 'onBreak' : ''} ${t?.end ? 'ticking' : ''}`
  if (route() !== 'timer')
    return `<section class="deskClock ${classes}">
   <div class="compactScene">
     <a href="#timer" class="openRoom" title="اتاق تمرکز">${device}</a>
     <div class="compactButtons"><a href="#timer">${title}${icon('expand', 16)}</a><div>${run}${reset}</div></div>
   </div>${activeTask}<div class="deskFoot">${goal}<div class="clockActions">${pop}${tools}</div></div>
   </section>`
  const view =
    state.room === 2
      ? landscape() + '<img class="hillCat" src="ui/cat.webp" alt="">'
      : `<div class="windowView ${state.rain ? 'rain' : ''}" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="left:${(13 * i) % 56}%;bottom:${(7 * i) % 62}%;animation-delay:-${i * 1.7}s"></i>`).join('')}</div>`
  const controls = `<div class="deskButtons">${reset}${run}${transport('mode', t?.break ? 'timer' : 'coffee', (t?.break ? 'تمرکز' : 'استراحت') + ' · ' + fa(t?.break ? state.focus : state.rest) + ' دقیقه')}</div>`
  return `<section class="focusDesk ${classes}">
   <div class="interior">
     ${view}
     <div class="deskHead"><h1><i></i>${t?.break ? 'استراحت' : 'اتاق تمرکز'}</h1>
     <div>${pop}${control('immerse', immersive ? 'بازگشت' : 'نمای خلوت', immersive ? 'shrink' : 'expand')}${control('room', 'فضای تمرکز', 'photo')}${tools}</div></div>
     <div class="desktop">${device}</div>
   </div>
   <div class="dashboard">
     <div class="nowPlaying">
      <div class="reading">${activeTask || (!t?.break && !t?.end && !t?.remaining ? `<button data-act="pick">${icon('book', 18)}انتخاب مطالعه${icon('down', 15)}</button>` : `<b>${title}</b>`)}
       <small>${status === title ? fa(length) + ' دقیقه' : status}</small>
      </div>
      ${controls}
      <div class="soundGrille" aria-hidden="true"></div>
     </div>
     ${miniature(!t?.end && !t?.remaining, length, t?.break ? 60 : 120, fa)}
     <div class="deskFoot">
      ${
        !t?.end && !t?.remaining
          ? `<div class="lengths" role="group" aria-label="مدت نوبت">${presets
              .sort((a, b) => a - b)
              .map(
                (m) =>
                  `<button data-act="preset" data-id="${m}" aria-pressed="${length === m}">${fa(m)} دقیقه</button>`,
              )
              .join('')}</div>`
          : ''
      }
      ${goal}
     </div>
   </div>
  </section>`
}
// Preview while scrubbing, then commit once when released or adjusted by keyboard.
main.addEventListener('input', ({ target }) => {
  if (target.dataset.act !== 'distance') return
  const seconds = target.valueAsNumber * 60
  const label = fa(target.valueAsNumber) + ' دقیقه'
  target.setAttribute('aria-valuetext', label)
  $('.reading small').textContent = label
  $('.instrument time').textContent = clock(seconds)
  drawTime(clock(seconds), seconds, seconds)
})
main.addEventListener('change', ({ target }) => {
  if (target.dataset.act === 'distance') handle('preset', target.value)
})
let displayMinute
function updateClock() {
  const minute = Math.floor(Date.now() / 60000)
  if (displayMinute !== minute) {
    displayMinute = minute
    refreshOutlook()
  }
  const t = state.timer
  if (today !== dayKey()) {
    if (selected === today) selected = dayKey()
    if (reportDay === today) reportDay = dayKey()
    today = dayKey()
    render()
  }
  if (t?.end && t.end <= Date.now()) {
    if (!t.break) {
      logFocus(state)
      hall.completed(t)
    }
    state.timer = null
    save()
    render()
    companion.sync(60 * (t.break ? state.rest : t.groupMinutes || state.focus))
    if (!$('.reviewSlip')) notify(t.break ? 'استراحت تموم شد.' : 'زمان تمرکز تموم شد. وقت استراحته!')
  }
  const value = clock($('[data-act="distance"]')?.valueAsNumber * 60 || secondsLeft())
  if (state.timer?.end && $('.instrument time')?.textContent !== value) clockPaint()
  document.querySelectorAll('time').forEach((el) => {
    if (el.textContent !== value) el.textContent = value
  })
  hall.tick()
  companion.paint()
  const title = (state.timer?.end ? value + ' | ' : '') + titles[route()] + ' | درس‌برگ'
  if (document.title !== title) document.title = title
}
let botanical = false
function report() {
  return reportView(app, reportDay, personal.sessions, botanical)
}
const app = {
  week,
  control,
  handle,
  $,
  safe,
  icon,
  render,
  save,
  modal,
  notify,
  weekdays,
  fa,
  shift,
  duration,
  dateText,
  taskRow,
  readSaved,
  deskLesson(id) {
    const source = sources[findTask(id)?.source]
    return source ? lessonURL(source[2]) : ''
  },
  editTask: editor,
  get state() {
    return state
  },
  get selected() {
    return selected
  },
  get today() {
    return today
  },
  select(day) {
    selected = day
  },
  restore(plan) {
    state = plan
    selected = today
  },
}
const companion = createCompanion(app, { clock, secondsLeft, updateClock, findTask })
const archive = createArchive(app)
const personal = createPersonal(app, mini)
const university = createUniversity(app)
const weekly = createWeek(app)
const hall = createHall(app, personal.face, clock, (minutes, started) => {
  if (state.timer?.end || state.timer?.remaining || state.timer?.break) return
  state.timer = { groupMinutes: minutes, started, end: started + minutes * 60000, ...hall.assignment() }
  save()
  render()
})
function render() {
  weekly.beforeRender()
  const page = route()
  if (page !== 'timer') immersive = false
  document.body.classList.toggle('immersive', immersive)
  const active = document.activeElement
  const bookFilter = $('#bookQuery')?.value
  const restore = active?.closest('main') && active.dataset.act
  document.documentElement.classList.toggle('dark', state.dark)
  document.documentElement.classList.toggle('quiet', !!state.quiet)
  $('meta[name="theme-color"]').content = state.dark ? '#101827' : '#f6f8fc'
  $('nav').innerHTML = Object.entries(tabs)
    .map(
      ([key, label]) =>
        `<a href="#${key}" ${(page === 'week' ? 'plan' : page) === key ? 'aria-current="page"' : ''}>${icon(key)}${key === 'timer' && state.timer ? '<time dir="ltr">' + clock() + '</time>' : label}</a>`,
    )
    .join('')
  $('[data-act="theme"]').innerHTML = icon(state.dark ? 'sun' : 'moon')
  $('[data-act="search"]').innerHTML = icon('search')
  const profileButton = $('[data-act="profile"]')
  profileButton.innerHTML = personal.face(state.face)
  if (page === 'profile') profileButton.setAttribute('aria-current', 'page')
  else profileButton.removeAttribute('aria-current')
  const pages = {
    home: () =>
      `${hero()}${mini ? timerPanel() : ''}<div class="columns">${schedule()}<aside>${mini ? '' : timerPanel()}${university.tools()}${shelf()}</aside></div>`,
    library,
    hall: hall.view,
    campus: university.board,
    week: weekly.view,
    plan: () =>
      `<div class="columns">${schedule()}<aside>${timerPanel()}${university.tools()}${summary()}</aside></div>`,
    stats: report,
    profile: personal.profile,
    timer: () =>
      timerPanel() +
      `<a class="toHall" href="#hall">${icon('hall')}مطالعهٔ جمعی در هم‌میز ${icon('next', 16)}</a>` +
      personal.sessions(),
  }
  main.className = `wrap ${page}Page`
  main.innerHTML = (temporary ? '<p>حافظهٔ مرورگر در دسترس نیست. تغییرها موقت‌اند.</p>' : '') + pages[page]()
  hall.attach(page === 'hall')
  weekly.afterRender()
  archive.attach(reportDay)
  atmosphere($('.hero,.libraryIntro'))
  clockPaint()
  companion.sync()
  if (page === 'library' && bookFilter) {
    $('#bookQuery').value = bookFilter
    $('#bookQuery').dispatchEvent(new Event('input', { bubbles: true }))
    if (active.id === 'bookQuery') $('#bookQuery').focus({ preventScroll: true })
  }
  if (!mini && state.timer && page !== 'timer' && page !== 'hall')
    main.insertAdjacentHTML(
      'beforeend',
      `<a class="floating" href="#timer">${icon('timer', 17)}<time dir="ltr">${clock()}</time></a>`,
    )
  if (active?.closest('nav')) $('nav [aria-current]')?.focus({ preventScroll: true })
  if (restore)
    main
      .querySelector(`[data-act="${restore}"]${active.dataset.id ? `[data-id="${active.dataset.id}"]` : ''}`)
      ?.focus({ preventScroll: true })
}
function summary() {
  const list = tasksOn(selected).filter((t) => !t.suggested)
  const done = list.filter((t) => t.done)
  const total = list.reduce((sum, t) => sum + t.min, 0)
  const remaining = total - done.reduce((sum, t) => sum + t.min, 0)
  return `<section class="panel summary"><div class="sectionHead"><h2>جمع‌بندی روز</h2><b>${fa(done.length)} از ${fa(list.length)} کار</b></div>
   ${
     total
       ? `<div class="progressLedger" aria-hidden="true">${list.map((t) => `<i style="flex:${t.min}" class="${t.done ? 'complete' : ''}"></i>`).join('')}</div>
   <div class="ledgerLine"><span>برنامهٔ مطالعه</span><b>${duration(total)}</b></div>
   <div class="ledgerLine"><span>کارهای باقی‌مانده</span><b>${duration(remaining)}</b></div>`
       : '<p>هنوز مطالعه‌ای برای این روز ثبت نکردی.</p>'
   }</section>`
}
function modal(title, body, submit, action = 'ذخیره') {
  dialog.innerHTML = `<div class="sectionHead"><h2 id="dialog-title">${title}</h2>${control('close', 'بستن', 'close')}</div>
    ${submit ? `<form>${body}<button class="primary">${action}</button></form>` : body}`
  if (submit)
    $('dialog form').onsubmit = (e) => {
      e.preventDefault()
      if (submit(Object.fromEntries(new FormData(e.target))) === false) return
      dialog.close()
      save()
      render()
    }
  if (!dialog.open) dialog.showModal()
  else dialog.querySelector('[autofocus],button')?.focus()
}
function editor(t) {
  const date = t.day
  modal(
    t.id ? 'ویرایش برنامه' : 'افزودن برنامه',
    `
    <label>عنوان مطالعه<input name="title" autofocus required pattern=".*\\S.*" maxlength="80" placeholder="مثلاً حل تمرین فصل دوم" value="${safe(t.title || '')}"></label>
    <label>منبع مطالعه<select name="source"><option value="-1">مطالعهٔ شخصی</option>${sources
      .slice(0, 6)
      .map(([title], i) => `<option value="${i}" ${i === t.source ? 'selected' : ''}>${title}</option>`)
      .join('')}</select></label>
    <label>مدت مطالعه (دقیقه)<input type="number" min="1" max="720" required name="min" value="${t.min || 30}"></label>
    <div class="duo"><label>شروع اختیاری<input name="start" type="time" value="${safe(t.start || '')}"></label>
    <label>اولویت<select name="priority"><option value="0">عادی</option><option value="1" ${t.priority ? 'selected' : ''}>مهم</option></select></label></div>
    <small>برای زمان‌بندی با «چیدن روز»، شروع رو خالی بذار.${t.before ? ' پایان قبل از ' + safe(t.before) : ''}</small>
    <fieldset><legend>تاریخ مطالعه</legend><div class="stepper">${control('before', 'روز قبل', 'prev')}<output data-date="${date}">${dateText(date)}</output>${control('after', 'روز بعد', 'next')}</div></fieldset>
    ${t.id ? `<button type="button" class="danger" data-act="remove" data-id="${t.id}">حذف برنامه</button>` : ''}`,
    (data) => {
      const day = $('output').dataset.date
      if (data.start && minutes(data.start) + Number(data.min) > 1440)
        return university.invalid('پایان مطالعه باید در همین روز باشه.')
      const clash = data.start && blockers(day, state, { ...t, start: data.start, min: +data.min })
      if (clash.length)
        return university.invalid(
          'تداخل با ' + clash[0].title + ' در ساعت ' + clash[0].start + '؛ ساعت رو تغییر بده یا خالی بذار.',
        )
      const updated = {
        ...t,
        start: data.start,
        priority: Number(data.priority),
        before: day === t.day ? t.before : undefined,
        id: t.id || Date.now(),
        title: data.title.trim(),
        source: +data.source,
        min: +data.min,
        day,
        suggested: false,
      }
      if (t.id) Object.assign(t, updated)
      else {
        state.tasks = state.tasks.filter((item) => item.day !== day || !item.suggested)
        state.tasks.push(updated)
      }
      selected = day
      notify('برنامه ذخیره شد.')
    },
    'ذخیره برنامه',
  )
  if (!t.id) updateSuggestionHint(date)
}
function updateSuggestionHint(day) {
  $('dialog .hint')?.remove()
  if (tasksOn(day).some((x) => x.suggested))
    $('dialog form .primary').insertAdjacentHTML(
      'beforebegin',
      '<small class="hint">با ثبت برنامه، پیشنهادهای استفاده‌نشدهٔ این روز کنار می‌رن.</small>',
    )
}
function details(t) {
  modal(
    'جزئیات برنامه',
    `<h3>${safe(t.title)}</h3>
    <p>${dateText(t.day)} · ${t.start ? toPersianDigits(t.start) + ' · ' : ''}${duration(t.min)}</p>
    ${sources[t.source] ? sourceRow(sources[t.source], t.source) : ''}
    <div class="actions"><button class="primary" data-act="startTask" data-id="${t.id}">${icon('play', 15)}شروع تمرکز</button>
    <button data-act="edit" data-id="${t.id}">ویرایش</button></div>`,
  )
}
function search() {
  modal(
    'جستجو',
    `<input aria-label="عبارت جستجو" type="search" autofocus placeholder="جستجو در برنامه‌ها و کتابخانه"><div class="results"></div>`,
  )
  const input = $('dialog input')
  input.oninput = () => {
    const query = normalize(input.value)
    $('.results').innerHTML =
      state.tasks
        .filter((t) => normalize(t.title).includes(query))
        .map(
          (t) =>
            `<button class="source" data-act="details" data-id="${t.id}">${tile(t.source)}<span class="description"><strong>${safe(t.title)}</strong><small>${dateText(t.day)}</small></span></button>`,
        )
        .join('') +
        sources
          .map((s, i) => (normalize(s.slice(0, 2).join(' ')).includes(query) ? sourceRow(s, i) : ''))
          .join('') || '<p>نتیجه‌ای پیدا نشد.</p>'
  }
  input.oninput()
}
function settings() {
  modal(
    'تنظیم زمان‌سنج',
    `
  <label>تمرکز (دقیقه)<input type="number" name="focus" required min="1" max="120" value="${state.focus}"></label>
  <label>استراحت (دقیقه)<input type="number" name="rest" required min="1" max="60" value="${state.rest}"></label>
  ${companion.prefs()}
  ${state.timer ? '<p>با تغییر مدت، زمان‌سنج فعلی از نو تنظیم می‌شه.</p>' : ''}`,
    (data) => {
      if (state.focus !== +data.focus || state.rest !== +data.rest) state.timer = null
      state.focus = +data.focus
      state.rest = +data.rest
      companion.setAuto(data.autoClock)
    },
  )
}
function timerAction(action, t) {
  const current = state.timer
  const rest = action === 'mode' ? !current?.break : !!current?.break
  const remaining = (rest ? state.rest : state.focus) * 60
  if (action === 'run') {
    if (current?.end) {
      const now = Date.now()
      if (current.started && now > current.started)
        current.spans = [...(current.spans || []), [current.started, Math.min(current.end, now)]].slice(-119)
      current.remaining = Math.max(1, Math.ceil((current.end - now) / 1000))
      delete current.end
    } else {
      const started = Date.now()
      const goal = route() === 'hall' && !rest && !current?.remaining ? hall.assignment() : {}
      state.timer = { ...current, ...goal, started, end: started + (current?.remaining || remaining) * 1000 }
    }
  } else if (action === 'startTask') {
    t.suggested = false
    const started = Date.now()
    state.timer = { id: t.id, started, end: started + state.focus * 60000 }
    location.hash = 'timer'
  } else state.timer = rest ? { break: true } : null
}
function handle(action, id) {
  if (action.startsWith('h-')) return hall.handle(action.slice(2), id)
  if (action.startsWith('u-')) return university.handle(action.slice(2), id)
  const t = findTask(id)
  const step = action === 'prev' ? -7 : 7
  switch (action) {
    case 'close':
      return dialog.close()
    case 'rescue':
      return rescueDialog(app)
    case 'reservePeak':
      return reservePeak(app)
    case 'popClock':
      return companion.toggle()
    case 'profile':
      location.hash = 'profile'
      return
    case 'favoriteSeat':
      return modal(
        'صندلی دلخواه',
        `<label>اول این میز رو نشون بده<select name="favorite"><option value="">بدون ترجیح</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${state.favoriteSeat === i + 1 ? 'selected' : ''}>صندلی ${fa(i + 1)}</option>`).join('')}</select></label><p>صندلی رزرو نمی‌شه. اگه پر باشه، اولین جای خالی رو پیشنهاد می‌دیم.</p>`,
        ({ favorite }) => {
          if (favorite) state.favoriteSeat = +favorite
          else delete state.favoriteSeat
        },
      )
    case 'journalStyle':
      state.journalStyle = state.journalStyle === 'train' ? 'observatory' : 'train'
      break
    case 'turnPage': {
      const book = $('.travelBook')
      const flipped = book.classList.toggle('reverse')
      book.querySelector('.turnPage').setAttribute('aria-pressed', String(flipped))
      return
    }
    case 'stamp':
      return personal.stamp(+id)
    case 'editProfile':
      return personal.edit()
    case 'place':
    case 'room':
      return personal.scenery(action === 'room')
    case 'openWindow':
      return personal.openWindow()
    case 'historyDay':
      reportDay = id
      location.hash = 'stats'
      return
    case 'immerse':
      immersive = !immersive
      render()
      window.scrollTo(0, 0)
      return
    case 'pick': {
      const waiting = tasksOn(today).filter((task) => !task.done)
      return modal(
        'شروع تمرکز · ' + duration(state.focus),
        `<div class="pickList">${waiting.map((task) => `<button data-act="startTask" data-id="${task.id}">${tile(task.source)}<strong>${safe(task.title)}</strong>${icon('play', 15)}</button>`).join('')}
        <button data-act="run">${icon('timer')}تمرکز آزاد ${icon('play', 15)}</button>
        <button class="link" data-act="addToday">${icon('plus')}مطالعهٔ جدید</button></div>`,
      )
    }
    case 'search':
      return search()
    case 'theme':
      state.dark = !state.dark
      break
    case 'spin':
      return archive.spin(+id)
    case 'jacket':
      return archive.jacket()
    case 'unbind':
      return archive.turn()
    case 'plot':
      botanical = !botanical
      return render()
    case 'inspect':
      if (id === reportDay && $('.cabinet')) return archive.turn()
      reportDay = id
      break
    case 'seeDay':
      selected = reportDay
      location.hash = 'plan'
      return
    case 'thisWeek':
      reportDay = today
      break
    case 'goal':
      return modal(
        'هدف تمرکز روزانه',
        `<label>دقیقه در روز<input name="goal" type="number" autofocus min="1" max="720" value="${state.goal}" required></label>
        <p>وقتی به هدف روز می‌رسی، کتاب اون روز روبان طلایی می‌گیره و گیاه همون روز توی باغچه گل می‌ده. تغییر هدف، همهٔ هفته‌ها رو با معیار تازه نشون می‌ده.</p>`,
        (data) => {
          state.goal = Number(data.goal)
        },
      )
    case 'preset':
      if (state.timer?.end || state.timer?.remaining) return
      if (state.timer?.break) state.rest = +id
      else state.focus = +id
      break
    case 'settings':
      return settings()
    case 'prev':
    case 'next':
      if (route() === 'stats') reportDay = shift(reportDay, step)
      else selected = shift(selected, step)
      break
    case 'select':
      selected = id
      break
    case 'today':
      selected = today
      break
    case 'date':
      return calendar(selected)
    case 'lastMonth':
    case 'nextMonth':
      return calendar(id)
    case 'addToday':
      return editor({ day: today })
    case 'add':
      return editor({ day: selected })
    case 'details':
      return details(t)
    case 'edit':
      return editor(t)
    case 'before':
    case 'after': {
      const output = $('output')
      output.dataset.date = shift(output.dataset.date, action === 'before' ? -1 : 1)
      output.textContent = dateText(output.dataset.date)
      if (!$('dialog .danger')) updateSuggestionHint(output.dataset.date)
      return
    }
    case 'remove':
      return modal(
        'حذف برنامه',
        `<p>«${safe(t.title)}» حذف بشه؟</p>`,
        () => {
          state.tasks = state.tasks.filter((item) => item !== t)
          if (state.timer?.id === t.id) delete state.timer.id
        },
        'حذف',
      )
    case 'toggle':
      t.done = !t.done
      t.suggested = false
      break
    case 'run':
    case 'reset':
    case 'mode':
    case 'startTask':
      if (action !== 'run' && (state.timer?.end || state.timer?.remaining)) {
        return modal(
          'تغییر زمان‌سنج',
          '<p>زمان این نوبت کامل نشده و در آمار ثبت نمی‌شه. از نو شروع می‌کنی؟</p>',
          () => timerAction(action, t),
          'شروع دوباره',
        )
      }
      timerAction(action, t)
      break
    default:
      return
  }
  dialog.close()
  save()
  render()
  if (action === 'toggle' && t.done) celebrate($(`[data-act="toggle"][data-id="${id}"]`))
}
document.addEventListener('click', (e) => {
  if (e.target.closest('a[href="#stats"]')) reportDay = today
  const button = e.target.closest('[data-act]')
  if (button?.dataset.act.startsWith('w-'))
    weekly.handle(button.dataset.act.slice(2), button.dataset.id || '', button, e)
  else if (button) handle(button.dataset.act, button.dataset.id)
  else if (e.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
  }
})
// Horizontal swipes on the week strip keep vertical page scrolling native.
let touch
main.addEventListener(
  'touchstart',
  (e) => {
    const deck = e.target.closest('.week,.travelBook')
    touch = deck && e.touches.length === 1 ? { deck, x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  },
  { passive: true },
)
main.addEventListener(
  'touchend',
  (e) => {
    if (!touch) return
    const dx = e.changedTouches[0].clientX - touch.x
    const dy = e.changedTouches[0].clientY - touch.y
    const deck = touch.deck
    touch = null
    if (!deck.isConnected) return
    if (deck.classList.contains('travelBook')) {
      if (Math.abs(dx) > 55 && Math.abs(dy) < 40 && deck.querySelector('.turnPage').offsetWidth)
        handle('turnPage')
      return
    }
    if (Math.abs(dx) > 60 && Math.abs(dy) < 35) handle(dx > 0 ? 'next' : 'prev')
  },
  { passive: true },
)
document.addEventListener('keydown', (e) => {
  if ($('.viewing') && !dialog.open) {
    if (e.key === 'Escape') archive.jacket(false)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') archive.spin(e.key === 'ArrowRight' ? -1 : 1)
  }
  if (e.key === 'Escape' && $('.unbound') && !dialog.open) archive.turn()
  if (e.key === 'Escape' && immersive && !dialog.open) handle('immerse')
})
window.addEventListener('hashchange', () => {
  dialog.close()
  render()
  if (!state.quiet && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    main.animate(
      [
        { opacity: 0.65, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 215, easing: 'ease-out' },
    )
  main.focus({ preventScroll: true })
  window.scrollTo(0, 0)
})
window.addEventListener('pageshow', () => {
  if (temporary) return
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved && saved !== JSON.stringify(state)) {
      const data = readSaved(saved)
      if (data) state = data
      else temporary = true
      render()
    }
  } catch {
    temporary = true
  }
  updateClock()
})
window.addEventListener('storage', (e) => {
  if (e.key === storageKey && e.newValue) {
    const next = readSaved(e.newValue)
    if (!next) {
      temporary = true
      render()
      return
    }
    // Keep an unsaved edit when another tab only toggles the theme or finishes a timer.
    if (
      JSON.stringify(next.tasks) !== JSON.stringify(state.tasks) ||
      JSON.stringify(next.campus) !== JSON.stringify(state.campus)
    )
      dialog.close()
    else {
      next.tasks = state.tasks
      next.campus = state.campus
    }
    state = next
    render()
  }
})
render()
updateClock()
setInterval(updateClock, 500)
university.refresh()
university.reminders()
setInterval(() => {
  if (!document.hidden) university.refresh()
}, 90000)
setInterval(() => {
  university.reminders()
  weekly.tick()
  const ribbon = $('.dayRibbon')
  if (ribbon) ribbon.innerHTML = university.dayRibbon(selected)
  const line = $('.upNext')
  if (line) line.textContent = university.nextUp() || line.dataset.base
}, 30000)
function refreshOutlook() {
  const recovery = $('.recovery')
  if (recovery && recovery !== document.activeElement) recovery.outerHTML = rescueLink()
  if (route() === 'campus' && !dialog.open && !document.hidden) {
    const fresh = document.createElement('template')
    fresh.innerHTML = university.board()
    for (const selector of ['.campusCopy', '.dueSoon']) {
      const old = $(selector)
      const next = fresh.content.querySelector(selector)
      if (old && !old.contains(document.activeElement) && !old.isEqualNode(next)) {
        if (next) old.replaceWith(next)
        else old.remove()
      }
    }
  }
  const local = $('.portClock')
  if (local) local.textContent = toPersianDigits(atTehran().time)
  const strip = $('.outlook')
  if (!strip) return
  const act = strip.contains(document.activeElement) ? document.activeElement : null
  strip.innerHTML = strip.classList.contains('opportunity') ? personal.opportunity() : personal.outlook()
  if (act) strip.querySelector(act.tagName)?.focus({ preventScroll: true })
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateClock()
    university.refresh()
    university.reminders()
    weekly.tick()
  }
})

const lessonRequest = new URLSearchParams(location.search).get('lesson')
if (route() === 'plan' && /^[0-5]$/.test(lessonRequest)) {
  const source = Number(lessonRequest)
  history.replaceState(null, '', location.pathname + '#plan')
  editor({ day: selected, source, title: sources[source][0] })
}
