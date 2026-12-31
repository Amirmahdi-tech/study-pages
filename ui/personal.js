import { specimen } from './specimens.js'
import { atTehran, fit, clock, parseDateKey, minutes } from './campus.js'
import { toPersianDigits } from './uni/jalali.js'

const faces = [
  'دانشجو',
  'گربه',
  'دختر دانشجو',
  'پسر دانشجو',
  'جغد',
  'کت قرمز',
  'روسری فیروزه‌ای',
  'هدفون مشکی',
  'کتاب زرد',
  'شال خردلی',
  'قهوه',
  'موی نقره‌ای',
  'کلاه بافتنی',
  'روباه',
  'گربهٔ سیاه',
  'خرگوش',
  'پاندای سرخ',
  'فضانورد',
  'کورگی',
  'خلبان',
  'جغد برفی',
]
const places = ['کنار دریا', 'دانشگاه', 'دریاچه', 'جزیره‌ها']
const rooms = ['کوپهٔ قطار', 'شب مهتابی', 'کوهستان']

// Old plans predate these optional fields. Never interpolate arbitrary image URLs.
export function readPersonal(data) {
  for (const [key, options] of Object.entries({ face: faces, place: places, room: rooms })) {
    if (!Number.isInteger(data[key]) || !options[data[key]]) data[key] = 0
  }
  if (!Number.isInteger(data.favoriteSeat) || data.favoriteSeat < 1 || data.favoriteSeat > 12)
    delete data.favoriteSeat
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
  const { id, end, started, spans } = state.timer
  const min = state.timer.groupMinutes || state.focus
  const title =
    state.tasks.find((t) => t.id === id)?.title ||
    (typeof state.timer.studyGoal === 'string' && state.timer.studyGoal) ||
    (state.timer.groupMinutes ? 'مطالعهٔ گروهی' : 'تمرکز آزاد')
  state.sessions = [
    ...(state.sessions || []),
    {
      title,
      end,
      min,
      ...(state.timer.hall ? { hall: true } : {}),
      ...(started && spans?.length ? { spans: [...spans, [started, end]] } : {}),
    },
  ].slice(-60)
  const date = atTehran(new Date(end)).day
  state.log[date] = (state.log[date] || 0) + min
}

const milestones = [1, 3, 7, 14, 30, 60]
function studyDates(state, today) {
  return Object.keys(state.log)
    .filter((d) => state.log[d] > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today && parseDateKey(d))
    .sort()
}
export function streaks(state, today, shift) {
  const dates = studyDates(state, today)
  let best = 0,
    run = 0
  dates.forEach((d, i) => {
    run = i > 0 && shift(d, -1) === dates[i - 1] ? run + 1 : 1
    best = Math.max(best, run)
  })
  const current = dates.at(-1) >= shift(today, -1) ? run : 0
  return { current, best, days: dates.length, minutes: dates.reduce((n, d) => n + state.log[d], 0) }
}
export function stamps(state, today) {
  const dates = studyDates(state, today)
  return milestones.map((days) => ({ days, date: dates[days - 1], left: Math.max(0, days - dates.length) }))
}
export function studyWindow(s, day, now = atTehran()) {
  const { free } = fit(s, day, now)
  return free.find(([a, b]) => b - a >= s.focus) || free[0]
}

