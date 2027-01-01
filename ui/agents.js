import { mountLinks } from './mcp.js'
const storageKey = 'darsbarg-agent-draft-v1'
const scopes = [
  [
    'availability',
    'clock',
    'وقت‌های آزاد',
    'فقط بازه‌های خالی، بدون عنوان کلاس یا درس',
    'فردا کِی برای مطالعه وقت دارم؟',
    '۱۶:۰۰ تا ۱۷:۳۰',
  ],
  [
    'schedule',
    'plan',
    'برنامهٔ درسی',
    'نام و زمان مطالعه‌ها و کلاس‌ها، بدون یادداشت',
    'برنامهٔ فردا رو نشون بده.',
    '۱۰:۰۰ کلاس گراف، ۱۴:۰۰ تمرین جبر',
  ],
  [
    'totals',
    'stats',
    'جمع زمان تمرکز',
    'دقیقه‌های هر روز، بدون نام درس و عنوان نوبت',
    'این هفته چقدر تمرکز کردم؟',
    '۸۵ دقیقه در دو روز',
  ],
  [
    'proposal',
    'pen',
    'پیشنهاد تغییر برنامه',
    'ثبت یا جابه‌جایی فقط با تأیید جداگانهٔ تو',
    'مرور جبر رو برای عصر بذار.',
    'مرور جبر · فردا، ۱۶:۰۰ تا ۱۶:۲۵',
  ],
]
export function permissions(draft) {
  return Object.fromEntries(
    scopes.map(([name]) => [name, draft?.[name] === true ? (name === 'proposal' ? 'ask' : 'read') : 'deny']),
  )
}
function switches(draft) {
  return Object.fromEntries(scopes.map(([key]) => [key, draft?.[key] === true]))
}
function loadDraft() {
  try {
    return switches(JSON.parse(localStorage.getItem(storageKey)))
  } catch {
    return switches(null)
  }
}
// A paper circuit. Each path corresponds to one permission in the draft.
function diagram() {
  return `<svg class="bridge" viewBox="0 0 360 182" aria-hidden="true">
  <defs>
   <linearGradient id="foil" x2=".25" y2="1"><stop stop-color="#fff6ce"/><stop offset=".46" stop-color="#e0ad54"/><stop offset="1" stop-color="#965721"/></linearGradient>
   <pattern id="paperGrid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0V12H12" fill="none" stroke="#7edeca" stroke-opacity=".12"/></pattern>
  </defs>
  <rect width="360" height="182" fill="url(#paperGrid)"/>
  <g stroke="#deb173" fill="none"><circle cx="180" cy="91" r="72" stroke-dasharray="1.5 5"/><circle cx="180" cy="91" r="58" stroke-opacity=".48"/></g>
  ${scopes
    .map(([key], i) => {
      const y = 29 + 41 * i
      const route = `M47 ${y}H84L${84 + Math.abs(y - 91)} 91H${276 - Math.abs(y - 91)}L276 ${y}H313`
      return `<g data-path="${key}" fill="none" stroke="currentColor" stroke-width="2"><path d="${route}"/><path class="pulse" d="${route}"/>
     <circle cx="41" cy="${y}" r="6"/><circle cx="319" cy="${y}" r="6"/></g>`
    })
    .join('')}
  <g transform="translate(180 91)">
   <path fill="#0d2835" stroke="url(#foil)" stroke-width="3" d="M-44 -25L0 -51L44 -25V25L0 51L-44 25Z"/>
   <path d="M-30 -17Q-13 -21 0 -10Q13 -21 30 -17V17Q12 14 0 25Q-12 14 -30 17Z" fill="url(#foil)"/>
   <path d="M0 -11V25M-24 -9Q-16 -9 -7 -4M-24 -1Q-16 -1 -7 4M-24 7Q-16 7 -7 12M24 -9Q16 -9 7 -4M24 -1Q16 -1 7 4M24 7Q16 7 7 12" fill="none" stroke-width="2" stroke="#563514"/>
   <path d="M0 -39L3 -30L12 -27L3 -24L0 -15L-3 -24L-12 -27L-3 -30Z" fill="#a2f0d8"/>
  </g>
 </svg>`
}
export function agentPage({ icon }) {
  return `<a href="#profile" class="agentBack link">${icon('prev', 17)}تنظیمات من</a>
 <section class="agentIntro">
  <div><h1>دسترسی ایجنت‌ها <bdi>MCP</bdi></h1>
  <p>هر دستیار، یک لینک با دسترسی مشخص</p>
  <p>برای هر دستیار انتخاب کن چه چیزهایی ببیند. تغییر برنامه فقط با تأیید تو ثبت می‌شود.</p></div>${diagram()}
 </section>
 <div class="agentDesk panel">
  <section><div class="sectionHead"><h2>دسترسی لینک جدید</h2><button class="link" data-act="clearAccess">پاک کردن انتخاب‌ها</button></div>
  ${scopes
    .map(
      ([key, symbol, label, hint]) => `<label class="scope">
    ${icon(symbol, 21)}<span>${label}<small>${hint}</small></span>
    <input role="switch" aria-label="${label}" type="checkbox" name="${key}">
  </label>`,
    )
    .join('')}
  <div class="agentSave"><small role="status"></small><button data-act="exportAccess">${icon('down', 18)}دریافت پیش‌نویس JSON</button></div>
  </section>
  <section class="rehearsal"><h2>ساخت لینک MCP</h2>
  <label>نام دستیار<input id="agentName" maxlength="32" placeholder="دستیار مطالعه"></label>
  <label>مدت دسترسی<select id="agentLife"><option value="1">یک ساعت</option><option value="6">۶ ساعت</option><option value="24">یک روز</option></select></label>
  <p>فقط داده‌های انتخابی روی Cloudflare ذخیره می‌شوند. برنامه و وقت آزاد برای ۱۴ روز پیش رو و آمار برای ۱۴ روز گذشته است. ارسال دوباره دستی است. لینک و داده‌ها هنگام انقضا یا لغو حذف می‌شوند.</p>
  <button class="primary" id="issueLink">ساخت لینک خصوصی</button>
  <h2>آزمایش مجوزها</h2>
   <label>درخواست نمونه<select id="example">${scopes.map(([key, , , , q]) => `<option value="${key}">${q}</option>`).join('')}</select></label>
   <output class="verdict" aria-live="polite"></output>
   <p>همهٔ مثال‌ها ساختگی‌اند. نام، عکس، یادداشت‌ها و اطلاعات اتصال ربات در پیش‌نویس نیستند. این آزمایش اطلاعاتی ارسال نمی‌کند.</p>
  </section>
 </div>
 <section class="panel agentList"><div class="sectionHead"><h2>لینک‌ها و پیشنهادهای من</h2><button class="link" id="checkAgents">بررسی پیام‌ها</button></div><p id="linkInfo" role="status"></p><div id="agentLinks"></div></section>`
}
export function connectAgents(main, api) {
  const { icon } = api
  const example = main.querySelector('#example')
  if (!example) return
  let draft = loadDraft()
  const verdict = main.querySelector('.verdict')
  const status = main.querySelector('.agentSave small')
  const inputs = main.querySelectorAll('.scope input')
  function show() {
    const mode = permissions(draft)[example.value]
    const sample = scopes.find(([k]) => k === example.value)[5]
    const title = { deny: 'درخواست رد می‌شه', ask: 'نیاز به تأیید تو داره', read: 'خواندن مجازه' }[mode]
    verdict.dataset.mode = mode
    verdict.innerHTML = `<b>${icon(mode === 'deny' ? 'lock' : mode === 'ask' ? 'pen' : 'check', 18)}${title}</b>${mode === 'deny' ? 'با این تنظیمات، ایجنت پاسخی از برنامه نمی‌گیره.' : sample}`
  }
  function update(save) {
    for (const input of inputs) {
      input.checked = draft[input.name]
      main.querySelector('[data-path=' + input.name + ']').classList.toggle('permitted', input.checked)
    }
    status.textContent = 'ذخیره فقط در این مرورگر'
    if (save) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(draft))
        status.textContent = 'در این مرورگر ذخیره شد.'
      } catch {
        status.textContent = 'حافظه در دسترس نیست. تغییرها موقتی‌اند.'
      }
    }
    show()
  }
  for (const input of inputs)
    input.onchange = () => {
      draft[input.name] = input.checked
      example.value = input.name
      update(true)
    }
  example.onchange = show
  main.querySelector('[data-act=clearAccess]').onclick = () => {
    draft = switches(null)
    update(true)
  }
  main.querySelector('[data-act=exportAccess]').onclick = () => {
    const data = { format: 'darsbarg-access-draft-1', preview: true, permissions: permissions(draft) }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'darsbarg-access-draft.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  update(false)
  mountLinks(api, Object.fromEntries(scopes.map(([k, , label]) => [k, label])), () =>
    Object.keys(draft).filter((k) => draft[k]),
  )
}
