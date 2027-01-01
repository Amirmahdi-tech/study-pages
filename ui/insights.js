import { rhythmView } from './rhythm.js'
import { archiveView } from './archive.js'
import { atTehran } from './campus.js'
import { garden } from './scenes.js'

const sum = (values) => values.reduce((a, b) => a + b, 0)
export function weeklyInsights(state, days, today, shift) {
  const values = days.map((day) => state.log[day] || 0)
  const elapsed = days.filter((d) => d <= today)
  const previous = sum(elapsed.map((d) => state.log[shift(d, -7)] || 0))
  const total = sum(values)
  // Historical backups and the 60-session cap can leave some minutes unattributed.
  const available = new Map(days.map((day, i) => [day, values[i]]))
  const courses = new Map()
  for (const task of state.sessions) {
    const date = atTehran(new Date(task.end)).day
    if (!available.get(date)) continue
    const credit = Math.min(task.min, available.get(date))
    courses.set(task.title, (courses.get(task.title) || 0) + credit)
    available.set(date, available.get(date) - credit)
  }
  const subjects = [...courses].sort((a, b) => b[1] - a[1])
  const unknown = sum([...available.values()])
  if (unknown) subjects.push(['بدون جزئیات نوبت', unknown])
  return { values, total, previous, subjects, hits: values.filter((v) => v >= state.goal).length }
}

export function reportView(api, selected, sessions, botanical) {
  const { state, today, week, shift, weekdays, icon, safe, control, fa, dateText, duration, taskRow } = api
  const days = week(selected)
  const { values, total, previous, subjects, hits } = weeklyInsights(state, days, today, shift)
  const done = state.tasks.filter((t) => days.includes(t.day) && t.done)
  const plans = state.tasks.filter((t) => t.day === selected && !t.suggested)
  const active = days.indexOf(selected)
  const current = days.includes(today)
  const visible = days.filter((d) => d <= today).length
  const label = (d) => dateText(d, { day: 'numeric', month: 'long' })
  const difference = total - previous
  const trend = previous
    ? difference === 0
      ? 'برابر با بازهٔ مشابه هفتهٔ قبل'
      : duration(Math.abs(difference)) +
        (difference > 0 ? ' بیشتر' : ' کمتر') +
        ' از ' +
        (current ? 'همین روزها در هفتهٔ قبل' : 'هفتهٔ قبل')
    : visible > 0
      ? total
        ? 'مجموع نوبت‌های کامل این هفته'
        : 'هنوز نوبتی در این هفته ثبت نشده'
      : 'هنوز این هفته شروع نشده'
  const value = values[active]
  const left = state.goal - value
  const detail =
    value >= state.goal
      ? 'هدف روزانه کامل شد'
      : selected === today
        ? duration(left) + ' تا هدف امروز'
        : selected > today
          ? 'در پیش'
          : value
            ? 'کمتر از هدف روزانه'
            : 'نوبت کاملی ثبت نشده'
  const dayLabels = days
    .map(
      (
        d,
        i,
      ) => `<button data-act="inspect" data-id="${d}" aria-label="${dateText(d)}، ${fa(values[i])} دقیقه" aria-pressed="${i === active}" class="${values[i] >= state.goal ? 'bloomed' : ''}">
    <span>${weekdays[i]}<b>${i < visible ? fa(values[i]) : '—'}</b></span></button>`,
    )
    .join('')
  return `<section class="report">
 <div class="insightHead"><h1>آمار مطالعه</h1>
  <div class="stepper">${control('prev', 'هفتهٔ قبل', 'prev')}<b>${label(days[0])} تا ${label(days[6])}</b>${control('next', 'هفتهٔ بعد', 'next')}${!current ? '<button class="link" data-act="thisWeek">این هفته</button>' : ''}</div>
 </div>
 <div class="rangeView ${botanical ? 'botanical' : ''}">
  <div class="reportHeader">
    <div class="weeklyTime"><span>تمرکز این هفته</span><strong>${duration(total)}</strong><p>${trend}</p></div>
    <div class="reportActions"><button data-act="goal">${icon('flag', 18)}<span>هدف روزانه<b>${duration(state.goal)}</b></span>${icon('pen', 15)}</button>
     <button data-act="plot">${icon(botanical ? 'library' : 'leaf', 17)}${botanical ? 'نمای قفسه' : 'نمای باغچه'}</button></div>
  </div>
  ${
    botanical
      ? `<div class="gardenPlot">
  <div class="terrain" aria-hidden="true">${garden(values, state.goal)}</div>
  <div class="chart">${dayLabels}</div>
  </div>
  <div class="plotCaption"><span>تمرکز روزانه به دقیقه</span><span>${hits ? fa(hits) + ' روز به هدف رسیدی' : 'با رسیدن به هدف، گل باز می‌شه'}</span></div>`
      : archiveView(api, days, active, hits)
  }
 </div>
 <div class="logbook">
   <section class="dailyRecord">
     <div class="reportLine dayInsight">
       <div class="dateLeaf"><span>${weekdays[active]}</span><b>${dateText(selected, { day: 'numeric' })}</b><span>${dateText(selected, { month: 'long' })}</span></div>
       <div class="dayTotal" aria-live="polite"><strong>${duration(value)}</strong><small>${detail}</small>
         <div class="inkRule" aria-hidden="true"><i style="width:${Math.min(100, (100 * value) / state.goal)}%"></i></div>
       </div>
       <button class="link" data-act="seeDay">برنامهٔ روز ${icon('next', 16)}</button>
     </div>
     ${sessions(selected, true) || (!value && selected === today ? '<a class="link launchFocus" href="#timer">شروع اولین نوبت امروز</a>' : value ? '<p>برای این روز فقط مجموع زمان ثبت شده.</p>' : `<p>${plans.length ? fa(plans.length) + ' برنامه · ' + duration(sum(plans.map((t) => t.min))) + ' زمان برنامه‌ریزی‌شده' : selected > today ? 'برای این روز می‌تونی برنامه بچینی.' : 'برای این روز برنامه‌ای ثبت نشده.'}</p>`)}
   </section>
   <section class="subjects"><h2>سهم درس‌ها در هفته</h2>
    ${subjects.length ? subjects.map(([t, v], i) => `<div class="lessonShare" style="--share:${(100 * v) / total}%;--tone:${i % 6}"><b>${safe(t)}</b><span>${duration(v)}</span><div class="inkRule" aria-hidden="true"><i></i></div></div>`).join('') : `<p>وقتی یک نوبت تمرکز رو کامل کنی، سهمش از زمان این هفته اینجا میاد.</p><a href="#timer" class="link">انتخاب مطالعه ${icon('next', 16)}</a>`}
   </section>
 </div>
 ${rhythmView(api)}
 ${done.length ? `<section class="panel completedWeek"><h2>${fa(done.length)} برنامهٔ انجام‌شده در هفته</h2>${done.map(taskRow).join('')}</section>` : ''}
 </section>`
}
