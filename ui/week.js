import {
  atTehran,
  clock,
  minutes,
  events,
  fit,
  kinds,
  weekday,
  getHolidayInfo,
  parity,
  types,
} from './campus.js'
import { toPersianDigits as digits } from './uni/jalali.js'

const labels = { study: 'مطالعه', ...kinds }
const symbols = { study: 'book', class: 'campus', exam: 'plan', due: 'clock', note: 'list' }
const stamp = (m) => digits(m === 1440 ? '24:00' : clock(m))
const interval = (e) =>
  `<bdi dir="ltr">${digits(e.start)}${e.min ? ' – ' + stamp(minutes(e.start) + e.min) : ''}</bdi>`
const eventName = (e) => labels[e.kind || 'study'] + '، ' + e.title
const openNow = (item, day) => (item.kind ? ['u-info', item.index + '|' + day] : ['details', item.id])

// Point events and short sessions need a touch target without reserving
// fictitious study time. Collapse only their visual overlaps into a chooser.
export function layoutDay(items) {
  const groups = []
  for (const item of [...items].sort((a, b) => a.start.localeCompare(b.start))) {
    const from = minutes(item.start)
    const top = Math.min(from, 1410)
    const bottom = Math.max(from + item.min, top + 30)
    const group = groups.at(-1)
    if (group && top < group.bottom) {
      group.bottom = Math.max(bottom, group.bottom)
      group.items.push(item)
    } else groups.push({ top, bottom, items: [item] })
  }
  return groups
}
export function timetable(plan, days, now = atTehran()) {
  let begin = minutes(plan.campus.start)
  let end = minutes(plan.campus.end)
  const columns = days.map((date) => {
    const tasks = plan.tasks.filter((t) => t.day === date)
    const items = [...events(plan.campus, date), ...tasks.filter((t) => t.start)]
    const unscheduled = tasks.filter((t) => !t.start)
    const groups = layoutDay(items)
    if (groups.length) {
      begin = Math.min(begin, groups[0].top)
      end = Math.max(end, groups.at(-1).bottom)
    }
    const free = fit(plan, date, now).free
    const available = free.reduce((total, [a, b]) => total + b - a, 0)
    return { date, groups, unscheduled, items, free, available, holiday: getHolidayInfo(date) }
  })
  return { columns, begin: Math.floor(begin / 60) * 60, end: Math.ceil(end / 60) * 60 }
}

