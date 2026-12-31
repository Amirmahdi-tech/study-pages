import { atTehran } from './campus.js'
import { toPersianDigits } from './uni/jalali.js'
export const boundaries = [0, 285, 562, 815, 1062, 1323, 1597, 1881]

export function dayBooks(api, selected) {
  const { state, today, fa, weekdays, dateText, duration } = api
  const days = api.week(selected)
  const values = days.map((d) => state.log[d] || 0)
  const ceiling = Math.max(state.goal, ...values)
  return days.map((date, i) => {
    const value = values[i]
    const tasks = state.tasks
      .filter((t) => t.day === date && !t.suggested)
      .sort((a, b) => (a.start || '99').localeCompare(b.start || '99'))
    const entries = state.sessions
      .filter((s) => atTehran(new Date(s.end)).day === date)
      .reverse()
      .slice(0, 3)
    const future = date > today
    const planned = !value && (tasks.length > 0 || future)
    const items = planned ? tasks.slice(0, 3) : entries
    const heading = planned
      ? tasks.length > 3
        ? 'سه کار اول'
        : 'برنامهٔ روز'
      : entries.length === 3
        ? 'سه نوبت آخر'
        : 'نوبت‌های تمرکز'
    return {
      day: i,
      illustration: [7, 3, 1, 0, 4, 5, 6][i],
      date: dateText(date, { day: 'numeric', month: 'long' }),
      name: weekdays[i],
      value,
      height: 1.88 + (1.07 * value) / ceiling,
      met: value >= state.goal,
      future,
      amount: future ? 'در پیش' : duration(value),
      target: 'هدف روزانه · ' + fa(state.goal) + ' دقیقه',
      percent: Math.min(value / state.goal, 1),
      planned,
      heading,
      levels: values.map((n) => n / ceiling),
      summary: tasks.length
        ? fa(tasks.filter((t) => t.done).length) + ' از ' + fa(tasks.length) + ' کار انجام شده'
        : future
          ? 'هنوز برنامه‌ای نداری'
          : '',
      entries: items.map((e) => [
        e.title,
        planned && e.start ? toPersianDigits(e.start) + ' · ' + duration(e.min) : duration(e.min),
      ]),
      missing: future ? 'از «برنامهٔ روز» شروع کن' : value ? 'فقط مجموع زمان ثبت شده' : 'نوبت کاملی ثبت نشده',
    }
  })
}

export function archiveView(api, days, active, hits) {
  const { icon, safe, fa } = api
  const books = dayBooks(api, days[active])
  const chosen = books[active]
  const shelf = books
    .map(({ day: i, name, height, future, met }) => {
      const first = boundaries[6 - i]
      const width = boundaries[7 - i] - first
      return `<div style="height:${25 * height}%;background-size:${188100 / width}% 100%;background-position:${(100 * first) / (1881 - width)}% center" class="${future ? 'unread' : ''}${i === active ? ' picked' : ''}${met ? ' ribbon' : ''}"><span>${name}</span></div>`
    })
    .join('')
  return `<div class="cabinet">
  <div class="bookWell" aria-hidden="true">
    <div class="flatSet">${shelf}</div>
    <div class="volumeStage"></div>
    <div class="flatSpread"><div><b>${chosen.name} · ${chosen.date}</b><div class="dayPrint" style="background-position:${(chosen.illustration % 2) * 100}% ${(Math.floor(chosen.illustration / 2) * 100) / 3}%"></div><b>${chosen.amount}</b></div>
    <div><b>${chosen.heading}</b>${chosen.entries.map(([name, time]) => `<small>${safe(name)} · ${safe(time)}</small>`).join('') || `<small>${chosen.missing}</small>`}</div></div>
  </div>
  <div class="orbitTools" hidden>
  <button data-act="spin" data-id="-1" aria-label="چرخش به راست">${icon('prev', 20)}</button><span>برای چرخاندن بکش</span>
  <button data-act="spin" data-id="1" aria-label="چرخش به چپ">${icon('next', 20)}</button></div>
  <div class="chart bookSelector">${books.map((b, i) => `<button data-act="inspect" data-id="${days[i]}" aria-label="${b.name}، ${b.amount}" aria-pressed="${i === active}" class="${b.met ? 'bloomed' : ''}"><span>${b.name}<b>${b.future ? '—' : fa(b.value)}</b></span></button>`).join('')}</div>
 </div>
 ${chosen.planned && chosen.entries.length ? `<span hidden id="dayTasks">${chosen.entries.map(([t, time]) => safe(t) + '، ' + safe(time)).join('، ')}</span>` : ''}
 <div class="archiveCaption"><span>${hits ? fa(hits) + ' روز به هدف رسیدی · زمان به دقیقه' : 'زمان تمرکز به دقیقه'}</span><button data-act="jacket" aria-pressed="false" hidden>${icon('cube', 17)}<span>نمای جلد</span></button><button data-act="unbind" ${chosen.planned && chosen.entries.length ? 'aria-describedby="dayTasks"' : ''} aria-expanded="false">${icon('book', 17)}<span>باز کردن کتاب ${chosen.name}</span></button></div>`
}

