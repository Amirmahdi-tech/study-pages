import {
  atTehran,
  minutes,
  clock,
  events,
  records,
  weekday,
  parity,
  effective,
  kinds,
  types,
  validEvent,
  studyBlocks,
  fit,
  blockers,
  markKey,
  evaluateAbsenceStatus,
  getHolidayInfo,
} from './campus.js'
import { formatJalali, jalaliToDateKey, toPersianDigits, toLatinDigits } from './uni/jalali.js'
import { createSync } from './sync.js'
export function createUniversity(api) {
  const {
    $,
    safe,
    modal,
    notify,
    icon,
    render,
    save,
    fa,
    duration,
    weekdays,
    dateText,
    shift,
    editTask,
    readSaved,
    restore,
    taskRow,
  } = api
  const campus = () => api.state.campus
  const button = (action, text, id = '', kind = 'link') =>
    `<button type="button" class="${kind}" ${action === 'prefs' ? 'aria-label="تنظیم ساعت و تقویم"' : ''} data-act="u-${action}" data-id="${id}">${text}</button>`
  const sync = createSync(api, button)
  let filter = 'class'
  const hours = (e) =>
    `<bdi dir="ltr">${toPersianDigits(e.start)}${e.min ? ' – ' + toPersianDigits(minutes(e.start) + e.min === 1440 ? '24:00' : clock(minutes(e.start) + e.min)) : ''}</bdi>`
  const markText = { cancel: 'لغو شده', absent: 'غایب', present: 'حاضر' }
  const origin = { uni: 'UniSchedule', fum: 'پرتال', manual: 'شخصی' }
  function invalid(text) {
    let error = $('dialog .error')
    if (!error) {
      error = document.createElement('small')
      error.className = 'error'
      error.role = 'alert'
      $('dialog form .primary').before(error)
    }
    error.textContent = text
    error.scrollIntoView({ block: 'nearest' })
    return false
  }

  function dateInput(name, label, date = '') {
    return `<label>${label}<input name="${name}" dir="ltr" inputmode="text" maxlength="10" placeholder="۱۴۰۵/۰۷/۰۱" value="${date ? formatJalali(date, 'short') : ''}"></label>`
  }
  function parseDate(str) {
    if (!str) return ''
    const [y, m, d] = toLatinDigits(str).split(/[/-]/).map(Number)
    if (!(y >= 1300 && y <= 1600 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null
    const key = jalaliToDateKey(y, m, d)
    return key &&
      formatJalali(key, 'numeric') === [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('/')
      ? key
      : null
  }
  function preferences() {
    const c = campus()
    const anchor = c.anchor || api.today
    const odd = c.anchor ? c.parity : parity(c, anchor)
    modal(
      'تنظیم برنامه‌ریزی',
      `
 <div class="duo"><label>شروع مطالعه<input name="start" type="time" required value="${c.start}"></label><label>پایان مطالعه<input name="end" type="time" required value="${c.end}"></label></div>
 <div class="duo"><label>فاصله بین کارها<input name="gap" required type="number" min="0" max="120" value="${c.gap}"></label>
 <label>یادآوری قبل از شروع<input name="lead" required type="number" min="0" max="180" value="${c.lead}"></label></div>
 <small>زمان‌ها به وقت تهران و فاصله‌ها به دقیقه‌اند. یادآوری داخل برنامه هنگام باز بودن صفحه نمایش داده می‌شه. صفر یعنی لحظهٔ شروع.</small>
 <div class="duo">${dateInput('from', 'شروع ترم (شمسی)', c.from)}${dateInput('until', 'پایان ترم (شمسی)', c.until)}</div>
 <div class="duo">${dateInput('anchor', 'تاریخ مرجع', anchor)}<label>نوع هفتهٔ مرجع<select name="parity"><option value="odd">فرد</option><option value="even" ${odd === 'even' ? 'selected' : ''}>زوج</option></select></label></div>
 <small>یک روز از هفته‌ای که نوعش رو می‌دونی بنویس. برای ترم بدون محدودیت، شروع و پایان رو خالی بذار.</small>
 <label class="checkline"><input type="checkbox" name="auto" ${!c.customTerm ? 'checked' : ''}>دریافت تقویم از منبع هنگام ورود داده‌ها</label>`,
      (d) => {
        if (d.start >= d.end) return invalid('ساعت پایان باید بعد از شروع باشه.')
        const from = parseDate(d.from),
          until = parseDate(d.until),
          a = parseDate(d.anchor)
        if (from === null || until === null || !a || (from && until && until < from))
          return invalid('تاریخ شمسی و ترتیب روزها رو بررسی کن.')
        Object.assign(c, {
          start: d.start,
          end: d.end,
          lead: +d.lead,
          gap: +d.gap,
          parity: d.parity,
          anchor: a,
          from,
          until,
          customTerm: !d.auto,
          parityUnknown: false,
        })
      },
    )
  }
  function editor(kind, index) {
    const c = campus()
    const raw = c.items[index]
    const e = raw
      ? effective(c, raw)
      : {
          kind,
          key: 'manual:' + crypto.randomUUID(),
          day: weekday(api.selected),
          type: 'normal',
          date: api.selected,
          start: '09:00',
          min: 90,
          limit: 3,
          origin: 'manual',
        }
    const course = kind === 'class'
    const timed = course || kind === 'exam'
    modal(
      (raw ? 'ویرایش ' : 'افزودن ') + kinds[kind],
      `
 <label>عنوان<input name="title" required autofocus maxlength="300" value="${safe(e.title || '')}" placeholder="${course ? 'مثلاً آمار و احتمال' : 'عنوان'}"></label>
 ${
   course
     ? `<div class="duo"><label>روز کلاس<select name="day">${weekdays.map((w, i) => `<option value="${i}" ${i === e.day ? 'selected' : ''}>${w}</option>`).join('')}</select></label><label>تکرار<select name="type">${Object.entries(
         types,
       )
         .map(([k, v]) => `<option value="${k}" ${k === e.type ? 'selected' : ''}>${v}</option>`)
         .join('')}</select></label></div>`
     : dateInput('date', 'تاریخ شمسی', e.date)
 }
 <div class="duo"><label>${timed ? 'شروع' : 'ساعت'}<input required name="start" type="time" value="${e.start}"></label>
 ${timed ? `<label>پایان<input required name="end" type="time" value="${clock(minutes(e.start) + e.min)}"></label>` : ''}</div>
 ${
   timed
     ? `<div class="duo"><label>مکان<input name="place" maxlength="100" value="${safe(e.place || '')}"></label>
 ${course ? `<label>استاد<input name="teacher" maxlength="100" value="${safe(e.teacher || '')}"></label>` : ''}</div>`
     : ''
 }
 ${course ? `<label>حد غیبت<input required type="number" min="1" max="99" name="limit" value="${+e.limit || 3}"></label>` : ''}
 <label>توضیحات<input maxlength="300" name="note" value="${safe(e.note || '')}"></label>
 ${raw ? `<div class="duo">${button('remove', e.origin === 'manual' ? 'حذف' : 'پنهان کردن', index, 'danger')}${c.patches[e.key] ? button('restore', 'بازگردانی منبع', index) : ''}</div>` : ''}`,
      (d) => {
        const fields = {
          title: d.title.trim(),
          note: d.note.trim(),
          start: d.start,
          min: timed ? minutes(d.end) - minutes(d.start) : 0,
        }
        if (course)
          Object.assign(fields, { day: +d.day, type: d.type, teacher: d.teacher.trim(), limit: +d.limit })
        else fields.date = parseDate(d.date)
        if (timed) fields.place = d.place.trim()
        const changed = { ...e, ...fields }
        if (!validEvent(changed)) return invalid('عنوان، تاریخ و ترتیب ساعت شروع و پایان رو بررسی کن.')
        if (!raw) {
          c.items.push(changed)
          api.state.tasks = api.state.tasks.filter((t) => !t.suggested)
        } else if (raw.origin === 'manual') Object.assign(raw, fields)
        else {
          const patch = { ...c.patches[raw.key] }
          for (const [k, v] of Object.entries(fields)) {
            if (v === e[k] || (!v && !e[k]) || (k === 'limit' && v === 3 && !e.limit)) continue
            if (v === raw[k]) delete patch[k]
            else patch[k] = v
          }
          if (Object.keys(patch).length) c.patches[raw.key] = patch
          else delete c.patches[raw.key]
        }
        filter = kind
        notify('ذخیره شد.')
      },
    )
  }
  function info(index, day) {
    const c = campus(),
      e = records(c)[index]
    const course = e.kind === 'class'
    const mark = c.marks[markKey(e, day)] ?? c.marks[e.alternate + '|' + day]
    const logs = new Map()
    for (const key of [e.alternate, e.key].filter(Boolean)) {
      for (const [id, status] of Object.entries(c.marks)) {
        if (id.startsWith(key + '|')) logs.set(id.slice(key.length + 1), status)
      }
    }
    const absent = [...logs.values()].filter((status) => status === 'absent').length
    const attendance = evaluateAbsenceStatus({ absent, limit: e.limit || 3 })
    const actions = { present: 'حاضر', absent: 'غایب', cancel: 'لغو این جلسه' }
    modal(
      safe(e.title),
      `
 <p>${kinds[e.kind]} · ${safe(origin[e.origin] || '')} · ${course ? `${weekdays[e.day]}‌ها، ${types[e.type]}` : e.date ? formatJalali(e.date, 'long') : 'بدون تاریخ'}</p>
 <h3>${hours(e)}</h3><p>${[e.course !== e.title ? e.course : '', e.teacher, e.place, e.note].filter(Boolean).map(safe).join(' · ')}</p>
 ${course ? `<p class="${attendance.shouldWarn ? 'warn' : ''}">${fa(absent)} غیبت از ${fa(e.limit || 3)} جلسهٔ مجاز</p>` : ''}
 ${
   course && day
     ? `<fieldset><legend>${formatJalali(day, 'long')}</legend><div class="marks">${Object.entries(actions)
         .map(([key, label]) =>
           button('mark', label, index + '|' + day + '|' + key, key === mark ? 'primary' : ''),
         )
         .join(
           '',
         )}</div>${mark ? button('mark', 'پاک کردن وضعیت', index + '|' + day + '|clear') : ''}</fieldset>`
     : ''
 }
 <div class="actions">${button('prep', 'برنامهٔ مطالعه', index, 'primary')}${button('edit', 'ویرایش', index)}</div>`,
    )
  }
  function eventRow(e, day) {
    const conflict = e.mark !== 'cancel' && e.min && day && blockers(day, api.state, e).length > 0
    const sub = [
      e.teacher,
      e.place,
      e.course !== e.title ? e.course : '',
      markText[e.mark],
      e.done ? 'تحویل شده' : '',
      e.retired ? 'در منبع نیست' : '',
    ]
      .filter(Boolean)
      .map(safe)
    if (conflict) sub.push('<em class="warn">تداخل زمانی</em>')
    const date = day
      ? ''
      : e.kind === 'class'
        ? weekdays[e.day] + ' · ' + types[e.type]
        : e.date
          ? formatJalali(e.date, 'long')
          : 'بدون تاریخ'
    return `<button data-act="u-info" data-id="${e.index}|${day || ''}" class="eventRow ${e.kind} ${e.mark === 'cancel' || e.done ? 'cancelled' : ''}">
  <span class="eventTime">${hours(e)}<small>${e.quiz ? 'مهلت آزمون' : kinds[e.kind]}</small></span>
  <span class="description"><strong>${safe(e.title)}</strong><small>${[date, ...sub].filter(Boolean).join(' · ')}</small></span>${icon('next', 16)}</button>`
  }
  // The same available intervals drive the strip, the editor and automatic placement.
  function dayRibbon(day) {
    if (day < api.today) return ''
    const { free } = fit(api.state, day)
    const c = campus()
    const start = minutes(c.start),
      span = minutes(c.end) - start
    const total = free.reduce((sum, [a, b]) => sum + b - a, 0)
    const blocks = free
      .map(([a, b]) => `<i style="left:${(100 * (a - start)) / span}%;width:${(100 * (b - a)) / span}%"></i>`)
      .join('')
    return `<span class="ribbonLabel">${total ? duration(total) + ' آزاد' : 'بازهٔ آزادی باقی نمونده'} ${icon('next', 14)}</span>
 <span class="timeScale" dir="ltr"><bdi>${toPersianDigits(c.start)}</bdi><span>${blocks}</span><bdi>${toPersianDigits(c.end)}</bdi></span>`
  }
  function agenda(day, list) {
    const fixed = events(campus(), day)
    const rows = [...fixed, ...list].sort((a, b) => (a.start || '99').localeCompare(b.start || '99'))
    const holiday = getHolidayInfo(day)
    return `<div class="planTools">${button('arrange', icon('clock', 17) + 'چیدن روز')}${button('new', 'کلاس و آزمون ' + icon('plus', 16))}${button('week', 'هفته')}${button('prefs', icon('settings', 18), '', 'prefButton')}</div>
 ${location.hash === '#plan' && day >= api.today ? button('arrange', dayRibbon(day), '', 'dayRibbon') : ''}
 ${holiday.holiday ? `<small class="holiday">${safe(holiday.name)}${holiday.approximate ? ' (تقریبی)' : ''}</small>` : ''}
 ${rows.map((e) => (e.kind ? eventRow(e, day) : taskRow(e))).join('') || '<p class="empty">برای این روز هنوز برنامه‌ای نداری.</p>'}`
  }

  function weekly() {
    const start = shift(api.selected, -weekday(api.selected))
    const days = Array.from({ length: 7 }, (_, i) => shift(start, i))
    modal(
      `برنامهٔ ${types[parity(campus(), start)]}`,
      days
        .map((day, i) => {
          const rows = [
            ...events(campus(), day).filter((e) => e.mark !== 'cancel'),
            ...api.state.tasks.filter((t) => t.day === day && !t.suggested),
          ].sort((a, b) => (a.start || '99').localeCompare(b.start || '99'))
          const free = fit(api.state, day).free.reduce((sum, [a, b]) => sum + b - a, 0)
          return `<button class="weekAgenda" data-act="u-go" data-id="${day}">
   <span><b>${weekdays[i]}، ${formatJalali(day, 'monthDay')}</b>${day < api.today ? '' : `<small>${duration(free)} آزاد</small>`}</span>
   ${rows.map((t) => `<span>${safe(t.title)} <bdi>${toPersianDigits(t.start || 'بدون ساعت')}</bdi></span>`).join('') || '<small>برنامه‌ای ثبت نشده</small>'}</button>`
        })
        .join(''),
    )
  }
  function prepare(item) {
    let displayed
    modal(
      'مطالعه تا موعد',
      `
  <p>${safe(item.title)} · ${formatJalali(item.date, 'long')}، ${hours(item)}</p>
  <div class="duo"><label>تعداد جلسه<input type="number" name="count" min="1" max="15" value="3" required></label>
  <label>دقیقه در هر جلسه<input name="length" type="number" min="10" max="180" value="45" required></label></div>
  <small>بازه‌های آزاد ۳۰ روز پیش رو تا موعد بررسی می‌شن. اول در روزهای جدا، بعد در یک روز.</small>
  <div class="blocks" aria-live="polite"></div>`,
      () => {
        const last = displayed
        const slots = preview()
        if (last !== displayed) return invalid('زمان‌های آزاد تغییر کردن. ساعت‌های جدید رو بررسی کن.')
        if (!slots.length) return false
        const seed = Date.now()
        const affected = new Set(slots.map((s) => s.day))
        const plan = api.state
        plan.tasks = plan.tasks.filter((t) => !t.suggested || !affected.has(t.day))
        for (const [i, slot] of slots.entries())
          plan.tasks.push({
            ...slot,
            id: seed + i,
            source: -1,
            priority: 1,
            title: `مطالعهٔ ${item.title.slice(0, 55)} · ${fa(i + 1)}`,
          })
        api.select(slots[0].day)
        location.hash = 'plan'
        notify(`${fa(slots.length)} جلسه ثبت شد.`)
      },
      'ثبت جلسه‌های پیشنهادی',
    )
    function preview() {
      const form = $('dialog form')
      const count = +form.elements.count.value
      const length = +form.elements.namedItem('length').value
      const slots = form.checkValidity() ? studyBlocks(api.state, item, count, length) : []
      displayed = JSON.stringify(slots)
      $('.blocks').innerHTML =
        slots
          .map(
            (s) =>
              `<div class="placement"><span>${dateText(s.day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>${hours(s)}</div>`,
          )
          .join('') +
        (slots.length < count
          ? `<small class="warn">برای ${fa(count - slots.length)} جلسه زمان کافی نیست. مدت رو کم کن یا تعداد رو تغییر بده.</small>`
          : '')
      form.querySelector('.primary').disabled = !slots.length
      return slots
    }
    $('dialog form').oninput = preview
    preview()
  }

  function arrange() {
    const d = api.selected
    const { proposed, missed, free } = fit(api.state, d)
    const desc = `<p>${dateText(d)} · فاصلهٔ بین کارها ${fa(campus().gap)} دقیقه</p>
 <small>برای افزودن مطالعه یکی از زمان‌های آزاد رو انتخاب کن. ساعت‌ها به وقت تهران‌اند.</small>
 <div class="gaps">${free.map(([a, b]) => button('slot', icon('plus', 14) + `<bdi dir="ltr">${toPersianDigits(clock(a) + ' – ' + clock(b))}</bdi>`, a + '|' + b, 'freeSlot')).join('') || 'بازهٔ آزادی باقی نمونده.'}</div>
 ${proposed.length ? '<p>پیشنهاد برای کارهای بدون ساعت، به ترتیب اولویت</p>' : ''}
 ${proposed.map((t) => `<div class="placement"><strong>${safe(t.title)}</strong>${hours(t)}</div>`).join('')}
 ${missed.length ? `<p class="warn">زمان کافی پیدا نشد</p>${missed.map((t) => `<div>${safe(t.title)} · ${duration(t.min)}</div>`).join('')}` : ''}`
    if (!proposed.length)
      return modal(
        'زمان‌های آزاد',
        desc +
          `<p>${missed.length ? 'مدت کارها یا بازهٔ مطالعه رو تغییر بده.' : 'کارهای ساعت‌دار ثابت می‌مونن. یک کار بدون ساعت اضافه کن.'}</p>${button('prefs', 'تنظیمات روز')}`,
      )
    modal(
      'چیدن روز',
      desc,
      () => {
        if (JSON.stringify(fit(api.state, d).proposed) !== JSON.stringify(proposed)) {
          arrange()
          notify('زمان‌های آزاد تغییر کردن. ساعت‌های جدید رو بررسی کن.')
          return false
        }
        for (const t of proposed) {
          const target = api.state.tasks.find((x) => x.id === t.id)
          if (target) Object.assign(target, { start: t.start, suggested: false })
        }
        notify('ساعت‌ها ثبت شدن.')
      },
      'تأیید زمان‌ها',
    )
  }

  function all() {
    return records(campus()).filter((e) => !e.duplicate)
  }
  function nextUp() {
    const now = atTehran()
    for (let offset = 0; offset < 8; offset++) {
      const day = shift(now.day, offset)
      const rows = [...events(campus(), day), ...api.state.tasks.filter((t) => t.day === day && t.start)]
        .filter(
          (t) =>
            t.mark !== 'cancel' &&
            !t.done &&
            (day > now.day || minutes(t.start) + t.min >= minutes(now.time)),
        )
        .sort((a, b) => a.start.localeCompare(b.start))
      if (rows.length) {
        const e = rows[0]
        return (
          (offset === 0
            ? e.start <= now.time
              ? 'الان'
              : 'امروز'
            : offset === 1
              ? 'فردا'
              : weekdays[weekday(day)]) +
          '، ' +
          toPersianDigits(e.start) +
          ' · ' +
          e.title
        )
      }
    }
    return ''
  }
  function board() {
    const c = campus()
    const items = all()
    const rows = items.filter((e) => e.kind === filter && !e.hidden)
    rows.sort((a, b) =>
      a.kind === 'class'
        ? a.day - b.day || a.start.localeCompare(b.start)
        : a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
    )
    const hidden = items.filter((e) => e.hidden)
    const odd = types[parity(c, api.today)]
    return `<section class="campusIntro"><h1>دانشگاه من</h1>
 <p>${odd} · ${formatJalali(api.today, 'long')}</p>
 ${button('new', icon('plus') + 'افزودن', '', 'primary')}</section>
 <div class="columns"><section class="panel term">
 <div class="filters">${Object.entries({
   class: 'کلاس‌ها',
   exam: 'آزمون‌ها',
   due: 'مهلت‌ها',
   note: 'یادداشت‌ها',
 })
   .map(([k, v]) => `<button data-act="u-filter" data-id="${k}" aria-pressed="${k === filter}">${v}</button>`)
   .join('')}</div>
 ${rows.map((e) => eventRow(e, '')).join('') || `<div class="first"><img src="ui/cat.webp" alt=""><h2>اولین ${kinds[filter]} رو اضافه کن</h2>${filter === 'class' ? '<p>برنامهٔ ترم رو از ربات فردوسی یا فایل UniSchedule بگیر.</p>' : ''}${button('edit', 'افزودن ' + kinds[filter])}</div>`}
 ${rows.length ? button('edit', icon('plus', 18) + 'افزودن ' + kinds[filter], '', 'addRow') : ''}
 ${hidden.length ? `<details><summary>پنهان‌شده‌ها (${fa(hidden.length)})</summary>${hidden.map((e) => button('restore', 'بازگردانی ' + safe(e.title), e.index)).join('<br>')}</details>` : ''}
 </section><aside>${sync.panel()}
 <section class="panel termPrefs"><h2>${icon('settings')}برنامهٔ من</h2>
 <p>مطالعه از ${hours({ start: c.start, min: minutes(c.end) - minutes(c.start) })} به وقت تهران</p><small>فاصلهٔ بین کارها ${fa(c.gap)} دقیقه</small>
 ${!c.anchor || c.parityUnknown ? '<small class="warn">نوع هفته تخمینیه. تاریخ مرجع رو بررسی کن.</small>' : ''}
 ${button('prefs', 'تنظیم ساعت و تقویم ترم')}<br><a class="link" href="#plan">رفتن به برنامهٔ روزانه ${icon('next', 16)}</a></section></aside></div>`
  }
  function tools() {
    const deadlines = all()
      .filter((e) => !e.hidden && ['exam', 'due'].includes(e.kind) && e.date >= api.today && !e.done)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
      .slice(0, 3)
    return `<section class="panel campusCard"><div class="sectionHead"><h2>${icon('campus')}دانشگاه</h2><a class="link" href="#campus">مدیریت ${icon('next', 16)}</a></div>
 ${deadlines.map((e) => eventRow(e, '')).join('') || (campus().items.length ? `<p>${types[parity(campus(), api.selected)]} · ${fa(events(campus(), api.selected).filter((e) => e.kind === 'class' && e.mark !== 'cancel').length)} کلاس در روز انتخابی</p>` : `<a href="#campus" class="onboard">${icon('plan')}اتصال به پرتال و ورود برنامهٔ ترم ${icon('next', 16)}</a>`)}</section>`
  }
  function handle(action, value) {
    const [n, day, mark] = String(value || '').split('|')
    const index = n === '' ? undefined : Number(n)
    const c = campus(),
      raw = c.items[index]
    const item = raw && effective(c, raw)
    switch (action) {
      case 'week':
        return weekly()
      case 'go':
        api.select(value)
        break
      case 'filter':
        filter = value
        render()
        return
      case 'prefs':
        return preferences()
      case 'new':
        return modal(
          'افزودن به تقویم',
          `<div class="newItems">${Object.entries(kinds)
            .map(([key, title]) => button('kind', title, key))
            .join(
              '',
            )}</div><a class="link" data-act="close" href="#campus">مدیریت دانشگاه ${icon('next', 16)}</a>`,
        )
      case 'kind':
        return editor(value)
      case 'edit':
        return editor(item?.kind || filter, index)
      case 'info':
        return info(index, day)
      case 'prep': {
        if (['exam', 'due'].includes(item.kind) && !item.done && item.date >= api.today) return prepare(item)
        const d = api.selected > item.date ? api.today : api.selected
        const before = d === item.date ? item.start : undefined
        return editTask({ title: 'مرور ' + item.title.slice(0, 65), day: d, priority: 1, before })
      }
      case 'arrange':
        return arrange()
      case 'slot': {
        const open = fit(api.state, api.selected).free.find(([a, b]) => b === Number(day) && a >= index)
        if (!open) return arrange()
        const [start, end] = open
        return editTask({
          day: api.selected,
          start: clock(start),
          min: Math.min(api.state.focus, end - start),
        })
      }
      case 'mark': {
        const ref = records(c)[index]
        for (const key of [ref.key, ref.alternate].filter(Boolean)) {
          if (mark === 'clear') delete c.marks[key + '|' + day]
          else c.marks[key + '|' + day] = mark
        }
        break
      }
      case 'restore': {
        const patch = c.patches[item.key]
        if (patch?.hidden) {
          delete patch.hidden
          if (!Object.keys(patch).length) delete c.patches[item.key]
        } else delete c.patches[item.key]
        break
      }
      case 'remove':
        return modal(
          item.origin === 'manual' ? 'حذف از برنامه' : 'پنهان کردن',
          `<p>${safe(item.title)}${item.kind === 'class' ? ' در تمام هفته‌ها' : ''} از برنامه کنار گذاشته بشه؟</p>`,
          () => {
            if (item.origin === 'manual') c.items.splice(index, 1)
            else c.patches[item.key] = { ...c.patches[item.key], hidden: true }
          },
          item.origin === 'manual' ? 'حذف' : 'پنهان کن',
        )
      default:
        return sync.handle(action)
    }
    $('dialog').close()
    save()
    render()
  }
  const sent = new Set()
  function reminders() {
    const now = atTehran()
    const c = campus()
    const messages = []
    for (const date of [now.day, shift(now.day, 1)]) {
      const items = [...events(c, date), ...api.state.tasks.filter((t) => t.day === date && t.start)]
      for (const item of items) {
        const remaining = minutes(item.start) + (date === now.day ? 0 : 1440) - minutes(now.time)
        const key = [date, item.id ?? item.key, item.start].join('|')
        if (remaining < 0 || remaining > c.lead || item.done || item.mark || sent.has(key)) continue
        sent.add(key)
        messages.push(item.title + ' · ' + (remaining ? fa(remaining) + ' دقیقه تا شروع' : 'الان'))
      }
    }
    if (messages.length) notify(messages.join('، '))
  }
  return { board, tools, agenda, dayRibbon, handle, nextUp, invalid, reminders, refresh: sync.refresh }
}
