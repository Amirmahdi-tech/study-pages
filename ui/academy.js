import { atTehran, occurs, markKey, types, kinds, parity, minutes, clock } from './campus.js'
import { toPersianDigits as digits } from './uni/jalali.js'

const sections = { class: 'کلاس‌ها', exam: 'آزمون‌ها', due: 'مهلت‌ها', note: 'یادداشت‌ها' }
const marks = { present: 'حاضر', absent: 'غایب', cancel: 'لغو شده' }
const badge = (c, e, d) =>
  c.marks[markKey(e, d)] ?? (e.alternate ? c.marks[e.alternate + '|' + d] : undefined)

// Use the day of the actual meeting, never an arbitrary date, for attendance.
export function semester(c, items, days, now, shift) {
  const visible = items.filter((e) => !e.hidden)
  const classes = visible.filter((e) => e.kind === 'class')
  const byDay = days.map((d) => classes.filter((e) => occurs(c, e, d) && badge(c, e, d) !== 'cancel'))
  const upcoming = visible
    .filter(
      (e) =>
        ['exam', 'due'].includes(e.kind) &&
        !e.done &&
        e.date &&
        (e.date > now.day || (e.date === now.day && minutes(e.start) + e.min >= minutes(now.time))),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  const first = c.from > now.day ? c.from : now.day
  let next
  for (let i = 0; i < 14 && classes.length; i++) {
    const day = shift(first, i)
    if (c.until && day > c.until) break
    const entry = classes
      .filter(
        (e) =>
          occurs(c, e, day) &&
          badge(c, e, day) !== 'cancel' &&
          (day !== now.day || minutes(e.start) + e.min > minutes(now.time)),
      )
      .sort((a, b) => a.start.localeCompare(b.start))[0]
    if (entry) {
      next = { ...entry, date: day }
      break
    }
  }
  return { visible, upcoming, next, byDay }
}

export function academy(api, items, filter, currentOnly, button, syncPanel) {
  const { fa, icon, safe, dateText, week, today, weekdays, shift, duration } = api
  const c = api.state.campus,
    now = atTehran(),
    days = week(today)
  const { visible, upcoming, next, byDay } = semester(c, items, days, now, shift)
  const hidden = items.filter((e) => e.hidden)
  const byKind = Object.keys(kinds).map((k) => visible.filter((e) => e.kind === k))
  const classes = byKind[0]
  const allRows = visible.filter((e) => e.kind === filter)
  const todayIndex = days.indexOf(today)
  const dated = (d) => dateText(d, { day: 'numeric', month: 'long' })
  const dayName = (d) =>
    d === today
      ? 'امروز'
      : d === shift(today, 1)
        ? 'فردا'
        : dateText(d, { weekday: 'long', day: 'numeric', month: 'long' })
  const dayFor = (e) => (e.kind === 'class' ? days[e.day] : e.date)
  const rows = allRows
    .filter((e) => filter !== 'class' || !currentOnly || occurs(c, e, dayFor(e)))
    .sort((a, b) =>
      filter === 'class'
        ? a.day - b.day || a.start.localeCompare(b.start)
        : (a.date || '9999').localeCompare(b.date || '9999') || a.start.localeCompare(b.start),
    )
  const running = next?.date === today && next.start <= now.time
  const place = (e) => (e.place ? `<span>${icon('pin', 15)}${safe(e.place)}</span>` : '')
  const spotlight = next
    ? `<button data-act="u-info" class="spotlight" data-id="${next.index}|${next.date}">
   <small>${running ? 'در حال برگزاری' : 'کلاس بعدی'} · ${dayName(next.date)}، ${digits(next.start)}</small>
   <b>${safe(next.title)} ${icon('next', 19)}</b>${place(next)}</button>`
    : `<p>${classes.length ? 'در دو هفتهٔ پیش رو کلاسی برای نمایش نیست.' : 'کلاس‌ها و مهلت‌های ترم رو از پرتال بگیر یا خودت وارد کن.'}</p>`
  const head = `<section class="facade">
   <div class="facadeArt" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i style="left:${((i * 17) % 66) + 12}%;top:${((i * 29) % 33) + 2}%;animation-delay:-${i * 1.3}s"></i>`).join('')}</div>
   <div class="campusCopy"><div class="termDate">${dateText(today)} <span>${types[parity(c, today)]}${!c.anchor || c.parityUnknown ? ' (تخمینی)' : ''}</span></div>
   <h1>دانشگاه من</h1>${spotlight}
   <div class="facadeActions">${button('new', icon('plus', 18) + 'افزودن', '', 'primary')}<a href="#week">${icon('grid', 17)}جدول هفته</a>${button('prefs', icon('settings', 19))}</div></div></section>`
  const weekSummary = classes.length
    ? `<section class="panel weekDigest"><div class="sectionHead"><h2>کلاس‌های این هفته</h2><strong>${fa(byDay.flat().length)} جلسه</strong></div>
   <div class="loadWeek">${days
     .map((d, i) => {
       const minutes = byDay[i].reduce((sum, e) => sum + e.min, 0)
       return `<button data-act="u-day" data-id="${d}" ${i === todayIndex ? 'aria-current="date"' : ''} aria-label="${dateText(d)}، ${fa(byDay[i].length)} کلاس، ${duration(minutes)}"><small>${weekdays[i].slice(0, 1)}</small><b>${dateText(d, { day: 'numeric' })}</b><span aria-hidden="true">${'<i></i>'.repeat(Math.min(4, byDay[i].length))}</span></button>`
     })
     .join(
       '',
     )}</div><div class="weekDigestFoot"><span>${dated(days[0])} تا ${dated(days[6])}</span><b>${duration(byDay.flat().reduce((sum, e) => sum + e.min, 0))} کلاس</b></div></section>`
    : ''
  const deadlines = upcoming.length
    ? `<section class="panel dueSoon"><h2>نزدیک‌ترین موعدها</h2>${upcoming
        .slice(0, 3)
        .map(
          (e) => `
    <div><button class="dueInfo" data-act="u-info" data-id="${e.index}|${e.date}"><span class="leafDate">${dateText(e.date, { day: 'numeric' })}<small>${dateText(e.date, { month: 'long' })}</small></span>
    <span><b>${safe(e.title)}</b><small>${e.quiz ? 'مهلت آزمون' : kinds[e.kind]} · ${dayName(e.date)}، ${digits(e.start)}</small></span></button>
    ${button('prep', 'برنامهٔ مطالعه', e.index)}</div>`,
        )
        .join('')}</section>`
    : ''
  const tabs = `<div class="registerTabs">${Object.entries(sections)
    .map(
      ([k, name], i) =>
        `<button data-act="u-filter" data-id="${k}" aria-pressed="${k === filter}">${name}<small>${fa(byKind[i].length)}</small></button>`,
    )
    .join('')}</div>`
  const row = (e) => {
    const isClass = e.kind === 'class'
    const date = dayFor(e)
    const actual = isClass && occurs(c, e, date)
    const status = actual ? marks[badge(c, e, date)] : null
    const meta = [
      isClass ? types[e.type] : '',
      e.quiz ? 'مهلت آزمون' : '',
      e.teacher,
      e.course !== e.title ? e.course : '',
      e.done ? 'تحویل شده' : '',
      e.retired ? 'در منبع نیست' : '',
      status,
    ]
      .filter(Boolean)
      .map(safe)
    return `<button class="rollEntry ${e.kind}${e.done || status === marks.cancel ? ' skipped' : ''}" data-act="u-info" data-id="${e.index}|${actual || !isClass ? date : ''}">
    <span class="rollHour"><b>${digits(e.start)}</b><small>${e.min ? digits(minutes(e.start) + e.min === 1440 ? '24:00' : clock(minutes(e.start) + e.min)) : kinds[e.kind]}</small></span>
    <span class="rollBody"><strong>${safe(e.title)}</strong><small>${meta.join(' · ')}</small>${place(e)}</span>${icon('next', 17)}</button>`
  }
  const groups = rows
    .map((e, i) => {
      const date = dayFor(e)
      if (i && dayFor(rows[i - 1]) === date) return row(e)
      const title =
        filter === 'class'
          ? weekdays[e.day] + (currentOnly ? '، ' + dated(date) : '')
          : date
            ? dayName(date)
            : 'بدون تاریخ'
      return `<h3 class="rollDate">${title}</h3>` + row(e)
    })
    .join('')
  const weekToggle =
    classes.length && filter === 'class'
      ? `<div class="rollTools"><strong>${fa(rows.length)} کلاس</strong>
  <button role="switch" aria-checked="${currentOnly}" data-act="u-current">فقط این هفته <i></i></button></div>`
      : ''
  const empty = allRows.length
    ? `<div class="rollEmpty"><h2>این هفته کلاسی نداری</h2>${button('current', 'نمایش همهٔ کلاس‌ها')}</div>`
    : `<div class="rollEmpty"><div class="archPrint"></div><h2>هنوز ${kinds[filter]} ثبت نکردی</h2>
 ${filter === 'class' ? '<p>فایل ترمت رو وارد کن یا از بخش «دریافت برنامه» به ربات فردوسی وصل شو.</p>' : ''}
 <div>${button('edit', icon('plus', 17) + 'افزودن ' + kinds[filter])}${filter === 'class' ? button('file', icon('upload', 17) + 'ورود فایل ترم') : ''}</div></div>`
  return `${head}<div class="columns register"><section class="panel term">${tabs}${weekToggle}
 ${groups ? groups + button('edit', icon('plus', 17) + 'افزودن ' + kinds[filter], '', 'addRow') : empty}
 ${hidden.length ? `<details><summary>پنهان‌شده‌ها (${fa(hidden.length)})</summary>${hidden.map((e) => button('restore', 'بازگردانی ' + safe(e.title), e.index)).join('<br>')}</details>` : ''}
 </section>
 <aside>${weekSummary}${deadlines}${syncPanel}
 <section class="panel termPrefs">
 <div class="termHeader"><h2>تقویم ترم</h2>${button('prefs', icon('settings', 18))}</div>
 ${c.from || c.until ? `<p>${c.from ? 'از ' + dated(c.from) : ''} ${c.until ? 'تا ' + dated(c.until) : ''}</p>` : ''}
 <div class="studyHours"><span>ساعت مطالعه</span><bdi dir="ltr">${digits(c.start)} — ${digits(c.end)}</bdi></div>
 <div class="dayMeter" dir="ltr" aria-hidden="true"><i style="left:${minutes(c.start) / 14.4}%;right:${100 - minutes(c.end) / 14.4}%"></i></div>
 <div class="studyHours"><span>فاصلهٔ بین کارها</span><b>${fa(c.gap)} دقیقه</b></div>
 <button data-act="u-prefs" class="termAnchor">${icon('flag', 16)}${!c.anchor || c.parityUnknown ? 'تعیین مرجع هفتهٔ زوج و فرد' : 'تنظیم ساعت و تقویم ترم'}${icon('next', 16)}</button>
 <a href="#plan" class="link">برنامهٔ روزانه ${icon('next', 14)}</a></section></aside></div>`
}
