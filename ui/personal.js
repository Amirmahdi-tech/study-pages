import { atTehran, fit, clock, parseDateKey } from './campus.js'
import { toPersianDigits } from './uni/jalali.js'

const faces = ['دانشجو', 'گربه', 'دختر دانشجو', 'پسر دانشجو', 'جغد']
const places = ['کنار دریا', 'دانشگاه', 'دریاچه']
const rooms = ['کوپهٔ قطار', 'شب مهتابی', 'کوهستان']

// Old plans predate these optional fields. Never interpolate arbitrary image URLs.
export function readPersonal(data) {
  for (const [key, options] of Object.entries({ face: faces, place: places, room: rooms })) {
    if (!Number.isInteger(data[key]) || !options[data[key]]) data[key] = 0
  }
  for (const key of ['major', 'intention']) if (typeof data[key] !== 'string') data[key] = ''
  data.sessions = Array.isArray(data.sessions)
    ? data.sessions
        .filter(
          (s) =>
            Number.isSafeInteger(s?.end) &&
            s.end > 0 &&
            s.end < 8640000000000000 &&
            Number.isInteger(s.min) &&
            s.min > 0 &&
            s.min <= 120 &&
            typeof s.title === 'string',
        )
        .slice(-60)
    : []
}
export function logFocus(state) {
  const { id, end } = state.timer
  const title = state.tasks.find((t) => t.id === id)?.title || 'تمرکز آزاد'
  state.sessions = [...(state.sessions || []), { title, end, min: state.focus }].slice(-60)
  const date = atTehran(new Date(end)).day
  state.log[date] = (state.log[date] || 0) + state.focus
}

const milestones = [1, 3, 7, 14, 30, 60]
export function stamps(state, today) {
  const dates = Object.keys(state.log)
    .filter((d) => state.log[d] > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today && parseDateKey(d))
    .sort()
  return milestones.map((days) => ({ days, date: dates[days - 1], left: Math.max(0, days - dates.length) }))
}
export function studyWindow(s, day, now = atTehran()) {
  const { free } = fit(s, day, now)
  return free.find(([a, b]) => b - a >= s.focus) || free[0]
}

