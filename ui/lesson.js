// These lesson files can also be opened directly, outside the planner.
;(() => {
  const source = Number(document.currentScript.dataset.source)
  const game = source === 6
  const mini = new URLSearchParams(location.search).has('mini')
  const prefix = game ? '../' : ''
  const home = prefix + (mini ? 'telegram.html' : 'index.html')
  const storageKey = 'darsbarg-v1'
  const getState = () => {
    try {
      return JSON.parse(localStorage.getItem(storageKey))
    } catch {
      return null
    }
  }
  const paths = {
    moon: 'M21 13A9 9 0 0 1 11 3 9.1 9.1 0 1 0 21 13Z',
    sun: 'M17 12A5 5 0 1 1 7 12 5 5 0 1 1 17 12M12 2V4M2 12H4M20 12H22M12 20V22M5 5L6 6M18 18L19 19M5 19L6 18M18 6L19 5',
    timer: 'M20.5 14A8.5 8.5 0 1 1 3.5 14 8.5 8.5 0 1 1 20.5 14M12 14L15 10M9 2H15M12 2V5M20 5L18 7',
    library: 'M4 4V20M8 4V20M12 7V20M16 4L21 19',
    add: 'M3 7Q3 5 5 5H19Q21 5 21 7V19Q21 21 19 21H5Q3 21 3 19ZM8 3V7M16 3V7M3 10H21M12 13V18M9.5 15.5H14.5',
    back: 'M4 12H20M14 6L20 12L14 18',
  }
  const icon = (name) =>
    `<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9" fill="none" aria-hidden="true"><path d="${paths[name]}"/></svg>`
  const nav = document.createElement('nav')
  nav.className = game ? 'break-return' : 'study-bar'
  nav.setAttribute('aria-label', 'درس‌برگ')
  document.body.prepend(nav)
  if (game) {
    nav.innerHTML = `<a href="${home}#library">${icon('back')} کتابخانه</a>`
    return
  }
  nav.innerHTML = `<div class="study-tools">
    <a class="study-logo" href="${home}" aria-label="خانهٔ درس‌برگ"><img src="ui/book.svg" width="34" height="34" alt=""><span>درس‌برگ</span></a>
    <a href="${home}#library">${icon('library')}کتابخانه</a>
    <button type="button" class="study-theme" aria-label="تغییر پوسته"></button>
    <a href="${home}#timer" class="study-focus" aria-label="زمان‌سنج تمرکز">${icon('timer')}<span>تمرکز</span></a>
    <a class="study-add" aria-label="افزودن به برنامه" href="${home}?lesson=${source}#plan">${icon('add')}<span>افزودن به برنامه</span></a>
  </div>`
  const theme = nav.querySelector('button')
  const time = nav.querySelector('.study-focus span')
  const reminder = document.createElement('a')
  reminder.href = home + '#timer'
  reminder.className = 'study-reminder'
  reminder.setAttribute('aria-live', 'polite')
  reminder.hidden = true
  document.body.append(reminder)
  let timer
  let lastEnd
  function tick() {
    let value = 'تمرکز'
    if (timer) {
      const sec = timer.end ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.remaining
      if (sec === 0 && timer.end && timer.end !== lastEnd) {
        lastEnd = timer.end
        reminder.textContent = timer.break ? 'استراحت تموم شد' : 'وقت استراحته! برگشت به زمان‌سنج'
        reminder.hidden = false
        setTimeout(() => {
          reminder.hidden = true
        }, 8500)
      }
      if (sec !== undefined)
        value = [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
    }
    if (time.textContent !== value) time.textContent = value
  }
  function sync() {
    const state = getState()
    timer = state?.timer
    tick()
    let dark = state?.dark
    try {
      dark ??= localStorage.getItem('darsbarg-theme') === 'dark'
    } catch {}
    setTheme(!!dark)
  }
  function setTheme(dark) {
    document.documentElement.classList.toggle('dark', dark)
    theme.setAttribute('aria-pressed', String(dark))
    theme.innerHTML = icon(dark ? 'sun' : 'moon')
  }
  theme.onclick = () => {
    const dark = !document.documentElement.classList.contains('dark')
    setTheme(dark)
    try {
      const state = getState()
      if (state) localStorage.setItem(storageKey, JSON.stringify({ ...state, dark }))
      else localStorage.setItem('darsbarg-theme', dark ? 'dark' : 'light')
    } catch {}
  }
  window.addEventListener('hashchange', () => {
    nav.parentElement.querySelectorAll('.topnav .chip').forEach((link) => {
      if (link.hash === location.hash) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  })
  sync()
  window.addEventListener('pageshow', sync)
  window.addEventListener('storage', (e) => {
    if (e.key === storageKey || e.key === 'darsbarg-theme') sync()
  })
  setInterval(tick, 1000)
})()
