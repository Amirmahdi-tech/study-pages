import { importPlan } from './campus.js'
export function createSync(api, button) {
  const { $, safe, fa, icon, modal, render, save, notify, readSaved, restore } = api
  const key = 'darsbarg-connection'
  let connection = null,
    status = '',
    busy = false,
    last = 0
  function decode(code) {
    const parts = /^(https:\/\/[^\s/@?#]+)\s+([0-9a-f]{64})$/.exec(code.trim())
    if (!parts || new URL(parts[1]).origin !== parts[1]) throw Error('کد کامل پنل ربات رو وارد کن.')
    return { origin: parts[1], token: parts[2] }
  }
  try {
    connection = decode(sessionStorage.getItem(key) || localStorage.getItem(key) || '')
  } catch {}
  function store(link, remember) {
    connection = link
    try {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
      if (link) (remember ? localStorage : sessionStorage).setItem(key, link.origin + ' ' + link.token)
    } catch {
      notify('اتصال فقط تا بستن صفحه فعاله.')
    }
  }

  function panel() {
    const c = api.state.campus
    const syncTime = c.fumUpdated
      ? new Date(c.fumUpdated).toLocaleString('fa-IR', {
          timeZone: 'Asia/Tehran',
          dateStyle: 'short',
          timeStyle: 'short',
        })
      : ''
    let local = false
    try {
      local = !!localStorage.getItem('uni_schedule_db')
    } catch {}
    const tool = (action, iconName, title, info) =>
      button(
        action,
        icon(iconName, 20) + '<span>' + title + '<small>' + info + '</small></span>' + icon('next', 16),
      )
    return `<section class="panel sync">
 <div class="dispatch">
 <div class="postage" aria-hidden="true"><i></i><svg viewBox="0 0 118 60"><g fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="86" cy="30" r="27"/><circle cx="86" cy="30" r="22"/><path d="M68 20h36M68 40h36M69 31h33M2 21Q15 10 32 21T62 21 M2 29Q15 18 32 29T62 29 M2 37Q15 26 32 37T62 37"/></g></svg></div>
 <h2>دریافت برنامه</h2><p>${connection ? 'ربات فردوسی متصله' : 'کلاس‌ها و مهلت‌های فردوسی'}</p>
 ${connection ? `<div class="duo">${button('refresh', 'به‌روزرسانی', '', 'primary')}${button('disconnect', 'قطع اتصال')}</div>` : button('link', 'اتصال به ربات ' + icon('next', 15), '', 'primary')}
 </div>
 ${syncTime ? `<small>آخرین دریافت ربات · ${safe(syncTime)}</small>` : ''}
 <small class="syncStatus" role="status">${safe(status)}</small>
 <div class="importTools">
 ${tool('file', 'upload', 'ورود فایل', 'UniSchedule یا نسخهٔ پشتیبان')}
 ${local ? tool('local', 'book', 'دریافت ترم فعال', 'از همین مرورگر') : ''}
 ${tool('data', 'library', 'پشتیبان و انتقال', 'ذخیره و بازیابی برنامه')}
 </div></section>`
  }
  function message(value) {
    status = value
    const el = $('.syncStatus')
    if (el) el.textContent = value
    else if (value) notify(value)
  }
  async function request(link, path = '', body, revision) {
    let res
    try {
      res = await fetch(link.origin + '/api/planner' + path, {
        method: body ? 'PUT' : 'GET',
        headers: {
          Authorization: 'Bearer ' + link.token,
          ...(body ? { 'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' } : {}),
        },
        mode: 'cors',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        redirect: 'error',
        credentials: 'omit',
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(14000),
      })
    } catch {
      throw Error('ارتباط با ربات برقرار نشد. اتصال و آدرس رو بررسی کن.')
    }
    if (!res.ok)
      throw Error(
        {
          401: 'کد نامعتبر یا منقضی شده. اتصال رو قطع کن و یک کد تازه بگیر.',
          409: 'پشتیبان تغییر کرده. دوباره نسخهٔ فعلی رو بررسی کن.',
          413: 'حجم پشتیبان بیش از ۳۸۴ کیلوبایته.',
        }[res.status] || 'ربات نتونست درخواست رو کامل کنه.',
      )
    return res.json()
  }
  function commit({ next, stats }) {
    api.state.campus = next
    if (next.items.length) api.state.tasks = api.state.tasks.filter((t) => !t.suggested)
    notify('تقویم به‌روز شد.')
    status = stats.skipped ? `${fa(stats.skipped)} ردیف نامعتبر کنار گذاشته شد.` : 'تقویم به‌روز شد.'
  }
  function preview(raw, connected) {
    const result = importPlan(raw, api.state.campus)
    const { stats, next } = result
    const before = JSON.stringify(api.state.campus)
    const counts = Object.entries({
      added: 'جدید',
      updated: 'تطبیق با برنامهٔ قبلی',
      removed: 'حذف از منبع قبلی',
      kept: 'شخصی‌سازی حفظ‌شده',
      skipped: 'نامعتبر',
    })
      .map(([k, title]) => `<span>${fa(stats[k])} ${title}</span>`)
      .join('')
    modal(
      'بررسی برنامهٔ ورودی',
      `<div class="gaps">${counts}</div>
 <p>بعد از تأیید، برنامه‌های دستی و تغییرات شخصی باقی می‌مونن. پیشنهادهای اولیهٔ استفاده‌نشده کنار می‌رن.</p>
 ${raw.format === 'fum-planner-1' && raw.classes === null ? '<small class="warn">هنوز برنامهٔ کلاسی از ربات نرسیده.</small>' : ''}
 <div class="previewEntries">${next.items
   .filter((e) => e.origin === (raw.format === 'fum-planner-1' ? 'fum' : 'uni'))
   .slice(0, 12)
   .map((e) => `<div>${safe(e.title)} · ${safe(e.start)}</div>`)
   .join('')}</div>`,
      () => {
        if (before !== JSON.stringify(api.state.campus)) {
          notify('تقویم تغییر کرده، دوباره بررسی کن.')
          return
        }
        connected?.()
        commit(result)
      },
      'تأیید و ادغام',
    )
  }
  async function refresh(force = false) {
    if (!connection || busy || $('dialog').open || (!force && Date.now() - last < 900000)) return
    last = Date.now()
    busy = true
    const link = connection
    if (force) message('در حال دریافت…')
    try {
      const raw = await request(link)
      if (connection !== link || $('dialog').open) return
      if (raw.format !== 'fum-planner-1') throw Error('پاسخ معتبر نیست.')
      const result = importPlan(raw, api.state.campus)
      if (force) {
        message('')
        preview(raw)
        return
      }
      const pending = result.stats.removed || result.stats.skipped
      if (pending) {
        const keep = new Set(result.next.items.map((e) => e.key))
        result.next.items.push(...api.state.campus.items.filter((e) => !keep.has(e.key)))
        if (result.next.items.length > 2000) return message('برای ادامه، تغییرات رو دستی بررسی کن.')
      }
      api.state.campus = result.next
      status = pending
        ? 'برای بررسی ردیف‌های حذف‌شده یا ناقص، به‌روزرسانی رو بزن.'
        : 'آخرین برنامهٔ ربات دریافت شد.'
      save()
      render()
    } catch (error) {
      message(error.message)
    } finally {
      busy = false
    }
  }
  function linkDialog() {
    modal(
      'اتصال به ربات فردوسی',
      `
  <p>در پنل مدیریت ربات، بخش وضعیت، «ساخت کد اتصال» رو بزن. فقط کد درس‌برگ رو وارد کن.</p>
  <label>کد خصوصی<input dir="ltr" name="code" type="password" autocomplete="off" required></label>
  <small>برنامه و تکلیف‌ها هنگام باز کردن درس‌برگ و هر ۱۵ دقیقه از ربات دریافت می‌شن. رمز دانشگاه رو اینجا ننویس.</small>
  <label class="checkline"><input name="keep" type="checkbox">روی دستگاه شخصی من به خاطر بسپار</label>
  <small role="alert" class="warn"></small>`,
      (data) => {
        const form = $('dialog form')
        const submit = form.querySelector('.primary')
        submit.disabled = true
        submit.textContent = 'در حال دریافت…'
        Promise.resolve()
          .then(async () => {
            const link = decode(data.code)
            const raw = await request(link)
            if (raw.format !== 'fum-planner-1') throw Error('پاسخ معتبر نیست.')
            if (form.isConnected && $('dialog').open)
              preview(raw, () => {
                last = Date.now()
                store(link, !!data.keep)
              })
          })
          .catch((e) => {
            submit.disabled = false
            submit.textContent = 'دریافت'
            form.querySelector('.warn').textContent = e.message
          })
        return false
      },
      'دریافت',
    )
  }
  const documentData = () => ({ format: 'darsbarg-1', plan: { ...api.state, timer: null } })
  function load(data) {
    const plan = readSaved(JSON.stringify(data.plan))
    if (data.format !== 'darsbarg-1' || !plan) throw Error('پشتیبان معتبر نیست.')
    modal(
      'بازیابی پشتیبان',
      `<p>برنامهٔ فعلی با ${fa(plan.tasks.length)} کار و ${fa(plan.campus.items.length)} مورد دانشگاهی جایگزین و زمان‌سنج متوقف می‌شه.</p>`,
      () => restore({ ...plan, timer: null }),
      'جایگزینی برنامه',
    )
  }
  async function handle(action) {
    try {
      switch (action) {
        case 'link':
          return linkDialog()
        case 'disconnect':
          store(null)
          status = 'اتصال این دستگاه قطع شد. برای لغو کد از پنل ربات استفاده کن.'
          render()
          return
        case 'refresh':
          return refresh(true)
        case 'local':
          return preview(JSON.parse(localStorage.getItem('uni_schedule_db')))
        case 'file': {
          const input = document.createElement('input')
          input.type = 'file'
          input.accept = '.json,application/json'
          input.onchange = async () => {
            try {
              const f = input.files[0]
              if (!f) return
              if (f.size > 3e6) throw Error('فایل باید کوچک‌تر از ۳ مگابایت باشه.')
              const raw = JSON.parse((await f.text()).replace(/^\uFEFF/, ''))
              if (raw.format === 'darsbarg-1') load(raw)
              else preview(raw)
            } catch (e) {
              message(e instanceof SyntaxError ? 'ساختار فایل JSON معتبر نیست.' : e.message)
            }
          }
          input.click()
          return
        }
        case 'data':
          return modal(
            'پشتیبان و انتقال',
            `<p>پشتیبان شامل برنامه‌ها، کلاس‌ها و آمار مطالعه است. کد اتصال، زمان‌سنج و تمرین‌های داخلی درس‌ها در فایل نیستند.</p>
    <div class="importTools">${button('download', 'ذخیرهٔ فایل روی دستگاه')}${connection ? button('backup', 'ذخیره روی ربات') + button('load', 'بازیابی از ربات') : '<small>برای پشتیبان ابری اول به ربات وصل شو.</small>'}</div>`,
          )
        case 'download': {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(documentData())], { type: 'application/json' }),
          )
          a.download = 'darsbarg-' + api.today + '.json'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 3000)
          return
        }
        case 'backup':
        case 'load': {
          $('dialog').close()
          const link = connection
          const cloud = await request(link, '/backup')
          if (link !== connection || $('dialog').open) return
          if (action === 'load') {
            if (!cloud.revision) return message('هنوز پشتیبانی روی ربات ذخیره نشده.')
            return load(cloud.data)
          }
          modal(
            'ذخیره روی ربات',
            `<p>${cloud.revision ? 'نسخهٔ ذخیره‌شده در ' + new Date(cloud.savedAt).toLocaleString('fa-IR') + ' جایگزین می‌شه.' : 'یک نسخهٔ رمزگذاری‌شده روی ربات ذخیره می‌شه.'} تغییر حساب پرتال در ربات این نسخه رو پاک می‌کنه.</p>`,
            () => {
              request(link, '/backup', documentData(), cloud.revision)
                .then(() => message('پشتیبان ذخیره شد.'))
                .catch((e) => message(e.message))
            },
          )
        }
      }
    } catch (e) {
      message(e.message)
    }
  }
  return { panel, handle, refresh }
}