export function createPersonal(api, mini) {
  const { safe, fa, icon, control, modal, shift, dateText, duration } = api
  const face = (i) => {
    const cell = i - 5
    const style =
      cell < 0 ? '' : `style="--x:${1 + (cell % 4) * 32.67}%;--y:${1 + Math.floor(cell / 4) * 32.67}%"`
    return `<span class="portrait f${i}${cell >= 0 ? ' classmate' : ''}" ${style} aria-hidden="true"></span>`
  }
  const choices = (name, labels, selected) =>
    `<div class="swatches ${name}">${labels.map((label, i) => `<label><input type="radio" name="${name}" value="${i}" title="${label}" ${selected === i ? 'checked' : ''} aria-label="${label}">${name === 'face' ? face(i) : `<span class="swatch ${name}${i}"></span>${label}`}</label>`).join('')}</div>`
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
      room ? 'فضای تمرکز' : 'منظرهٔ خانه',
      choices(key, room ? rooms : places, !room && api.state.islands !== false ? 3 : api.state[key]) +
        (room
          ? `<label class="checkline"><input name="rain" type="checkbox" ${api.state.rain ? 'checked' : ''}>باران روی شیشهٔ کوپه</label>`
          : ''),
      (d) => {
        if (room) {
          api.state.room = +d.room
          api.state.rain = !!d.rain
        } else {
          api.state.islands = +d.place === 3
          if (!api.state.islands) api.state.place = +d.place
        }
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
    const history = streaks(s, api.today, shift)
    const leaf = stamps(s, api.today).find((m) => m.left > 0)
    const records = s.sessions
      .slice(-3)
      .reverse()
      .map((entry) => {
        const day = atTehran(new Date(entry.end)).day
        return `<button data-act="historyDay" data-id="${day}"><span>${dateText(day, { day: 'numeric', month: 'long' })}</span><b>${safe(entry.title)}</b><span>${fa(entry.min)} دقیقه</span></button>`
      })
      .join('')
    const today = s.log[api.today] || 0
    const stars = [
      [35, 17],
      [57, 9],
      [69, 21],
      [76, 13],
      [54, 24],
      [16, 24],
    ]
    const classic = s.journalStyle === 'train'
    const visits = s.sessions.filter((session) => session.hall === true)
    const seat = s.favoriteSeat
    const pass = `<section class="readerPass"><div class="passHeading"><h2>${icon('hall', 20)}کارت هم‌میز</h2><button data-act="favoriteSeat">${icon('pin', 14)} ${seat ? 'صندلی ' + fa(seat) : 'میز دلخواه'} ${icon('pen', 13)}</button></div>
    <div class="visitTally"><b>${visits.length ? duration(visits.reduce((sum, t) => sum + t.min, 0)) : 'هنوز نوبتی ثبت نشده'}</b>
      <span>${visits.length ? fa(visits.length) + ' نوبت با شروع در سالن از ' + fa(s.sessions.length) + ' نوبت اخیر' : 'یک نوبت رو از سالن شروع و کامل کن.'}</span></div>
    <a class="readerDoor" href="#hall">رفتن به هم‌میز ${icon('next', 16)}</a></section>`
    return `<section class="travelBook ${classic ? 'classicBook' : 'observatory'}">
    ${
      classic
        ? ''
        : `<div class="paperSky">
      <div aria-hidden="true" class="giltStars">${stars.map(([x, y], i) => `<i style="left:${x}%;top:${y}%;animation-delay:-${i * 0.8}s"></i>`).join('')}</div>
      <a class="orbitGoal" href="#stats"><svg width="32" height="32" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" stroke="#c7b290" fill="none" stroke-width="3"/>
        <circle cx="20" cy="20" r="16" stroke="#186754" stroke-linecap="round" fill="none" stroke-width="3" pathLength="100" stroke-dasharray="${Math.min(100, (100 * today) / s.goal)} 100" transform="rotate(-90 20 20)"/>
        <path d="M20 9L22 18L30 20L22 22L20 31L18 22L10 20L18 18Z" fill="#976421"/></svg>
        امروز · ${fa(today)} از ${fa(s.goal)} دقیقه</a>
    </div>`
    }

    <div class="bookPage bookOwner">
      <div class="bookHead"><b>دفتر مطالعه</b><div class="bookTools"><button data-act="journalStyle" title="تغییر طرح دفتر" aria-label="تغییر طرح دفتر">${icon('photo', 17)}</button><button data-act="editProfile">${icon('pen', 15)}ویرایش</button></div></div>
      <div class="identity">
        <button class="snapshot" data-act="editProfile" aria-label="تغییر تصویر پروفایل">${face(s.face)}</button>
        <div><h1 class="${s.name.length > 11 ? 'longName' : ''}">${safe(s.name)}</h1>${s.major ? `<p>${safe(s.major)}</p>` : ''}</div>
      </div>
      ${s.intention ? `<p class="handNote"><b>هدف این ترم</b> ${safe(s.intention)}</p>` : `<button class="writeNote" data-act="editProfile">${icon('pen', 16)} هدف این ترم رو بنویس</button>`}
      <div class="inkSummary"><div><b>${duration(history.minutes)}</b><span>تمرکز در ${fa(history.days)} روز مطالعه</span></div>
        <div class="inkStamp" title="روزهای پیوسته تا امروز یا دیروز"><strong>${fa(history.current)} روز</strong>پشت سر هم</div>
      </div>
    </div>
    <div class="bookPage bookLog">
      <h2>آخرین نوبت‌های من</h2>
      <div class="written">${records || `<div>هنوز نوبتی توی دفتر ثبت نشده.<a href="#timer">شروع اولین نوبت ${icon('next', 15)}</a></div>`}</div>
      <div class="watercolor"></div>
      <span class="bestInk">بهترین رکورد · ${fa(history.best)} روز پیوسته</span>
    </div>
    <button class="turnPage" data-act="turnPage" aria-pressed="false"><span>نوبت‌های من ${icon('next', 15)}</span><span>${icon('prev', 15)} صفحهٔ من</span></button>
   </section>
  <div class="columns"><div class="profileDiary">
   <section class="panel journal">
   <div class="sectionHead"><h2>باغچهٔ ۲۸ روزه</h2><a class="link" href="#stats">آمار هفتگی ${icon('next', 15)}</a></div>
   <div class="score"><div><b>${duration(sum)}</b>تمرکز</div><div><b>${fa(studied)} روز</b>مطالعه</div><div><b>${fa(hit)} روز</b>رسیدن به هدف</div></div>
   <div class="heat">${days
     .slice(0, 7)
     .map((d) => `<small>${dateText(d, { weekday: 'long' })}</small>`)
     .join('')}
   ${days
     .map((d, i) => {
       const label = dateText(d) + '، ' + fa(totals[i]) + ' دقیقه'
       return `<button data-act="historyDay" data-id="${d}" class="level${Math.min(4, Math.ceil((4 * totals[i]) / s.goal))}" aria-label="${label}" title="${label}" ${d === api.today ? 'aria-current="date"' : ''}>${specimen(d, totals[i], s.goal)}<span>${dateText(d, { day: 'numeric' })}</span></button>`
     })
     .join('')}</div>
   <div class="heatKey"><span>با مطالعه جوانه می‌زنه و با رسیدن به هدف روزانه گل می‌ده.</span></div>
   </section>
   ${album()}</div><aside class="profileAside">${pass}<section class="panel options"><h2>${icon('settings')}تنظیمات من</h2>
    ${setting('goal', 'flag', 'هدف روزانه', duration(s.goal))}
    ${setting('settings', 'timer', 'تمرکز و استراحت', fa(s.focus) + ' و ' + fa(s.rest) + ' دقیقه')}
    ${setting('u-prefs', 'plan', 'ساعت مطالعه', toPersianDigits(s.campus.start) + ' تا ' + toPersianDigits(s.campus.end))}
    ${setting('journalStyle', 'book', 'طرح دفتر', classic ? 'سفر با قطار' : 'رصدخانه')}
    ${setting('place', 'photo', 'منظرهٔ خانه', places[s.islands !== false ? 3 : s.place])}
    ${setting('u-data', 'sync', 'پشتیبان و بازیابی', 'روی دستگاه یا ربات')}
    <a class="link" href="${mini ? 'index.html' : 'telegram.html'}#profile">${mini ? 'نسخهٔ وب' : 'نسخهٔ مینی‌اپ تلگرام'}${icon('next', 15)}</a>
    </section><section class="postPreview panel">
    <button data-act="stamp" data-id="${leaf ? milestones.indexOf(leaf.days) : milestones.length - 1}">
     <span class="print">${stampArt(leaf ? milestones.indexOf(leaf.days) : milestones.length - 1)}</span>
     <span><b>${leaf ? 'تمبر بعدی' : 'مجموعهٔ کامل'}</b><small>${leaf ? fa(leaf.left) + ' روز مطالعه تا تمبر ' + fa(leaf.days) + ' روزه' : 'هر شش تمبر رو گرفتی.'}</small></span>
     ${icon('next', 16)}
    </button></section></aside></div>`
  }
  function opportunity() {
    const slot = studyWindow(api.state, api.today)
    return `<button data-act="openWindow">${icon('open', 19)}${slot ? 'فرصت مطالعه' : 'پایان ساعت مطالعه'} <strong>${slot ? `<bdi dir="ltr">${toPersianDigits(clock(slot[0]) + ' – ' + clock(slot[1]))}</bdi>` : 'چیدن فردا'}</strong>${icon('next', 16)}</button>`
  }
  function map(next, line) {
    const pin = (key, label) =>
      `<a class="pin ${key}Pin" href="#${key}"><span>${icon(key, 17)}${label}</span></a>`
    return `<section class="skyPort">
       <div class="atlas">
        <svg class="streams" viewBox="0 0 1774 887" aria-hidden="true">
         ${[
           [216, 471],
           [1292, 372],
         ]
           .map(
             ([x, y]) =>
               `<g transform="translate(${x} ${y})">${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 3 - 17} 4q${(i % 4) - 1} 45 ${i - 8} ${130 + (i % 3) * 21}" stroke-width="${1 + (i % 4)}" stroke-dasharray="16 55" stroke-dashoffset="${13 * i}"/>`).join('')}</g>`,
           )
           .join('')}
        </svg>
        <a class="shipLink" href="#stats" aria-label="تمرکز امروز، ${fa(api.state.log[api.today] || 0)} از ${fa(api.state.goal)} دقیقه"><svg class="airship" viewBox="0 0 144 86" aria-hidden="true">
         <defs><linearGradient id="silk" x2="0" y2="1"><stop stop-color="#fffbce"/><stop offset=".44" stop-color="#fff1b9"/><stop offset=".68" stop-color="#e7b66d"/><stop offset="1" stop-color="#994931"/></linearGradient></defs>
         <g stroke="#693b28" stroke-width="1.4" stroke-linejoin="round">
          <path d="M49 42l13 27h25l12-27M66 46v22m16-22v22" fill="none"/>
          <path d="M48 64h45l-7 11H57Z" fill="#ab5736"/>
          <path d="M49 65h44l-6 5H53Z" fill="#fbc049"/>
          <path fill="#b33b25" d="M94 23l31-16-6 20v13l6 19-31-14Z"/>
          <path fill="url(#silk)" d="M5 31Q13 2 60 3q30 0 65 26v7Q94 59 56 59 15 58 5 31Z"/>
          <path d="M5 31Q45 5 125 29Q45 19 5 31M5 31Q52 55 125 36Q47 67 5 31" fill="#dc4327" stroke="none"/>
          <path d="M25 10Q6 30 25 52M59 4Q37 32 59 58M90 10Q74 30 91 53M111 20Q105 30 111 44" opacity=".6" fill="none"/>
          <path d="M113 31h21l-6 6h-16Z" fill="#e85232"/>
          <path d="M74 69h10M57 69h10" stroke-width="3" stroke="#223751"/>
         </g>
        </svg><span>${fa(Math.min(100, Math.floor((100 * (api.state.log[api.today] || 0)) / api.state.goal)))}٪</span></a>
        ${pin('timer', 'تمرکز')}${pin('campus', 'دانشگاه')}${pin('library', 'کتابخانه')}
        ${control('place', 'تغییر منظره', 'photo')}
       </div>
       <div class="boarding">
        <div class="travelDate">${icon('plan', 17)}${dateText(api.today)} <b title="ساعت تهران" class="portClock" dir="ltr">${toPersianDigits(atTehran().time)}</b></div>
        <h1>سلام، ${safe(api.state.name)}!</h1>
        <p class="upNext" data-base="${safe(line)}">${safe(next || line)}</p>
        <div class="flightActions"><button class="primary" data-act="addToday">${icon('plus', 18)}افزودن برنامه</button>
        <a href="#week">${icon('ticket', 19)}جدول هفته</a></div>
        <div class="outlook opportunity">${opportunity()}</div>
       </div></section>`
  }
  function outlook() {
    const s = api.state
    const now = atTehran()
    const slot = studyWindow(s, api.today, now)
    const done = s.log[api.today] || 0
    const percent = Math.min(100, (100 * done) / s.goal)
    const start = minutes(s.campus.start)
    const span = minutes(s.campus.end) - start
    const position = (n) => Math.min(100, Math.max(0, (100 * (n - start)) / span))
    const scale = (from, to) =>
      `<i style="left:${position(from)}%;width:${position(to) - position(from)}%"></i>`
    return `<div class="localClock"><span>ساعت تهران</span><bdi dir="ltr">${toPersianDigits(now.time)}</bdi></div>
       <button data-act="openWindow"><span>${slot ? 'فرصت مطالعه' : 'پایان برنامهٔ روز'}${icon('next', 14)}</span>
        <strong>${slot ? `<bdi dir="ltr">${toPersianDigits(clock(slot[0]) + ' – ' + clock(slot[1]))}</bdi>` : 'چیدن فردا'}</strong>
        <span class="windowScale" aria-hidden="true">${slot ? scale(...slot) : ''}<em style="left:${position(minutes(now.time))}%"></em></span></button>
       <a href="#stats"><span>تمرکز امروز${icon('next', 14)}</span><strong>${fa(done)} از ${fa(s.goal)} دقیقه</strong>
         <span class="focusScale" aria-hidden="true"><i style="width:${percent}%"></i></span></a>`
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
  return { edit, stamp, profile, scenery, outlook, map, opportunity, openWindow, face, sessions }
}
