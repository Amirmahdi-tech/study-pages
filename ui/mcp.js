import { atTehran, clock, events } from './campus.js'
import { gapsFor } from './rhythm.js'
const prefix = 'darsbarg-mcp-v1:'
const service = 'https://darsbarg-mcp.amirmahdi-farjadi.workers.dev'

export function snapshot({ state, shift }, scopes, now = atTehran()) {
  const days = Array.from({ length: 14 }, (_, i) => shift(now.day, i))
  const data = {}
  if (scopes.includes('availability'))
    data.availability = days.map((day) => ({
      day,
      free: gapsFor(state, day, now).map(([a, b]) => [clock(a), clock(b)]),
    }))
  if (scopes.includes('schedule'))
    data.schedule = days.map((day) => ({
      day,
      items: [
        ...state.tasks
          .filter((t) => t.day === day && !t.suggested)
          .map((t) => ({
            taskId: t.id,
            title: t.title,
            day,
            start: t.start || null,
            minutes: t.min,
            done: !!t.done,
          })),
        ...events(state.campus, day)
          .filter((e) => e.kind !== 'note' && e.mark !== 'cancel')
          .map((e) => ({ kind: e.kind, title: e.title, start: e.start, minutes: e.min })),
      ],
    }))
  if (scopes.includes('totals'))
    data.totals = days.map((_, i) => {
      const day = shift(now.day, i - 13)
      return { day, minutes: state.log[day] || 0 }
    })
  return data
}

