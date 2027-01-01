import { createAmbience } from './ambience.js'

const topics = ['نمایش نده', 'مطالعه', 'حل تمرین', 'مرور', 'پژوهش', 'آمادگی آزمون']
// A link-only room keeps its identifier in the fragment, out of page requests.
export const hallRoute = () => /^#hall(?:\/(?:solo|[a-f0-9]{32}))?$/.test(location.hash)
const status = { ready: 'پشت میز', reading: 'در حال مطالعه', pause: 'مکث', rest: 'استراحت' }
const errors = {
  quiet: 'این هم‌درس فعلاً تشویق دریافت نمی‌کنه.',
  taken: 'این صندلی همین الان پر شد. یکی دیگه رو انتخاب کن.',
  invalid: 'نام مستعار معتبر نیست.',
  gone: 'هم‌درس از این صندلی رفته.',
  slow: 'کمی صبر کن و دوباره امتحان کن.',
  busy: 'وضعیت قرار تغییر کرده.',
}
const labels = [
  'آبان',
  'سپیدار',
  'باران',
  'مهتاب',
  'سرو',
  'شب‌بو',
  'دریا',
  'بهار',
  'نارون',
  'افرا',
  'برف',
  'پاییز',
]
const places = Array.from({ length: 12 }, (_, i) => i + 1)
const motion = () =>
  !document.documentElement.classList.contains('quiet') &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches
// Pages serves both the default project address and the owner's custom
// domain. A configured hall server takes precedence on either host.
const production = ['amirmahdi-tech.github.io', 'amirmahdifarjadi.me'].includes(location.hostname)
const endpoint =
  document.querySelector('meta[name="hall-server"]')?.content.trim() ||
  (production ? 'wss://darsbarg-hall.amirmahdi-farjadi.workers.dev' : '')
const staticOnly =
  !endpoint && (location.hostname.endsWith('.github.io') || location.hostname === 'amirmahdifarjadi.me')
const socketBase = endpoint || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host