export function createPersonal(api, mini) {
  const { safe, fa, icon, control, modal, shift, dateText, duration } = api
  const face = (i) => `<span class="portrait f${i}" aria-hidden="true"></span>`
  const choices = (name, labels, selected) =>
    `<div class="swatches ${name}">${labels.map((label, i) => `<label><input type="radio" name="${name}" value="${i}" ${selected === i ? 'checked' : ''} aria-label="${label}">${name === 'face' ? face(i) : `<span class="swatch ${name}${i}"></span>${label}`}</label>`).join('')}</div>`
  function edit() {
    const s = api.state
    modal(
      'ویرایش پروفایل',
      `<fieldset><legend>تصویر من</legend>${choices('face', faces, s.face)}</fieldset>
   <label>نام نمایشی<input name="name" required maxlength="18" pattern=".*\\S.*" value="${safe(s.name)}"></label>
   <label>رشته و دانشگاه<input name="major" maxlength="54" placeholder="مثلاً ریاضی، دانشگاه فردوسی" value="${safe(s.major)}"></label>
   <label>هدف این ترم<input name="intention" maxlength="80" placeholder="می‌خوام تا آخر ترم…" value="${safe(s.intention)}"></label>
   <label class="checkline"><input name="quiet" type="checkbox" ${s.quiet ? 'checked' : ''}>خاموش کردن پویانمایی‌ها</label>
   <small>روی این دستگاه ذخیره می‌شه و در پشتیبان اختیاری هم میاد.</small>`,
      (d) =>
        Object.assign(api.state, {
          face: +d.face,
          name: d.name.trim(),
          major: d.major.trim(),
          intention: d.intention.trim(),
          quiet: !!d.quiet,
        }),
    )
  }
  function scenery(room) {
    const key = room ? 'room' : 'place'
    modal(
      room ? 'فضای تمرکز' : 'منظرهٔ خانه و پروفایل',
      choices(key, room ? rooms : places, api.state[key]) +
        (room
          ? `<label class="checkline"><input name="rain" type="checkbox" ${api.state.rain ? 'checked' : ''}>باران روی شیشهٔ کوپه</label>`
          : ''),
      (d) => {
        api.state[key] = +d[key]
        if (room) api.state.rain = !!d.rain
      },
      'انتخاب',
    )
  }
  const stampArt = (i) =>
    `<span aria-hidden="true" class="stampArt" style="background-position:${i % 2 ? 99 : 1}% ${[1.3, 33.8, 66.2][Math.floor(i / 2)]}%"></span>`
  function album() {
    const entries = stamps(api.state, api.today)
    return `<section class="panel album"><div class="sectionHead"><h2>${icon('ticket')}تمبرهای مطالعه</h2>
     <small>${fa(entries.filter((e) => e.date).length)} از ${fa(entries.length)} تمبر</small></div>
     <div class="collection">${entries
       .map(
         (
           { days, date, left },
           i,
         ) => `<button data-act="stamp" data-id="${i}" class="${date ? 'earned' : 'waiting'}" aria-label="تمبر ${fa(days)} روز مطالعه، ${left ? fa(left) + ' روز دیگر' : 'دریافت شده'}">
      <span class="print">${stampArt(i)}<b>${fa(days)} روز</b>${date ? icon('check', 20) : icon('lock', 18)}</span></button>`,
       )
       .join('')}</div>
   </section>`
  }
  function stamp(i) {
    const { date, days, left } = stamps(api.state, api.today)[i]
    modal(
      'تمبر ' + fa(days) + ' روز مطالعه',
      `
   <div class="largeStamp">${stampArt(i)}</div>
   <p>${date ? 'این تمبر رو در ' + dateText(date) + ' گرفتی.' : fa(left) + ' روز دیگه تا گرفتن این تمبر مونده. هر روزی که یک نوبت تمرکز رو کامل کنی حساب می‌شه، حتی اگه روزها پشت سر هم نباشن.'}</p>
   ${date ? `<button class="link" data-act="historyDay" data-id="${date}">آمار اون روز ${icon('next', 16)}</button>` : '<a class="link" href="#timer">رفتن به تمرکز</a>'}`,
    )
  }
  function profile() {
    const s = api.state
    const days = Array.from({ length: 28 }, (_, i) => shift(api.today, i - 27))
    const totals = days.map((d) => s.log[d] || 0)
    const hit = totals.filter((n) => n >= s.goal).length
    const studied = totals.filter((n) => n > 0).length
    const sum = totals.reduce((a, b) => a + b, 0)
    const setting = (act, symbol, title, text) =>
      `<button data-act="${act}">${icon(symbol)}<span>${title}<small>${text}</small></span>${icon('next', 17)}</button>`
    return `<section class="panel passport">
  <div class="cover place${s.place}">${control('place', 'تغییر منظره', 'photo')}</div>
  <div class="identity">${face(s.face)}
   <div><h1>${safe(s.name)}</h1><p>${safe(s.major) || 'پروفایل من'}</p></div>
   <button data-act="editProfile">${icon('pen', 18)}ویرایش</button>
  </div>
  ${s.intention ? `<p class="intention">${icon('flag', 18)}${safe(s.intention)}</p>` : ''}
  </section>
  <div class="columns"><div class="profileDiary">
   <section class="panel journal">
   <div class="sectionHead"><h2>${icon('stats')}۲۸ روز اخیر</h2><a class="link" href="#stats">آمار هفتگی ${icon('next', 15)}</a></div>
   <div class="score"><div><b>${duration(sum)}</b>تمرکز</div><div><b>${fa(studied)} روز</b>مطالعه</div><div><b>${fa(hit)} روز</b>رسیدن به هدف</div></div>
   <div class="heat">${days
     .slice(0, 7)
     .map((d) => `<small>${dateText(d, { weekday: 'long' })}</small>`)
     .join('')}
   ${days
     .map((d, i) => {
       const label = dateText(d) + '، ' + fa(totals[i]) + ' دقیقه'
       return `<button data-act="historyDay" data-id="${d}" class="level${Math.min(4, Math.ceil((4 * totals[i]) / s.goal))}" aria-label="${label}" title="${label}" ${d === api.today ? 'aria-current="date"' : ''}>${dateText(d, { day: 'numeric' })}${totals[i] >= s.goal ? icon('check', 13) : ''}</button>`
     })
     .join('')}</div>
   <div class="heatKey"><span>کمتر <i></i><i></i><i></i><i></i> بیشتر</span><span>${icon('check', 16)} هدف روزانه</span></div>
   </section>
   ${album()}</div><aside class="panel options"><h2>${icon('settings')}تنظیمات من</h2>
    ${setting('goal', 'flag', 'هدف روزانه', duration(s.goal))}
    ${setting('settings', 'timer', 'تمرکز و استراحت', fa(s.focus) + ' و ' + fa(s.rest) + ' دقیقه')}
    ${setting('u-prefs', 'plan', 'ساعت مطالعه', toPersianDigits(s.campus.start) + ' تا ' + toPersianDigits(s.campus.end))}
    ${setting('place', 'photo', 'منظرهٔ خانه', places[s.place])}
    ${setting('u-data', 'sync', 'پشتیبان و بازیابی', 'روی دستگاه یا ربات')}
    <a class="link" href="${mini ? 'index.html' : 'telegram.html'}#profile">${mini ? 'نسخهٔ وب' : 'نسخهٔ مینی‌اپ تلگرام'}${icon('next', 15)}</a>
   </aside></div>`
  }
  function outlook() {
    const s = api.state
    const now = atTehran()
    const [h, m] = now.time.split(':').map(Number)
    const slot = studyWindow(s, api.today, now)
    const done = s.log[api.today] || 0
    const ratio = Math.min(1, done / s.goal)
    return `<div class="localClock">
    <svg class="analog" viewBox="-28 -28 56 56" aria-hidden="true">
    <circle r="26" fill="#fffcf2" stroke="#215394" stroke-width="3"/>
    ${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M0 -23v${i % 3 ? 3 : 5}" stroke="#57728e" stroke-width="2"/>`).join('')}
    <path transform="rotate(${30 * h + m / 2})" d="M0 1V-12" stroke="#143665" stroke-width="3.2" stroke-linecap="round"/>
    <path transform="rotate(${6 * m})" d="M0 3V-18" stroke="#143665" stroke-width="2" stroke-linecap="round"/>
    <circle r="2.6" fill="#f58842"/></svg>
    <span><small>ساعت تهران</small><b dir="ltr">${toPersianDigits(now.time)}</b></span></div>
    <button data-act="openWindow">
    <svg class="bookMark" viewBox="0 0 56 56" aria-hidden="true">
    <path fill="#2858ac" d="M2 13q13-5 26 1 13-6 26-1v33q-13-4-26 2-13-6-26-2z"/>
    <path fill="#fff8e4" stroke="#b79b79" d="M5 9q11-4 23 2 12-6 23-2v33q-11-4-23 2-12-6-23-2z"/>
    <path fill="#eedabb" d="M19 9l9 2v33l-9-3z"/>
    <path stroke="#a79686" fill="none" d="M10 17l12 2m-12 4 12 2m-12 4 8 1m16-11 10-2m-10 8 10-2m-10 8 6-1"/>
    <path fill="#ee7543" d="M37 8l8-1v19l-4-4-4 5z"/></svg>
    <span><small>${slot ? 'فرصت مطالعه' : 'برنامهٔ بعدی'}</small><b>${slot ? `<bdi dir="ltr">${toPersianDigits(clock(slot[0]) + ' – ' + clock(slot[1]))}</bdi>` : 'چیدن فردا'}</b></span>${icon('next', 15)}</button>
    <a href="#stats"><svg class="sunMeter" viewBox="0 0 56 56" aria-hidden="true">
     <circle cx="28" cy="28" r="24" fill="none" stroke="var(--line)" stroke-width="5"/>
     <circle cx="28" cy="28" r="24" fill="none" stroke="#14af87" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${100 * ratio} 100" transform="rotate(-90 28 28)"/>
     <path fill="#e69c28" d="M28 10l5 11 12 2-9 9 2 12-10-6-11 6 2-12-8-9 12-2z"/>
     <path fill="#ffcf44" d="M28 10v18L11 23l12-2zm0 18 17-5-12-2-5-11zm0 0-11 16 2-12-8-9z"/></svg>
     <span><small>تمرکز امروز</small><b>${fa(done)} از ${fa(s.goal)} دقیقه</b></span>${icon('next', 15)}</a>`
  }
  function openWindow() {
    const slot = studyWindow(api.state, api.today)
    if (!slot) {
      api.select(shift(api.today, 1))
      location.hash = 'plan'
      return
    }
    api.editTask({ day: api.today, start: clock(slot[0]), min: Math.min(api.state.focus, slot[1] - slot[0]) })
  }
  function sessions(day = api.today, report = false) {
    const list = api.state.sessions.filter((s) => atTehran(new Date(s.end)).day === day).reverse()
    if (!list.length) return ''
    return `<section class="${report ? '' : 'panel '}sessions"><div class="sectionHead"><h2>${icon('check')}${day === api.today ? 'نوبت‌های امروز' : 'نوبت‌های ' + dateText(day, { month: 'long', day: 'numeric' })}</h2>${report ? '' : '<a class="link" href="#stats">آمار مطالعه</a>'}</div>
   ${list.map((s) => `<p><b>${safe(s.title)}</b><span>${duration(s.min)}</span><small>پایان ${toPersianDigits(atTehran(new Date(s.end)).time)}</small></p>`).join('')}</section>`
  }
  return { edit, stamp, profile, scenery, outlook, openWindow, face, sessions }
}