async function manage(op, link, body = {}) {
  const response = await fetch(service + '/manage', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(link ? { Authorization: 'Bearer ' + link.admin } : {}),
    },
    body: JSON.stringify({ op, token: link?.token, ...body }),
    signal: AbortSignal.timeout(14000),
  })
  if (response.status === 404 && link) return { expired: true }
  if (!response.ok)
    throw Error(
      response.status === 413
        ? 'حجم برنامه زیاد است. دسترسی‌های کمتری انتخاب کن.'
        : 'اتصال به سرور برقرار نشد.',
    )
  return response.json()
}
function links() {
  const list = []
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue
    try {
      const link = JSON.parse(localStorage.getItem(key))
      if (link.expires <= Date.now()) {
        localStorage.removeItem(key)
        continue
      }
      if (key === prefix + link.token && /^[a-f0-9]{64}$/.test(link.token) && Array.isArray(link.scopes))
        list.push(link)
    } catch {}
  }
  return list.sort((a, b) => b.expires - a.expires)
}
const stamp = (n) =>
  new Date(n).toLocaleString('fa-IR', {
    timeZone: 'Asia/Tehran',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
let stop
export function mountLinks(api, labels, selection) {
  stop?.()
  const { safe, notify, icon, modal } = api
  const box = document.querySelector('#agentLinks')
  const create = document.querySelector('#issueLink')
  const info = document.querySelector('#linkInfo')
  const error = (e) => {
    info.textContent = e.name === 'Error' ? e.message : 'ارتباط با سرور برقرار نشد. دوباره تلاش کن.'
    notify(info.textContent)
  }
  function credentials(link) {
    const url = service + '/mcp/' + link.token
    modal(
      'اتصال به ' + safe(link.name),
      `<p>در تنظیمات ایجنت، نوع اتصال را روی <bdi>Streamable HTTP</bdi> و احراز هویت را روی <bdi>None</bdi> بگذار و لینک را وارد کن.</p>
 <label>لینک محرمانه<input readonly dir="ltr" id="agentURL" value="${url}"></label>
 <button class="primary" id="copyAgent">کپی لینک MCP</button>
 <p>تا ${stamp(link.expires)} به وقت تهران معتبر است. دارندهٔ لینک همین دسترسی‌ها را دارد. آن را در چت یا فایل عمومی قرار نده.</p>
 <details><summary>اتصال با توکن جداگانه</summary><label>آدرس سرور<input readonly dir="ltr" value="${service}/mcp"></label><label>توکن Bearer<input readonly dir="ltr" value="${link.token}"></label></details>`,
    )
    const input = document.querySelector('#agentURL')
    for (const field of document.querySelectorAll('dialog input[readonly]'))
      field.onclick = () => field.select()
    document.querySelector('#copyAgent').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url)
        notify('لینک کپی شد.')
      } catch {
        input.select()
        notify('لینک را کپی کن.')
      }
    }
  }
  create.onclick = async () => {
    const scopes = selection()
    if (!scopes.length) return notify('حداقل یک دسترسی انتخاب کن.')
    const name = document.querySelector('#agentName').value.trim() || 'دستیار مطالعه'
    const hours = Number(document.querySelector('#agentLife').value)
    create.disabled = true
    try {
      if (links().length >= 6) return notify('ابتدا یکی از شش لینک فعال را لغو کن.')
      const result = await manage('create', null, { hours, scopes, snapshot: snapshot(api, scopes) })
      const link = { ...result, name, scopes }
      try {
        localStorage.setItem(prefix + link.token, JSON.stringify(link))
      } catch {
        await manage('revoke', link)
        throw Error('ذخیرهٔ امن لینک در مرورگر ممکن نیست.')
      }
      if (!box.isConnected) return
      credentials(link)
      draw()
    } catch (e) {
      error(e)
    } finally {
      create.disabled = false
    }
  }
  let generation = 0
  async function draw() {
    const current = ++generation
    const stored = links()
    info.textContent = stored.length
      ? 'زمان‌ها به وقت تهران · پیشنهادها در این صفحه هر ۳۰ ثانیه بررسی می‌شوند. تغییر مجوزهای بالا روی لینک قبلی اثر ندارد.'
      : 'هنوز لینکی نساخته‌ای.'
    const cards = await Promise.all(
      stored.map(async (link) => {
        const key = prefix + link.token
        let data
        try {
          data = await manage('check', link)
        } catch {}
        if (data?.expired) {
          localStorage.removeItem(key)
          return
        }
        const card = document.createElement('article')
        card.className = 'grant'
        card.innerHTML = `<header><strong>${safe(link.name)}</strong><small>انقضا · ${stamp(link.expires)}</small></header>
 <p>${link.scopes.map((k) => safe(labels[k])).join('، ')}</p><small>${data ? 'آخرین اشتراک · ' + stamp(data.updated) : 'بررسی اتصال ناموفق بود'}</small>
 <div class="grantActions"><button>${icon('graph', 17)}نمایش لینک</button><button>ارسال آخرین اطلاعات</button><button class="danger">لغو دسترسی</button></div>`
        const [show, sync, revoke] = card.querySelectorAll('button')
        show.onclick = () => credentials(link)
        async function change(op, body) {
          try {
            await manage(op, link, body)
            if (op === 'revoke') localStorage.removeItem(key)
            if (op === 'sync') notify('اطلاعات انتخاب‌شده به‌روز شد.')
            if (box.isConnected) draw()
            else if (document.querySelector('#agentLinks')) api.render()
          } catch (e) {
            error(e)
          }
        }
        sync.onclick = () => change('sync', { snapshot: snapshot(api, link.scopes) })
        revoke.onclick = () =>
          modal(
            'لغو دسترسی',
            `<p>لینک «${safe(link.name)}» و پیشنهادهای بررسی‌نشدهٔ آن حذف شوند؟</p>`,
            () => {
              change('revoke')
              return true
            },
            'لغو دسترسی',
          )
        for (const item of data?.inbox || []) {
          const row = document.createElement('div')
          row.className = 'agentProposal'
          row.innerHTML = `<b>${item.taskId != null ? 'جابه‌جایی' : 'مطالعهٔ جدید'} · ${safe(item.title)}</b><span>${api.dateText(item.day)} · <bdi>${safe(item.start)}</bdi> · ${api.fa(item.minutes)} دقیقه</span><div class="grantActions"><button class="primary">بررسی و ثبت</button><button>رد پیشنهاد</button></div>`
          const [accept, reject] = row.querySelectorAll('button')
          const dismiss = () => change('dismiss', { id: item.id })
          reject.onclick = dismiss
          accept.onclick = () => {
            if (Date.now() >= link.expires || !localStorage.getItem(key))
              return notify('اعتبار لینک تمام شده.')
            const task = api.state.tasks.find((t) => t.id === item.taskId)
            if (
              item.taskId != null &&
              (!task ||
                task.done ||
                task.day !== item.previousDay ||
                (task.start || null) !== item.previousStart ||
                task.title !== item.title ||
                task.min !== item.minutes)
            )
              return notify('این کار تغییر کرده است. برنامه را به‌روز کن و پیشنهاد تازه بگیر.')
            api.editTask(
              { ...task, title: item.title, day: item.day, min: item.minutes, start: item.start },
              dismiss,
            )
          }
          card.append(row)
        }
        return card
      }),
    )
    if (box.isConnected && generation === current) box.replaceChildren(...cards.filter(Boolean))
  }
  document.querySelector('#checkAgents').onclick = () => draw().catch(error)
  const interval = setInterval(() => {
    if (!box.isConnected) stop()
    else if (
      !document.hidden &&
      !document.querySelector('dialog').open &&
      !box.contains(document.activeElement)
    )
      draw().catch(error)
  }, 30000)
  stop = () => clearInterval(interval)
  draw().catch(error)
}