export function createHall(api, face, clock, begin) {
  const { $, fa, icon, safe, notify, modal } = api
  let personalDesk = staticOnly,
    room = 'public',
    visible = false,
    member,
    users = [],
    round,
    offset = 0,
    ready = false,
    waiting = false
  let socket,
    retry,
    retries = 0,
    sent = '',
    pending,
    scene,
    loading = false,
    observer,
    near = false,
    columns = 3,
    first = 1,
    point,
    consent
  const environment = createAmbience(api)
  const now = () => Date.now() + offset
  let plan = {},
    review
  const titleFor = (record) =>
    api.state.tasks.find((t) => record?.id === t.id)?.title || record?.studyGoal || ''
  function assignment() {
    if (!member) return {}
    const task = api.state.tasks.find((t) => plan.id === t.id && !t.done)
    if (task) task.suggested = false
    review = null
    return { hall: true, ...(task ? { id: task.id } : plan.studyGoal ? { studyGoal: plan.studyGoal } : {}) }
  }
  function completed(timer) {
    if (!timer.hall) return
    plan = timer.id ? { id: timer.id } : { studyGoal: timer.studyGoal || '' }
    review = { id: timer.id, title: titleFor(timer), minutes: timer.groupMinutes || api.state.focus }
  }
  function badge(m) {
    if (m.away) return `برمی‌گرده <bdi data-return="${m.away}"></bdi>`
    return `${m.mode === 'reading' && m.subject ? topics[m.subject] : status[m.mode]} <bdi data-elapsed="${m.seat}"></bdi>`
  }
  function cardFields() {
    return `<label>فعالیت روی پلاک میز<select name="subject">${topics.map((topic, i) => `<option value="${i}" ${member?.subject === i ? 'selected' : ''}>${topic}</option>`).join('')}</select></label>
    ${personalDesk ? '' : `<label class="checkline"><input type="checkbox" name="quiet" ${member?.quiet ? 'checked' : ''}>مزاحم نشو · تشویق دریافت نکن</label>`}`
  }
  function goalFields() {
    if (mode() !== 'ready') return ''
    const tasks = api.state.tasks.filter((t) => t.day === api.today && !t.done)
    return `<fieldset class="planSlip"><legend>هدف خصوصی نوبت</legend>
      <label>برنامهٔ امروز<select name="task"><option value="">هدف دلخواه یا مطالعهٔ آزاد</option>${tasks.map((t) => `<option value="${t.id}" ${plan.id === t.id ? 'selected' : ''}>${safe(t.title)}</option>`).join('')}</select></label>
      <label>هدف دلخواه<input name="goal" maxlength="70" placeholder="مثلاً حل سه مسئله از فصل دوم" value="${safe(plan.studyGoal || '')}"></label></fieldset>`
  }
  function bindGoal() {
    const select = $('.planSlip select')
    if (!select) return
    select.onchange = () => ($('.planSlip input').disabled = select.value !== '')
    select.onchange()
  }
  function storeGoal(data) {
    if (data.task === undefined || mode() !== 'ready') return
    review = null
    plan = data.task ? { id: Number(data.task) } : { studyGoal: data.goal.trim() }
  }
  function editDesk() {
    if (!member) return
    modal(
      'روی میز من',
      goalFields() +
        cardFields() +
        (personalDesk ? '' : '<small>فقط نوع فعالیت و علامت سکوت روی میزت دیده می‌شن.</small>'),
      (data) => {
        if (!member || !ready) return
        storeGoal(data)
        const fields = { subject: +data.subject, quiet: !!data.quiet }
        Object.assign(member, fields)
        if (personalDesk) refresh()
        else send({ type: 'card', ...fields })
      },
    )
    bindGoal()
  }
  function myDesk() {
    const m = at(member?.seat)
    if (!m || !member || m.away) return ''
    const current = mode()
    const item = current === 'ready' ? plan : api.state.timer
    const goal = titleFor(item)
    const lesson = api.deskLesson(item?.id)
    const pendingTask = review?.id && api.state.tasks.some((t) => t.id === review.id && !t.done)
    if (review && current === 'ready' && !round && review.title)
      return `<div class="reviewSlip">${icon('check', 19)}<span>${fa(review.minutes)} دقیقه برای «${safe(review.title)}» · به هدفت رسیدی؟</span><button data-act="h-finished">${pendingTask ? 'ثبت انجام کار' : 'انجام شد'}</button><button data-act="h-again">ادامه در نوبت بعد</button></div>`
    return `<div class="deskSlip">
       <button class="deskGoal" data-act="h-card">${icon('flag', 17)}<span>${safe(goal || (current === 'ready' ? 'انتخاب هدف نوبت' : 'تنظیم پلاک میز'))}</span>${icon('pen', 14)}</button>
       ${lesson ? `<a href="${lesson}" target="_blank" rel="noopener">${icon('book', 17)}باز کردن درس</a>` : ''}
       ${personalDesk ? `<button data-act="h-leave">${icon('close', 16)}ترک صندلی</button>` : `<button data-act="h-quiet" aria-pressed="${m.quiet}">${icon(m.quiet ? 'silent' : 'bell', 18)} مزاحم نشو</button>`}
       ${!m.accepted && current !== 'rest' ? `<button data-act="h-away">${icon('coffee', 17)}۵ دقیقه تنفس</button>` : ''}
     </div>`
  }

  const at = (n) => users.find((m) => m.seat === n)
  const mode = () =>
    api.state.timer?.break
      ? 'rest'
      : api.state.timer?.end
        ? 'reading'
        : api.state.timer?.remaining
          ? 'pause'
          : 'ready'
  const duration = () =>
    api.state.timer?.break ? api.state.rest : api.state.timer?.groupMinutes || api.state.focus
  const signature = () =>
    JSON.stringify([api.state.timer?.end, api.state.timer?.remaining, mode(), duration()])
  function timer() {
    const t = api.state.timer
    const left = t?.end ? t.end - Date.now() : (t?.remaining || 0) * 1000
    return { mode: mode(), minutes: duration(), left: Math.max(0, Math.min(duration() * 60000, left)) }
  }
  const send = (data) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      notify('اتصال به سالن برقرار نیست.')
      return false
    }
    socket.send(JSON.stringify(data))
    return true
  }
  function join(record) {
    if (personalDesk) {
      member = { ...record, away: member?.away || 0 }
      reveal(record.seat)
      refresh()
      return
    }
    if (pending) return
    if (send({ type: 'join', ...record, ...timer() })) {
      pending = record
      sent = signature()
    }
  }
  function disconnect() {
    clearTimeout(retry)
    if (socket) {
      socket.onclose = socket.onmessage = null
      socket.close()
      socket = null
    }
    ready = waiting = false
    users = []
    pending = round = consent = null
  }
  function connect() {
    if (personalDesk) {
      ready = true
      return
    }
    if (socket || (!visible && !member)) return
    clearTimeout(retry)
    waiting = true
    function lost() {
      disconnect()
      refresh()
      if (visible || member) retry = setTimeout(connect, Math.min(30000, 2000 * 2 ** retries++))
    }
    try {
      socket = new WebSocket(socketBase + '/reading/' + room)
    } catch {
      return lost()
    }
    socket.onclose = lost
    socket.onmessage = ({ data }) => {
      const event = JSON.parse(data)
      switch (event.type) {
        case 'roster': {
          const reconnect = !ready && member
          ready = true
          waiting = false
          retries = 0
          offset = event.now - Date.now()
          users = event.users
          if ($('#cheer') && $('#cheer').dataset.reader !== at(+$('#cheer').dataset.seat)?.name)
            $('dialog').close()
          round = event.round
          if (reconnect) join(member)
          if (event.mine && !pending && !member) send({ type: 'leave' })
          if (event.mine && pending && pending.seat === event.mine) {
            member = pending
            pending = null
            reveal(member.seat)
          }
          if (member && event.mine) {
            const me = at(event.mine)
            member.quiet = me.quiet
            member.subject = me.subject
          }
          if (round && consent && !consent.start && at(event.mine)?.accepted) consent = round
          refresh()
          break
        }
        case 'error':
          if (pending && !event.mine) {
            member = null
            if (!visible) disconnect()
          }
          pending = null
          if (event.reason === 'busy' || (event.reason === 'slow' && !round)) consent = null
          notify(errors[event.reason] || 'دوباره امتحان کن.')
          refresh()
          break
        case 'expired':
          member = consent = null
          notify('صندلی بعد از ۱۵ دقیقه بی‌فعالیتی آزاد شد.')
          if (!visible) disconnect()
          refresh()
          break
        case 'begin':
          if (
            consent &&
            member &&
            event.minutes === consent.minutes &&
            (!consent.start || event.start === consent.start) &&
            mode() === 'ready'
          ) {
            consent = null
            begin(event.minutes, Math.min(Date.now(), event.start - offset))
            notify('قرار مطالعه شروع شد.')
          }
          break
        case 'cheer':
          if (member?.quiet) return
          notify(event.name + ' برات یک موشک کاغذی فرستاد. خسته نباشی!')
          fly()
          break
        case 'sent':
          notify('موشک تشویق رسید!')
          fly()
      }
    }
  }
  function fly() {
    if (!visible || !motion()) return
    const plane = document.createElement('span')
    plane.className = 'paperFlight'
    plane.innerHTML = icon('send', 35)
    $('.hallStage').append(plane)
    plane.animate(
      [
        { left: '-8%', bottom: '8%', rotate: '32deg' },
        { left: '45%', bottom: '60%', rotate: '57deg' },
        { left: '106%', bottom: '74%', rotate: '10deg' },
      ],
      { duration: 1900, easing: 'ease-in-out' },
    ).onfinish = () => plane.remove()
  }
  function reveal(n) {
    first = n - ((n - 1) % columns)
  }
  function view() {
    personalDesk = staticOnly || location.hash === '#hall/solo'
    return `<section class="hallTop"><div><h1>هم‌میز</h1><p id="hallStatus" role="status"></p></div>
    ${personalDesk ? (staticOnly ? '' : `<button data-act="h-live">${icon('hall', 18)} سالن گروهی</button>`) : `<button data-act="h-invite">${icon('send', 18)} دعوت از دوست</button>`}</section>
    <section class="readingHall">
    <div class="hallStage ${near ? 'closeDesk' : ''}">
      ${environment.windowArt()}<div class="lamps"></div>
      <div class="hallSeats"></div>
      <button class="closeDeskToggle" data-act="h-near" aria-pressed="${near}">${icon(near ? 'shrink' : 'expand', 17)}${near ? 'نمای سالن' : 'نمای نزدیک'}</button>
      <button class="sail right" data-act="h-scroll" data-id="-1" aria-label="صندلی‌های قبلی">${icon('prev')}</button>
      <button class="sail left" data-act="h-scroll" data-id="1" aria-label="صندلی‌های بعدی">${icon('next')}</button>
    </div>
    <div class="tableIndex" role="group" aria-label="نمای صندلی‌ها"></div>
    <div class="hallRound" role="status"></div><div class="hallControls"></div><div class="deskExtras"></div></section>
    <section class="hallPeople"></section>`
  }
  function attach(active) {
    const entering = !visible && active
    visible = active
    observer?.disconnect()
    if (active) {
      const destination = personalDesk ? 'solo' : location.hash.split('/')[1] || 'public'
      if (room !== destination) {
        disconnect()
        member = null
        room = destination
        offset = 0
        retries = 0
        first = 1
      }
      if (entering && !member && api.state.favoriteSeat) first = api.state.favoriteSeat
      const stage = $('.hallStage')
      const size = () => {
        const count = near || stage.clientWidth < 610 ? 1 : 3
        if (columns !== count) {
          columns = count
          reveal(member?.seat || first)
          refresh()
        }
      }
      size()
      if (entering) reveal(member?.seat || first)
      observer = new ResizeObserver(size)
      observer.observe(stage)
      stage.ontouchstart = (e) => (point = e.touches[0])
      stage.ontouchend = (e) => {
        if (!point) return
        const dx = e.changedTouches[0].clientX - point.clientX
        if (Math.abs(dx) > 52 && Math.abs(e.changedTouches[0].clientY - point.clientY) < 40)
          scroll(dx > 0 ? 1 : -1)
        point = null
      }
      if (!scene && !loading) {
        loading = true
        import('./desks.js')
          .then(async ({ desks }) => {
            if (!visible) return
            const loaded = await desks(() => {
              if (scene !== loaded) return
              scene.dispose()
              scene = null
              refresh()
            })
            if (!visible) return loaded?.dispose()
            scene = loaded
            refresh()
          })
          .catch((e) => console.warn('Rendering fallback', e))
          .finally(() => (loading = false))
      }
      if (scene) scene.mount(stage)
      connect()
    } else {
      environment.stop()
      scene?.dispose()
      scene = null
      if (!member) disconnect()
    }
    if (!personalDesk && (member || pending) && ready && sent !== signature()) {
      sent = signature()
      if (mode() !== 'ready') consent = null
      send({ type: 'clock', ...timer() })
    }
    refresh()
  }
  function update(selector, content) {
    const box = $(selector)
    const focus = box.contains(document.activeElement) && document.activeElement.dataset
    if (box._content === content) return
    box._content = content
    box.innerHTML = content
    if (focus?.act)
      box
        .querySelector(`[data-act="${focus.act}"]${focus.id ? '[data-id="' + focus.id + '"]' : ''}`)
        ?.focus({ preventScroll: true })
  }
  function refresh() {
    const link = $('nav [href^="#hall"]')
    link.href = staticOnly || room === 'public' ? '#hall' : '#hall/' + room
    link.classList.toggle('seated', !!member && ready)
    document.querySelectorAll('.toHall,.readerDoor').forEach((a) => (a.href = link.href))
    if (!visible) return
    // The timer remains the only clock in personal mode. Never try the
    // static host as a WebSocket relay or populate it with fake peers.
    if (personalDesk) {
      if (member?.away && (member.away <= now() || ['reading', 'rest'].includes(mode()))) member.away = 0
      users = member ? [{ ...member, ...timer(), at: now() }] : []
    }
    const occupied = users.filter((m) => m.mode === 'reading').length
    update(
      '#hallStatus',
      personalDesk
        ? 'مطالعهٔ شخصی · فقط روی این دستگاه'
        : `${room === 'public' ? 'سالن عمومی' : 'سالن با لینک'} · ${ready ? (users.length ? fa(users.length) + ' نفر · ' + fa(occupied) + ' در حال مطالعه' : 'هر ۱۲ صندلی آزاده') : waiting ? 'در حال اتصال…' : 'ارتباط قطع شده'}`,
    )
    const seats = places.slice(first - 1, first + columns - 1)
    const stage = $('.hallStage')
    if (scene) {
      scene.mount(stage)
      scene.show(
        seats.map((n) => ({ n, mode: at(n)?.mode })),
        motion(),
        environment.theme(),
        near,
      )
    }
    update(
      '.hallSeats',
      seats
        .map((n) => {
          const m = at(n)
          return `<button data-act="h-seat" data-id="${n}" class="place seat-${m?.mode || ''}" ${ready ? '' : 'disabled'}>
      <span class="brassTag"><i aria-hidden="true"></i>${m ? face(m.face) + `<span><b>${m.quiet ? icon('silent', 13) : ''}${safe(m.name)}${member?.seat === n ? ' (تو)' : ''}</b><small>${badge(m)}</small></span>` : (ready ? icon(member ? 'pin' : 'plus', 18) : '') + 'صندلی ' + fa(n)}</span></button>`
        })
        .join(''),
    )
    update(
      '.tableIndex',
      places
        .map(
          (n) =>
            `<button data-act="h-reveal" data-id="${n}" aria-label="صندلی ${fa(n)}، ${at(n)?.away ? 'تنفس' : status[at(n)?.mode] || 'خالی'}" aria-pressed="${seats.includes(n)}" class="seat-${at(n)?.mode || ''}">${fa(n)}</button>`,
        )
        .join(''),
    )
    if (!scene)
      update(
        '.lamps',
        seats
          .map((n) => `<i class="still-${at(n)?.mode || 'empty'}"></i>`)
          .reverse()
          .join(''),
      )
    environment.paint()
    controls()
    update('.deskExtras', myDesk())
    const self = at(member?.seat)
    const idle = mode() === 'ready' && !self?.away
    update(
      '.hallRound',
      round
        ? `<div>${icon('hall')}<strong>قرار ${fa(round.minutes)} دقیقه‌ای · <bdi data-count></bdi></strong> <span>${fa(users.filter((m) => m.accepted).length)} نفر آماده</span>
    ${self && idle ? `<button class="link" data-act="h-accept" data-id="${round.start}">${self.accepted ? 'انصراف' : 'من هم هستم'}</button>` : !self ? 'اول یک صندلی بگیر.' : self.away ? 'در حال تنفسی.' : 'زمان‌سنج تو مشغوله.'}</div>`
        : '',
    )
    const peers = personalDesk ? [] : users.slice().sort((a, b) => a.seat - b.seat)
    update(
      '.hallPeople',
      peers.length
        ? `<div class="sectionHead"><h2>هم‌درس‌ها</h2>${member ? `<button data-act="h-leave">${icon('close', 16)}ترک صندلی</button>` : ''}</div><div class="roster">${peers.map((m) => `<button data-act="h-peer" data-id="${m.seat}">${face(m.face)}<span><strong>${m.quiet ? icon('silent', 13) : ''}${safe(m.name)}${member?.seat === m.seat ? ' (تو)' : ''}</strong><small>صندلی ${fa(m.seat)} · ${badge(m)}</small></span>${icon('next', 15)}</button>`).join('')}</div>`
        : '',
    )
    tick()
  }
  function controls() {
    if (!ready)
      return update(
        '.hallControls',
        `<span>${waiting ? 'در حال اتصال به سالن…' : 'سالن در دسترس نیست. زمان‌سنج شخصی همچنان کار می‌کنه.'}</span>${member ? '<button data-act="h-leave">ترک صندلی</button>' : ''}<a href="#hall/solo">مطالعهٔ شخصی</a>${!waiting ? '<button data-act="h-retry">تلاش دوباره</button>' : ''}`,
      )
    const preferred = api.state.favoriteSeat
    const open = preferred && !at(preferred) ? preferred : places.find((n) => !at(n))
    if (!member)
      return update(
        '.hallControls',
        `<div>${icon('hall', 28)}<span><b>${open ? 'کنار پنجره جا بگیر' : 'همهٔ صندلی‌ها پر شدن'}</b><small>${open ? 'صندلی دلخواهت رو لمس کن یا اولین جای خالی رو بگیر.' : 'از منوی دعوت، یک سالن جدا بساز.'}</small></span></div>
    ${open ? `<button data-act="h-seat" data-id="${open}">${open === preferred ? 'صندلی ' + fa(preferred) : 'اولین جای خالی'} ${icon('next', 16)}</button>` : ''}`,
      )
    if (at(member.seat)?.away)
      return update(
        '.hallControls',
        `<div>${icon('coffee', 22)}<span><b>میزت محفوظه</b><small>زمان مطالعه بعد از برگشت با انتخاب خودت شروع می‌شه.</small></span><bdi data-return="${at(member.seat).away}"></bdi></div><button data-act="h-away">برگشتم</button>`,
      )
    if (review?.title && mode() === 'ready' && !round) return update('.hallControls', '')
    if (round && mode() === 'ready') return update('.hallControls', '')
    const current = mode()
    const running = api.state.timer?.end
    update(
      '.hallControls',
      `<div><button class="myPlace" data-act="h-reveal" data-id="${member.seat}">${face(member.face)}<span><b>صندلی ${fa(member.seat)}</b><small>${status[current]}</small></span></button>
    <time dir="ltr">${clock()}</time></div>
    <div class="hallKeys">
    ${!personalDesk && current === 'ready' && !round ? `<button data-act="h-round">${icon('hall', 18)}قرار گروهی</button>` : ''}
    <button data-act="settings" aria-label="تنظیم زمان">${icon('settings', 19)}</button>
    <button data-act="${current === 'rest' && !running && !api.state.timer.remaining ? 'mode' : 'run'}">${icon(running ? 'pause' : 'play', 17)}${running ? 'مکث' : api.state.timer?.remaining ? 'ادامه' : current === 'rest' ? 'تمرکز' : 'شروع مطالعه'}</button></div>`,
    )
  }
  function tick() {
    if (!visible) return
    if (personalDesk && member?.away && member.away <= now()) return refresh()
    for (const el of document.querySelectorAll('[data-return]')) {
      const value = clock(Math.max(0, Math.ceil((+el.dataset.return - now()) / 1000)))
      if (value !== el.textContent) el.textContent = value
    }
    for (const el of document.querySelectorAll('[data-elapsed]')) {
      const m = at(+el.dataset.elapsed)
      if (!m || !['pause', 'reading'].includes(m.mode)) {
        if (el.textContent) el.textContent = ''
        continue
      }
      const total = m.minutes * 60000
      const elapsed = total - m.left + (m.mode === 'reading' ? now() - m.at : 0)
      const text = clock(Math.floor(Math.min(total, Math.max(0, elapsed)) / 1000))
      if (el.textContent !== text) {
        el.textContent = text
        el.closest('.brassTag')?.style.setProperty(
          '--progress',
          Math.min(100, Math.max(0, (100 * elapsed) / total)) + '%',
        )
      }
    }
    if (round && $('[data-count]'))
      $('[data-count]').textContent =
        fa(Math.max(0, Math.ceil((round.start - now()) / 1000))) + ' ثانیه تا شروع'
  }
  function scroll(direction) {
    first = ((first - 1 + direction * columns + 12) % 12) + 1
    refresh()
  }
  function seat(n) {
    if (at(n)) return peer(n)
    modal(
      'صندلی ' + fa(n),
      `<label>نام مستعار<input name="alias" maxlength="22" required value="${safe(member?.name || labels[n - 1])}" autofocus></label>
      ${goalFields()}${cardFields()}
      <label class="checkline"><input type="checkbox" name="remember" ${api.state.favoriteSeat === n ? 'checked' : ''}>این صندلی رو به خاطر بسپار</label>
      <small>${personalDesk ? 'این میز فقط روی همین دستگاه دیده می‌شود.' : 'نام مستعار، تصویرک، نوع فعالیت انتخابی، وضعیت و زمان نوبت تا ترک میز یا بستن صفحه دیده می‌شن. هدف و عنوان درس خصوصی می‌مونن.'}</small>
      <p role="alert" id="aliasError"></p>`,
      (data) => {
        const { alias } = data
        if (!/^[\p{L}\p{M}\p{N} ‌_-]{1,22}$/u.test(alias.trim()) || !/[\p{L}\p{N}]/u.test(alias)) {
          $('#aliasError').textContent = 'برای نام فقط حروف، عدد، فاصله، خط تیره و زیرخط بنویس.'
          return false
        }
        if (data.remember) api.state.favoriteSeat = n
        else if (api.state.favoriteSeat === n) delete api.state.favoriteSeat
        storeGoal(data)
        join({
          seat: n,
          name: alias.trim(),
          face: api.state.face,
          subject: +data.subject,
          quiet: !!data.quiet,
        })
      },
      member ? 'جابه‌جایی' : 'نشستن پشت میز',
    )
    bindGoal()
  }
  function peer(n) {
    const m = at(n)
    if (!m) return
    reveal(n)
    refresh()
    if (n === member?.seat)
      return $(
        review?.title ? '.deskExtras' : round && mode() === 'ready' ? '.hallRound' : '.hallControls',
      ).scrollIntoView({
        block: 'nearest',
      })
    modal(
      'صندلی ' + fa(n),
      `<div class="readerInfo">${face(m.face)}<b>${m.quiet ? icon('silent', 13) : ''}${safe(m.name)}</b></div>
      <p>${m.away ? 'در حال تنفس' : status[m.mode]}${!m.away && ['reading', 'pause'].includes(m.mode) ? ' · <bdi data-elapsed="' + n + '"></bdi> از ' + fa(m.minutes) + ' دقیقه' : ''}</p>
      ${m.subject ? `<p>فعالیت · ${topics[m.subject]}</p>` : ''}
      ${m.quiet || m.away ? 'فعلاً تشویق دریافت نمی‌کنه.' : member ? `<button class="link" id="cheer" data-seat="${n}" data-reader="${safe(m.name)}">${icon('send', 18)}فرستادن موشک تشویق</button>` : 'برای تشویق، اول یک صندلی بگیر.'}`,
    )
    if ($('#cheer'))
      $('#cheer').onclick = () => {
        send({ type: 'cheer', seat: n, name: m.name })
        $('dialog').close()
      }
    tick()
  }
  function invite() {
    const url = new URL(location.pathname, location.href)
    url.hash = room === 'public' ? 'hall' : 'hall/' + room
    modal(
      'دعوت از دوست',
      `<p>${room === 'public' ? 'با این لینک وارد سالن عمومی می‌شید.' : 'هر کسی این لینک رو داشته باشه می‌تونه وارد سالن بشه.'}</p>
    <input aria-label="لینک سالن" dir="ltr" readonly value="${safe(url.href)}" id="hallLink">
    <div class="actions"><button class="primary" id="copyHall">کپی لینک</button>
    <button id="changeHall">${room === 'public' ? 'ساخت سالن جدا' : 'رفتن به سالن عمومی'}</button></div>
    ${member ? '<p>با عوض کردن سالن، صندلی فعلی آزاد می‌شه و زمان‌سنج ادامه پیدا می‌کنه.</p>' : ''}`,
    )
    $('#copyHall').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url.href)
        if ($('#copyHall')) $('#copyHall').textContent = 'کپی شد'
      } catch {
        $('#hallLink')?.select()
        if ($('#copyHall')) $('#copyHall').textContent = 'لینک رو کپی کن'
      }
    }
    $('#changeHall').onclick = () => {
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('')
      if (room === 'public') window.addEventListener('hashchange', invite, { once: true })
      location.hash = room === 'public' ? 'hall/' + key : 'hall'
    }
  }
  function handle(action, id) {
    switch (action) {
      case 'near': {
        near = !near
        const stage = $('.hallStage')
        stage.classList.toggle('closeDesk', near)
        const toggle = stage.querySelector('.closeDeskToggle')
        toggle.setAttribute('aria-pressed', String(near))
        toggle.innerHTML = icon(near ? 'shrink' : 'expand', 17) + (near ? 'نمای سالن' : 'نمای نزدیک')
        const chosen = near
          ? member?.seat || users.find((u) => u.seat >= first && u.seat < first + columns)?.seat || first
          : first
        columns = near || stage.clientWidth < 610 ? 1 : 3
        reveal(chosen)
        return refresh()
      }
      case 'atmosphere':
        return environment.panel()
      case 'sound':
        return environment.toggle()
      case 'window':
        api.state.hallWindow = +id
        api.save()
        api.render()
        document
          .querySelectorAll('.windowChoices button')
          .forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.id === id)))
        return
      case 'card':
        return editDesk()
      case 'finished':
        if (review?.id) {
          const task = api.state.tasks.find((t) => t.id === review.id)
          if (task) {
            task.done = true
            task.suggested = false
            api.save()
          }
        }
        plan = {}
        review = null
        notify('هدفت انجام شد.')
        return refresh()
      case 'again':
        review = null
        return refresh()
      case 'away': {
        if (!member) return
        const yes = !at(member.seat)?.away
        if (yes && mode() === 'reading') api.handle('run')
        if (personalDesk) {
          member.away = yes ? now() + 300000 : 0
          return refresh()
        }
        return send({ type: 'away', yes })
      }
      case 'quiet':
        if (!member) return
        return send({ type: 'card', subject: member.subject, quiet: !member.quiet })
      case 'live':
        location.hash = 'hall'
        return
      case 'invite':
        return invite()
      case 'seat':
        return seat(+id)
      case 'peer':
        return peer(+id)
      case 'reveal':
        reveal(+id)
        return refresh()
      case 'scroll':
        return scroll(+id)
      case 'retry':
        connect()
        return refresh()
      case 'leave':
        if (!personalDesk && ready) send({ type: 'leave' })
        member = pending = consent = null
        refresh()
        return notify(api.state.timer?.end ? 'صندلی آزاد شد. زمان‌سنج شخصی ادامه داره.' : 'صندلی آزاد شد.')
      case 'round': {
        const minutes = api.state.focus
        return modal(
          'قرار گروهی',
          `<p>۲۰ ثانیه به هم‌درس‌ها فرصت می‌دی همراهت بشن. بعدش زمان‌سنج ${fa(minutes)} دقیقه‌ای تو و هر کس که پذیرفته شروع می‌شه، حتی اگر تنها باشی.</p>`,
          () => {
            if (!member || round || !ready || mode() !== 'ready') return notify('شرایط قرار تغییر کرده.')
            consent = { minutes }
            send({ type: 'round', minutes })
          },
          'شروع شمارش معکوس',
        )
      }
      case 'accept': {
        if (!round || round.start !== +id || !member) return
        const yes = !at(member.seat)?.accepted
        consent = yes ? round : null
        send({ type: 'accept', yes, start: +id })
      }
    }
  }
  document.addEventListener('keydown', (e) => {
    if (visible && near && !$('dialog').open && e.key === 'Escape') {
      handle('near')
      $('.closeDeskToggle').focus({ preventScroll: true })
    }
  })
  window.addEventListener('pagehide', () => {
    member = null
    environment.stop()
    disconnect()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) attach(hallRoute())
  })
  return {
    view,
    attach,
    tick,
    handle,
    assignment,
    completed,
    get personalDesk() {
      return personalDesk
    },
  }
}