export function createWeek(api) {
  const { $, safe, fa, icon, dateText, weekdays, duration, modal, render, notify } = api
  let mode = 'passes',
    showFree = false,
    wide = false,
    zoom = false,
    folded = false,
    model,
    train,
    styleKey,
    sequence = 0,
    scroll
  try {
    folded = localStorage.getItem('darsbarg-landscape') === 'off'
  } catch {}
  const act = (action, id = '') => `data-act="w-${action}" data-id="${id}"`
  const pressed = (condition) => `aria-pressed="${condition}"`
  const dname = (date) => dateText(date, { day: 'numeric', month: 'long' })
  const selected = () => weekday(api.selected)
  const hours = (m) =>
    m >= 60
      ? fa(Math.floor(m / 60)) + (m % 60 ? ' ساعت و ' + fa(m % 60) + ' دقیقه' : ' ساعت')
      : fa(m) + ' دقیقه'
  const pos = (a, b) => `top:${(a - model.begin) / 60}em;height:${(b - a) / 60}em`
  function legend() {
    return Object.entries(labels)
      .map(([kind, name]) => `<span class="wk-${kind}"><i></i>${name}</span>`)
      .join('')
  }
  function dayTab(c, i, short = false) {
    const today = c.date === api.today
    const hint = c.holiday.holiday ? c.holiday.name : ''
    const free =
      c.date >= api.today
        ? c.available >= 60
          ? stamp(c.available) + ' آزاد'
          : hours(c.available) + ' آزاد'
        : ''
    const sub = hint || free || fa(c.items.length + c.unscheduled.length) + ' مورد'
    return `<button ${act('pick', i)} ${pressed(api.selected === c.date)}
    class="railDay ${today ? 'isToday' : ''} ${hint ? 'isHoliday' : ''}"
    aria-label="${safe([dateText(c.date), hint, free].filter(Boolean).join('، '))}" title="${safe(hint || free || dateText(c.date))}">
      <span>${weekdays[i]} <b>${dateText(c.date, { day: 'numeric' })}</b></span>
      ${!short ? `<small>${safe(sub)}</small>` : ''}
    </button>`
  }
  function block(g, i, j) {
    const e = g.items[0],
      multi = g.items.length > 1
    const kind = e.kind || 'study'
    const span = g.bottom - g.top
    const title = multi ? fa(g.items.length) + ' رویداد' : e.title
    const label = g.items.map((t) => eventName(t) + '، ' + digits(t.start)).join(' / ')
    const state =
      e.mark === 'cancel'
        ? 'لغو شده'
        : e.done
          ? 'انجام شده'
          : e.mark === 'present'
            ? 'حاضر'
            : e.mark === 'absent'
              ? 'غایب'
              : ''
    return `<button ${act('entry', i + '|' + j)} class="timeBlock wk-${kind} ${span < 55 ? 'short' : ''} ${multi ? 'grouped' : state ? 'pastMark' : ''}" style="${pos(g.top, g.bottom)}" title="${safe(label)}" aria-label="${safe(label)}">
     <span class="blockBody">
       <strong>${icon(multi ? 'list' : symbols[kind], 15)}<span>${safe(title)}</span></strong>
       <small>${multi ? g.items.map((t) => safe(t.title)).join('، ') : interval(e)}</small>
       ${!multi && span >= 85 ? `<small>${safe(state || e.place || e.teacher || '')}</small>` : ''}
     </span>
     <span class="tinyBlock">${multi ? fa(g.items.length) : icon(symbols[kind], 16)}<small>${digits(e.start)}</small></span>
   </button>`
  }
  function grid() {
    const { columns, begin, end } = model
    const ticks = Array.from(
      { length: (end - begin) / 60 },
      (_, i) => `<div><bdi>${stamp(begin + 60 * i)}</bdi></div>`,
    ).join('')
    const unscheduled = columns.some((c) => c.unscheduled.length)
    return `<div class="wkScroller ${wide ? 'wide' : ''}" tabindex="0" aria-label="جدول زمان‌بندی هفتگی">
   <table class="weekTable" aria-label="برنامهٔ هفته به وقت تهران">
    <colgroup><col class="clockCol"><col span="7"></colgroup>
    <thead><tr><th scope="col">${icon('clock', 17)}</th>${columns.map((c, i) => `<th scope="col">${dayTab(c, i)}</th>`).join('')}</tr></thead>
    <tbody>
    ${
      unscheduled
        ? `<tr class="loose"><th scope="row">بدون<br>ساعت</th>${columns
            .map((c, i) => {
              const n = c.unscheduled.length
              const suggested = n && c.unscheduled.every((t) => t.suggested)
              return `<td>${n ? `<button ${act('loose', i)} title="${safe(c.unscheduled.map((t) => t.title).join('، '))}">${fa(n)}<span> ${suggested ? 'پیشنهاد' : 'مطالعه'}</span></button>` : ''}</td>`
            })
            .join('')}</tr>`
        : ''
    }
    <tr><th scope="row" class="wkAxis">${ticks}</th>
    ${columns
      .map(
        (c, i) => `<td data-day="${i}" class="timed ${c.date === api.selected ? 'picked' : ''}">
      <div class="dayLane" style="height:${(end - begin) / 60}em">
      ${spaces(c, i)}
      ${c.groups.map((g, j) => block(g, i, j)).join('')}
      ${c.date === api.today ? '<div class="timePin" hidden></div>' : ''}
      </div></td>`,
      )
      .join('')}
    </tr></tbody></table></div>`
  }
  function spaces(c, i) {
    return c.free
      .map(([start, end]) => {
        const title = 'افزودن مطالعه، ' + weekdays[i] + ' از ' + stamp(start) + ' تا ' + stamp(end)
        return `<button class="openTime" ${act('gap', [i, start, end].join('|'))} style="${pos(start, end)}" aria-label="${title}" title="${title}">
       <span>${icon('plus', 15)}${end - start >= 50 ? `<bdi dir="ltr">${stamp(start)} – ${stamp(end)}</bdi>` : ''}</span>
     </button>`
      })
      .join('')
  }
  function travelBoard() {
    return `<div class="routeScroll" tabindex="0" aria-label="جدول مسیر روزها">
    <table class="ticketTable" aria-label="برنامهٔ هفته به ترتیب ساعت">
      <thead><tr>${model.columns
        .map(
          (c, i) => `<th scope="col">
        <button class="railDay flap" ${act('pick', i)} ${pressed(api.selected === c.date)} aria-label="${safe(dateText(c.date))}">
        <span class="wName">${weekdays[i]}</span><b>${dateText(c.date, { day: 'numeric' })}</b>
        </button></th>`,
        )
        .join('')}</tr></thead>
      <tbody><tr>${model.columns.map((c, i) => `<td class="passCell ${i === selected() ? 'picked' : ''}" data-day="${i}">${pass(c, i)}</td>`).join('')}</tr></tbody>
    </table></div>`
  }
  function pass(c, i) {
    const events = c.groups.flatMap((g) => g.items)
    const rows = [...events, ...c.unscheduled]
    const past = c.date < api.today
    const details = c.holiday.holiday && c.holiday.name !== 'جمعه' ? c.holiday.name : ''
    const top = `<button ${act('pick', i)} class="stamp" title="${safe(dateText(c.date))}" aria-label="انتخاب ${weekdays[i]}"><span class="postArt" style="--cx:${i % 2 ? 99 : 1}%;--cy:${[1.3, 33.8, 66.2, 98.7][Math.floor(i / 2)]}%"></span></button>`
    const printed = rows
      .map((e, j) => {
        const kind = e.kind || 'study'
        const state =
          e.mark === 'cancel'
            ? 'لغو شده'
            : e.mark === 'absent'
              ? 'غایب'
              : e.mark === 'present'
                ? 'حاضر'
                : e.done
                  ? 'انجام شد'
                  : ''
        const subtitle = state || e.place || ''
        return `<button ${act('stop', i + '|' + j)} class="passStop wk-${kind} ${e.mark === 'cancel' || e.done ? 'checkedStop' : ''}" title="${safe(eventName(e))}">
       <span class="stopMeta">${icon(symbols[kind], 14)}${e.start ? interval(e) : e.suggested ? 'پیشنهاد' : 'بدون ساعت'}</span>
       <strong>${safe(e.title)}</strong>
       ${subtitle ? `<small>${safe(subtitle)}</small>` : ''}
     </button>`
      })
      .join('')
    const summary = past
      ? fa(rows.filter((e) => !e.suggested).length) + ' برنامه'
      : c.available
        ? hours(c.available) + ' آزاد'
        : 'بدون وقت آزاد'
    return `<div class="passSheet">${top}
    <div class="stubInfo"><span class="freeCaption">${summary}</span>
      ${details ? `<small title="${safe(details)}">${safe(details)}</small>` : ''}
    </div>
    <div aria-hidden="true" class="punch"></div>
    <div class="routeLine">${printed || `<button class="unscripted" ${act('add', i)}>${icon('plus', 16)} ${past ? 'ثبت برنامه' : 'افزودن برنامه'}</button>`}</div>
    <button class="ticketEnd" ${act('day', i)} title="برنامهٔ ${weekdays[i]}" aria-label="برنامهٔ روز ${safe(dateText(c.date))}">
      <span class="codeLines" aria-hidden="true"></span>
      ${icon('next', 16)}
    </button>
   </div>`
  }

  function list() {
    return `<div class="weekList">${model.columns
      .map((c, i) => {
        const rows = [...c.items.sort((a, b) => a.start.localeCompare(b.start)), ...c.unscheduled]
        return `<section><button class="weekAgenda" ${act('day', i)}>
      <strong>${weekdays[i]}، ${dname(c.date)}</strong>
      <small>${c.date < api.today ? '' : duration(c.available) + ' آزاد'}</small>${icon('next', 16)}</button>
      <div>${
        rows
          .map((t) => {
            const [action, id] = openNow(t, c.date)
            return `<button class="listItem wk-${t.kind || 'study'}" data-act="${action}" data-id="${id}">
        ${t.start ? interval(t) : t.suggested ? 'پیشنهاد' : 'بدون ساعت'}
        <b>${safe(t.title)}${t.mark === 'cancel' ? ' · لغو شده' : t.done ? ' · انجام شد' : ''}</b></button>`
          })
          .join('') || `<button class="link" ${act('add', i)}>${icon('plus', 17)}افزودن برنامه</button>`
      }</div>
     </section>`
      })
      .join('')}</div>`
  }
  function selectedTools() {
    const day = api.selected
    return `<a href="#plan" class="link">برنامهٔ ${weekdays[selected()]} ${icon('next', 15)}</a>
   ${day >= api.today ? `<button data-act="u-arrange">${icon('clock', 16)}چیدن روز</button>` : ''}`
  }
  function view() {
    const days = api.week(api.selected)
    model = timetable(api.state, days)
    const last = dateText(days[6], { day: 'numeric', month: 'long', year: 'numeric' })
    const label = dname(days[0]) + ' تا ' + last
    const showGrid = mode === 'grid'
    const hasEvents = model.columns.some((c) => c.items.length)
    return `<div class="weekHeading">
    <h1>برنامهٔ هفتگی</h1>
    <div class="weekRange">${api.control('prev', 'هفتهٔ قبل', 'prev')}<button data-act="date">${label}</button>${api.control('next', 'هفتهٔ بعد', 'next')}
    <button data-act="today" class="wkToday">امروز</button></div>
    <div class="wkModes" role="group" aria-label="نوع نمایش برنامه">
      <button ${act('passes')} ${pressed(mode === 'passes')}>${icon('ticket', 18)}بلیت‌ها</button>
      <button ${act('grid')} ${pressed(showGrid)}>${icon('grid', 17)}ساعتی</button>
      <button ${act('list')} ${pressed(mode === 'list')}>${icon('list', 17)}فهرست</button>
    </div>
    <button class="primary" aria-label="افزودن برنامه" ${act('add')}>${icon('plus', 18)}افزودن</button>
    </div>
    <section class="weekPanel mode-${mode} ${showFree ? 'highlightFree' : ''}">
    ${
      !folded
        ? `<div class="trainScene">
      <div class="railMount" aria-hidden="true"></div>
      <div class="railView">
        <button ${act('zoom')} aria-label="نمای نزدیک قطار" aria-pressed="false" title="نمای نزدیک قطار" hidden>${icon('cube', 19)}</button>
        <button ${act('fold')} aria-label="بستن منظره" title="بستن منظره">${icon('close', 18)}</button>
      </div>
      <small class="dragHint">برای چرخش، تصویر رو بکش.</small>
    </div>`
        : ''
    }
    <div class="railDays ${showGrid ? 'mobileRail' : ''}">${model.columns.map((c, i) => dayTab(c, i, true)).join('')}</div>
    <div class="weekBar">
     <div class="wkLegend">${legend()}</div>
     <div class="wkActions">
      ${folded ? `<button ${act('fold')} title="نمایش قطار" aria-label="نمایش قطار">${icon('cube', 19)}</button>` : ''}
      ${
        showGrid
          ? `<button class="wkWide" ${act('wide')} ${pressed(wide)} aria-label="تغییر اندازهٔ ستون‌ها">${icon('expand', 16)}</button>
      <button ${act('free')} ${pressed(showFree)}>${icon('open', 16)}وقت آزاد</button>`
          : ''
      }
      <span class="selectedTools">${selectedTools()}</span>
     </div>
    </div>
    ${showGrid && !hasEvents ? `<div class="wkEmpty"><span>هنوز ساعتی برای این هفته ثبت نکردی.</span><a href="#campus">ورود برنامهٔ دانشگاه ${icon('next', 15)}</a></div>` : ''}
    ${mode === 'passes' ? travelBoard() : showGrid ? grid() : list()}
    <footer><span>${types[parity(api.state.campus, api.selected)]}${!api.state.campus.anchor ? ' (تخمینی)' : ''} · به وقت تهران</span>
    <button class="link" data-act="u-prefs">${icon('settings', 16)}تنظیم برنامه‌ریزی</button></footer></section>`
  }

  function tick() {
    if (!model || !$('.weekPage')) return
    const now = atTehran()
    const pin = $('.timePin')
    const n = minutes(now.time)
    if (pin) {
      pin.hidden = n < model.begin || n >= model.end
      pin.style.top = (n - model.begin) / 60 + 'em'
      pin.title = 'اکنون ' + digits(now.time)
    }
    const i = model.columns.findIndex((c) => c.date === now.day)
    if (i === -1 || mode === 'list') return
    const c = model.columns[i]
    const free = fit(api.state, c.date, now).free
    if (JSON.stringify(c.free) === JSON.stringify(free)) return
    c.free = free
    c.available = free.reduce((sum, [a, b]) => sum + b - a, 0)
    if (mode === 'passes') {
      const heading = $(`.passCell[data-day="${i}"] .freeCaption`)
      if (heading) heading.textContent = c.available ? hours(c.available) + ' آزاد' : 'بدون وقت آزاد'
      return
    }
    const lane = $(`.timed[data-day="${i}"] .dayLane`)
    if (!lane) return
    const focus = lane.querySelector('.openTime:focus')
    lane.querySelectorAll('.openTime').forEach((e) => e.remove())
    lane.insertAdjacentHTML('afterbegin', spaces(c, i))
    if (focus) lane.querySelector('.openTime')?.focus({ preventScroll: true })
    const header = $(`.weekTable .railDay[data-id="${i}"] small`)
    if (header && !c.holiday.holiday)
      header.textContent = (c.available >= 60 ? stamp(c.available) : hours(c.available)) + ' آزاد'
  }
  function zoomTo(enabled) {
    zoom = enabled
    const scene = $('.trainScene')
    if (!scene) return
    scene.classList.toggle('closeup', zoom)
    const btn = $('[data-act="w-zoom"]')
    btn.setAttribute('aria-pressed', zoom)
    btn.title = zoom ? 'بازگشت به منظره' : 'نمای نزدیک قطار'
    btn.setAttribute('aria-label', btn.title)
    btn.innerHTML = icon(zoom ? 'reset' : 'cube', 19)
    train?.closeup(zoom)
  }
  function centerDay() {
    const pane = $('.wkScroller,.routeScroll')
    const cell = $('.timed.picked,.passCell.picked')
    if (!cell || !pane || pane.scrollWidth <= pane.clientWidth) return
    const box = cell.getBoundingClientRect(),
      bounds = pane.getBoundingClientRect()
    pane.scrollLeft +=
      box.x + box.width / 2 - bounds.x - (bounds.width - ($('.wkAxis')?.clientWidth || 0)) / 2
  }
  function pick(i) {
    api.select(model.columns[i].date)
    train?.select(i)
    document
      .querySelectorAll('.railDay')
      .forEach((btn) => btn.setAttribute('aria-pressed', Number(btn.dataset.id) === i))
    document
      .querySelectorAll('.timed,.passCell')
      .forEach((el) => el.classList.toggle('picked', Number(el.dataset.day) === i))
    $('.selectedTools').innerHTML = selectedTools()
    centerDay()
  }
  function beforeRender() {
    const pane = $('.wkScroller,.routeScroll')
    const picked = pane?.querySelector('.picked')
    scroll = pane && {
      mode: pane.matches('.wkScroller') ? 'grid' : 'passes',
      top: pane.scrollTop,
      left: pane.scrollLeft,
      day: model.columns[picked?.dataset.day]?.date,
    }
  }
  function afterRender() {
    const id = ++sequence
    const host = $('.railMount')
    const key = String(api.state.dark) + ':' + Boolean(api.state.quiet)
    if (!host || styleKey !== key) {
      train?.destroy()
      train = null
      styleKey = key
    }
    if (!$('.weekPage')) {
      model = null
      zoom = false
      mode = 'passes'
      return
    }
    const pane = $('.wkScroller,.routeScroll')
    if (pane && scroll && scroll.day === api.selected && scroll.mode === mode) {
      pane.scrollTop = scroll.top
      pane.scrollLeft = scroll.left
    } else centerDay()
    tick()
    if (!host) return
    function activate() {
      if (!train) return
      host.classList.add('ready')
      $('[data-act="w-zoom"]').hidden = false
      zoomTo(zoom)
    }
    if (train) {
      train.attach(host)
      train.select(selected())
      activate()
    } else
      import('./railway.js')
        .then(({ mountTrain }) => {
          if (id !== sequence || !host.isConnected) return
          train = mountTrain(host, {
            day: selected(),
            dark: api.state.dark,
            quiet: !!api.state.quiet,
            onDay: pick,
          })
          activate()
        })
        .catch(() => {
          host.classList.remove('ready')
        })
  }
  function choices(date, rows, title, tools = '') {
    modal(
      title,
      rows
        .map((t) => {
          const [action, id] = openNow(t, date)
          return `<button data-act="${action}" data-id="${id}" class="choiceRow wk-${t.kind || 'study'}">
        ${icon(symbols[t.kind || 'study'], 18)}<span>${safe(t.title)}</span>${t.start ? interval(t) : duration(t.min)}</button>`
        })
        .join('') + tools,
    )
  }
  function addMenu() {
    modal(
      'افزودن برای ' + dname(api.selected),
      `<div class="newItems"><button class="link" data-act="add">${icon('book', 17)}مطالعه</button>${Object.entries(
        kinds,
      )
        .map(
          ([kind, name]) =>
            `<button class="link" data-act="u-kind" data-id="${kind}">${icon(symbols[kind], 17)}${name}</button>`,
        )
        .join('')}</div>`,
    )
  }
  function handle(action, value, button, event) {
    const [i, j, k] = value.split('|').map(Number)
    const column = model?.columns[i]
    switch (action) {
      case 'passes':
      case 'grid':
      case 'list':
        if (mode === action) return
        mode = action
        return render()
      case 'zoom':
        return zoomTo(!zoom)
      case 'fold':
        folded = !folded
        zoom = false
        try {
          localStorage.setItem('darsbarg-landscape', folded ? 'off' : 'on')
        } catch {}
        return render()
      case 'wide':
        wide = !wide
        $('.wkScroller').classList.toggle('wide', wide)
        button.setAttribute('aria-pressed', wide)
        return centerDay()
      case 'free':
        showFree = !showFree
        $('.weekPanel').classList.toggle('highlightFree', showFree)
        button.setAttribute('aria-pressed', showFree)
        return
      case 'pick':
        return pick(i)
      case 'day':
        pick(i)
        location.hash = 'plan'
        return
      case 'add':
        if (value) pick(i)
        return addMenu()
      case 'entry': {
        pick(i)
        const items = column.groups[j].items
        if (items.length > 1) return choices(column.date, items, 'رویدادهای ' + dname(column.date))
        const [act, id] = openNow(items[0], column.date)
        return api.handle(act, id)
      }
      case 'stop': {
        pick(i)
        const row = [...column.groups.flatMap((g) => g.items), ...column.unscheduled][j]
        const [action, id] = openNow(row, column.date)
        return api.handle(action, id)
      }
      case 'loose':
        pick(i)
        return choices(
          column.date,
          column.unscheduled,
          'مطالعه‌های بدون ساعت',
          column.date < api.today ? '' : '<button class="primary" data-act="u-arrange">چیدن روز</button>',
        )
      case 'gap': {
        // Recheck time on activation, in case the tab was asleep.
        const fresh = fit(api.state, column.date).free.find(([a, b]) => b === k && a >= j)
        if (!fresh) {
          tick()
          return notify('این بازه گذشته. یک زمان دیگه انتخاب کن.')
        }
        const [start, end] = fresh
        const box = button.getBoundingClientRect()
        const asked = event.detail
          ? j + Math.floor((((event.clientY - box.y) / box.height) * (k - j)) / 15) * 15
          : start
        const min = Math.min(api.state.focus, end - start)
        const from = Math.max(start, Math.min(end - min, asked))
        pick(i)
        return api.editTask({ day: column.date, start: clock(from), min })
      }
    }
  }
  return { view, beforeRender, afterRender, handle, tick }
}
