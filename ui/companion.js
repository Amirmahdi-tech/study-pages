import { instrument, drawTime } from './instruments.js'

// This view never writes to storage. Both windows use the opener's absolute
// deadline, including when a background tab's own interval gets throttled.
export function createCompanion(api, { clock, secondsLeft, updateClock, findTask }) {
  const { icon, safe, notify } = api
  const pip = window.documentPictureInPicture
  const media = navigator.mediaSession
  let child,
    pending = false,
    lastFrame,
    finished = false,
    registered = false,
    automatic = false
  let scene = null,
    sizeIndex = 1
  const sizes = [
    [340, 144],
    [400, 304],
    [400, 505],
  ]
  function resize(win) {
    const height = win.innerHeight
    // A small desktop can clamp 505px to well under 390px. Keep the
    // requested index independent of the height the OS actually grants.
    sizeIndex = (sizeIndex + 1) % sizes.length
    const [w, h] = sizes[sizeIndex]
    try {
      win.resizeTo(
        w + Math.max(0, win.outerWidth - win.innerWidth),
        h + Math.max(0, win.outerHeight - win.innerHeight),
      )
    } catch {}
    win.setTimeout(() => {
      if (!win.closed && win.innerHeight === height) {
        const hint = win.document.querySelector('.sizeHint')
        if (!hint) return
        hint.hidden = false
        win.setTimeout(() => {
          hint.hidden = true
        }, 2700)
      }
    }, 400)
  }
  const key = 'darsbarg-auto-clock'
  try {
    automatic = localStorage.getItem(key) === 'on'
  } catch {}
  let supported = false
  if (pip && media) {
    try {
      media.setActionHandler('enterpictureinpicture', null)
      supported = true
    } catch {}
  }
  const isOpen = () => child && !child.closed
  function prefs() {
    if (!supported) return '<small>برای دیدن زمان روی تب‌های دیگه، پیش از خروج «ساعت شناور» رو بزن.</small>'
    return `<label class="checkline"><input type="checkbox" name="autoClock" ${automatic ? 'checked' : ''}>ساعت خودکار هنگام تغییر تب</label>
      <small>اگر مرورگر اجازه بده، موقع اجرای نوبت باز می‌شه. برای باز کردن دستی، «ساعت شناور» رو بزن.</small>`
  }
  function setAuto(enabled) {
    if (!supported) return
    automatic = !!enabled
    try {
      localStorage.setItem(key, automatic ? 'on' : 'off')
    } catch {}
    register()
  }
  function register() {
    const enabled = automatic && !!api.state.timer?.end
    if (!supported || enabled === registered) return
    try {
      media.setActionHandler(
        'enterpictureinpicture',
        enabled
          ? () => {
              if (api.state.timer?.end && !isOpen()) open(true)
            }
          : null,
      )
      registered = enabled
    } catch {
      supported = false
    }
  }
  function labels() {
    const label = isOpen() ? 'بستن ساعت شناور' : 'ساعت شناور'
    for (const el of document.querySelectorAll('[data-act=popClock]')) {
      el.setAttribute('aria-pressed', String(!!isOpen()))
      el.title = label
      el.setAttribute('aria-label', label)
      if (el.querySelector('span')) el.querySelector('span').textContent = label
    }
  }
  function paint() {
    if (!isOpen()) return
    const { timer: t, quiet, rest, focus } = api.state
    const room = scene ?? api.state.room
    const doc = child.document
    const seconds = finished ? 0 : secondsLeft()
    const value = clock(seconds)
    const name = t?.break ? 'استراحت' : findTask(t?.id)?.title || 'تمرکز آزاد'
    const status = finished ? 'نوبت تمام شد' : t?.end ? 'در حال اجرا' : t?.remaining ? 'مکث' : 'آماده'
    const frame = JSON.stringify([status, name, room, quiet, !!t?.break])
    if (frame !== lastFrame) {
      lastFrame = frame
      const focused = doc.activeElement?.dataset?.cmd
      doc.documentElement.classList.toggle('quiet', !!quiet)
      doc.body.className = 'pocket room' + room + (t?.end ? ' ticking' : '')
      const keyButton = (cmd, symbol, label) =>
        `<button data-cmd="${cmd}" title="${label}" aria-label="${label}">${icon(symbol, 18)}</button>`
      doc.body.innerHTML = `<main>
        <div class="pocketArt">
          <div class="pocketTools">${keyButton('close', 'close', 'بستن ساعت شناور')}</div>
          <div class="pocketFace">${instrument(value, t?.break)}</div>
        </div>
        <div class="pocketPanel">
          <div class="trackName"><strong>${safe(finished ? 'نوبت تمام شد' : name)}</strong><small role="status">${finished ? 'آمادهٔ نوبت بعدی' : status}</small></div>
          <div class="trackProgress" dir="ltr"><span></span><div><i></i></div><span></span></div>
          <footer>
          ${keyButton('size', 'expand', 'تغییر اندازهٔ پنجره')}
          <div class="transport">
          ${keyButton('previous', 'prev', 'منظرهٔ قبلی')}
          <button data-cmd="run" title="${t?.end ? 'مکث' : t?.remaining ? 'ادامه' : 'شروع'}" aria-label="${t?.end ? 'مکث' : t?.remaining ? 'ادامه' : 'شروع'}">${icon(t?.end ? 'pause' : 'play', 19)}</button>
          ${keyButton('next', 'next', 'منظرهٔ بعدی')}
          </div>
          ${keyButton('back', 'pip', 'بازگشت به اتاق تمرکز')}
          </footer>
        </div>
        <span class="sizeHint" hidden>لبهٔ پنجره رو بکش</span>
      </main>`
      if (focused) doc.querySelector('[data-cmd=' + focused + ']')?.focus()
    }
    const time = doc.querySelector('time')
    if (
      time.textContent !== value ||
      doc.title !== value + ' · ' + status ||
      !doc.querySelector('.trackProgress i').style.width
    ) {
      time.textContent = value
      doc.title = value + ' · ' + status
      const total = finished || (t?.break ? rest : t?.groupMinutes || focus) * 60
      drawTime(value, seconds, total, doc)
      const progress = doc.querySelector('.trackProgress')
      progress.firstElementChild.textContent = clock(total - seconds)
      progress.lastElementChild.textContent = clock(total)
      progress.querySelector('i').style.width = 100 * (1 - seconds / total) + '%'
    }
  }
  function sync(completed = false) {
    if (completed) finished = completed
    else if (api.state.timer) finished = false
    labels()
    register()
    paint()
  }
  function fallback() {
    return window.open('', '_blank', 'popup,width=400,height=304,resizable=yes')
  }
  async function open(auto = false) {
    if (pending || isOpen()) return
    pending = true
    try {
      let win
      if (pip) {
        try {
          win = await pip.requestWindow({ width: 400, height: 304 })
        } catch {
          if (auto) return
        }
      }
      if (!win && !auto) {
        win = fallback()
        if (win) notify('پنجرهٔ جدا باز شد. روی همهٔ تب‌ها موندنش به مرورگر بستگی داره.')
      }
      if (!win) throw Error('blocked')
      const doc = win.document
      doc.documentElement.lang = 'fa'
      doc.documentElement.dir = 'rtl'
      const base = doc.createElement('base')
      base.href = new URL('./', location.href).href
      doc.head.append(base)
      for (const sheet of ['theme', 'journey', 'pocket']) {
        const link = doc.createElement('link')
        link.rel = 'stylesheet'
        link.href = new URL('./' + sheet + '.css', import.meta.url).href
        doc.head.append(link)
      }
      sizeIndex = win.innerHeight < 200 ? 0 : win.innerHeight < 350 ? 1 : 2
      child = win
      lastFrame = null
      finished = false
      doc.addEventListener('click', (event) => {
        const cmd = event.target.closest('button')?.dataset.cmd
        if (cmd === 'close') win.close()
        if (cmd === 'size') resize(win)
        if (cmd === 'previous' || cmd === 'next') {
          scene = ((scene ?? api.state.room) + (cmd === 'previous' ? 2 : 1)) % 3
          paint()
        }
        if (cmd === 'back') {
          window.focus()
          location.hash = 'timer'
          win.close()
        }
        if (cmd === 'run') {
          if (api.state.timer?.end <= Date.now()) {
            updateClock()
            return
          }
          if (document.querySelector('dialog').open) {
            window.focus()
            return
          }
          api.handle('run')
        }
      })
      const tick = win.setInterval(() => {
        if (!win.document.hidden && document.hidden) updateClock()
      }, 500)
      win.addEventListener(
        'pagehide',
        () => {
          win.clearInterval(tick)
          if (child === win) {
            child = null
            scene = null
            labels()
          }
        },
        { once: true },
      )
      sync()
    } catch {
      if (!auto) notify('پنجره باز نشد. اجازهٔ پاپ‌آپ رو بررسی کن یا نسخهٔ وب رو در مرورگر باز کن.')
    } finally {
      pending = false
    }
  }
  window.addEventListener('pagehide', () => child?.close())
  return { sync, paint, prefs, setAuto, toggle: () => (isOpen() ? child.close() : open()) }
}