// Reuse the renderer when selecting days. On week change, release all resources.
export function createArchive(api) {
  let stage,
    model,
    cache,
    preview = false,
    open = false,
    selected = 0
  function jacket(value = !preview) {
    if (!model) return
    if (open) turn()
    preview = value
    const button = api.$('[data-act=jacket]')
    button.setAttribute('aria-pressed', String(preview))
    button.querySelector('span').textContent = preview ? 'بازگشت به قفسه' : 'نمای جلد'
    const cabinet = api.$('.cabinet')
    cabinet.classList.toggle('viewing', preview)
    cabinet.querySelector('.orbitTools').hidden = !preview
    model.examine(preview)
  }
  function turn() {
    if (preview) jacket(false)
    open = !open
    const button = api.$('[data-act=unbind]')
    api.$('.cabinet').classList.toggle('unbound', open)
    button.setAttribute('aria-expanded', String(open))
    button.querySelector('span').textContent = open ? 'بستن کتاب' : 'باز کردن کتاب ' + api.weekdays[selected]
    model?.turn(open)
  }
  function attach(day) {
    const host = api.$('.volumeStage')
    const books = host ? dayBooks(api, day) : null
    const key = books ? JSON.stringify([books, api.state.quiet]) : null
    open = preview = false
    if (!host || key !== cache) {
      model?.dispose()
      model = stage = null
      cache = key
    }
    if (!host) return
    const days = api.week(day)
    selected = days.indexOf(day)
    const cabinet = host.closest('.cabinet')
    cabinet.querySelector('.bookWell').onclick = () => {
      if (open) turn()
    }
    cabinet.onpointermove = (e) => {
      if (open || preview || e.pointerType === 'touch') return
      const r = cabinet.getBoundingClientRect()
      const date = e.target.closest('[data-act=inspect]')?.dataset.id
      model?.hover(days.indexOf(date), 1.6 * ((e.clientX - r.left) / r.width - 0.5))
    }
    cabinet.onpointerleave = () => model?.hover(-1, 0)
    if (stage) {
      host.replaceWith(stage)
      if (model) {
        stage.parentElement.classList.add('rendered')
        api.$('[data-act=jacket]').hidden = false
        model.examine(false)
        model.turn(false)
        model.hover(-1, 0)
        model.select(selected)
      }
      return
    }
    stage = host
    import('./volumes.js')
      .then(async (module) => {
        if (stage !== host) return
        const scene = await module.mountVolumes(host, books, selected, api.state.quiet)
        if (stage !== host) {
          scene?.dispose()
          return
        }
        model = scene
        if (model) api.$('[data-act=jacket]').hidden = false
        model?.select(selected)
        if (open) model?.turn(true)
      })
      .catch(() => {
        /* Day selection and the printed spread work without WebGL. */
      })
  }
  return { turn, attach, jacket, spin: (step) => model?.spin(step) }
}
