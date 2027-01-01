// Environmental sound only. All three layers are generated locally after an explicit click.
const windows = ['حیاط دانشگاه', 'دریاچهٔ شب', 'شب بارانی', 'تالار آفتاب', 'باران در تالار']
// Stable IDs preserve the original three scenes stored on existing devices.
const order = [3, 4, 0, 1, 2]
const layers = ['باران روی شیشه', 'ورق خوردن کتاب', 'آتش شومینه']
const clamp = (n) => (Number.isInteger(n) && n >= 0 && n <= 100 ? n : 0)

function soundscape() {
  const context = new AudioContext()
  const gains = layers.map(() => {
    const g = context.createGain()
    g.gain.value = 0
    g.connect(context.destination)
    return g
  })
  function noise(seconds, channel, filter, freq, level, loop = false) {
    const count = Math.ceil(context.sampleRate * seconds)
    const clip = context.createBuffer(1, count, context.sampleRate)
    const pcm = clip.getChannelData(0)
    for (let i = 0; i < count; i++) pcm[i] = Math.random() * 2 - 1
    const source = context.createBufferSource()
    source.buffer = clip
    source.loop = loop
    const eq = context.createBiquadFilter()
    eq.type = filter
    eq.frequency.value = freq
    const gain = context.createGain()
    gain.gain.value = level
    source.connect(eq).connect(gain).connect(gains[channel])
    source.start()
    return { eq, gain: gain.gain }
  }
  noise(5, 0, 'lowpass', 1200, 0.38, true)
  noise(4, 0, 'highpass', 4800, 0.038, true)
  noise(4, 2, 'lowpass', 195, 0.82, true)
  let rustle, crackle
  function page() {
    if (gains[1].gain.value > 0.001) {
      const { eq, gain } = noise(0.79, 1, 'bandpass', 880, 0)
      const t = context.currentTime
      eq.frequency.exponentialRampToValueAtTime(3500, t + 0.44)
      eq.frequency.exponentialRampToValueAtTime(680, t + 0.77)
      gain.setValueCurveAtTime([0, 0.025, 0.02, 0.085, 0.035, 0.07, 0.1, 0.03, 0], t, 0.77)
    }
    rustle = setTimeout(page, 6500 + Math.random() * 13500)
  }
  function spark() {
    if (gains[2].gain.value > 0.001) {
      const { gain } = noise(0.085, 2, 'bandpass', 900 + Math.random() * 2400, 0.035 + Math.random() * 0.11)
      gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.08)
    }
    crackle = setTimeout(spark, 80 + Math.random() * 600)
  }
  rustle = setTimeout(page, 750)
  spark()
  return {
    play() {
      return context.resume()
    },
    set(levels) {
      gains.forEach((g, i) => g.gain.setTargetAtTime(levels[i] / 100, context.currentTime, 0.08))
    },
    close() {
      clearTimeout(rustle)
      clearTimeout(crackle)
      context.close()
    },
  }
}
export function createAmbience(api) {
  const { $, icon, modal, notify, fa } = api
  let mixer
  const theme = () => (order.includes(api.state.hallWindow) ? api.state.hallWindow : 3)
  const levels = () => layers.map((_, i) => clamp((api.state.hallLevels || [33, 42, 12])[i]))
  function stop() {
    mixer?.close()
    mixer = null
    paint()
  }
  function paint() {
    for (const button of document.querySelectorAll('[data-act=h-sound]')) {
      const label = mixer ? 'قطع صدا' : 'پخش صدا'
      button.innerHTML = icon(mixer ? 'volume' : 'muted', 18) + (button.closest('dialog') ? label : '')
      button.setAttribute('aria-label', label)
      button.title = label
      button.setAttribute('aria-pressed', String(!!mixer))
    }
  }
  function toggle() {
    if (mixer) return stop()
    if (!levels().some(Boolean)) {
      api.state.hallLevels = [33, 42, 12]
      api.save()
      if ($('dialog[open] .mixer')) panel()
    }
    try {
      mixer = soundscape()
      const current = mixer
      mixer.set(levels())
      mixer.play().catch(() => {
        if (current === mixer) {
          stop()
          notify('مرورگر پخش صدا رو فعال نکرد.')
        }
      })
      paint()
    } catch {
      stop()
      notify('پخش صدای محیط در این مرورگر پشتیبانی نمی‌شه.')
    }
  }
  function panel() {
    modal(
      'فضای هم‌میز',
      `<div class="windowChoices">${order.map((i) => `<button data-act="h-window" data-id="${i}" aria-pressed="${theme() === i}"><i></i>${windows[i]}</button>`).join('')}</div>
    <div class="mixerTitle"><b>صدای محیط</b><button data-act="h-sound"></button></div>
    <div class="mixer">${layers.map((label, i) => `<label>${label}<input type="range" min="0" max="100" value="${levels()[i]}" data-layer="${i}" dir="ltr"><output>${fa(levels()[i])}</output></label>`).join('')}</div>
    <button id="ambienceDone" class="primary" data-act="close">برگشت به میز</button>`,
    )
    $('.mixer').oninput = ({ target }) => {
      const values = levels()
      values[+target.dataset.layer] = target.valueAsNumber
      target.nextElementSibling.textContent = fa(target.valueAsNumber)
      api.state.hallLevels = values
      mixer?.set(values)
      if (!values.some(Boolean)) stop()
    }
    $('.mixer').onchange = api.save
    paint()
  }
  function windowArt() {
    const count = theme() === 2 || theme() === 4 ? 70 : theme() === 3 ? 32 : 15
    const particles = Array.from(
      { length: count },
      (_, i) =>
        `<i style="--x:${(i * 47.3) % 100}%;--speed:${1 + (i % 8) * 0.14};--delay:-${(i * 3.73) % 15}s"></i>`,
    ).join('')
    return `<div class="hallWindow view${theme()}"><div class="weather" aria-hidden="true">${particles}</div></div>
    <div class="environmentTools"><button data-act="h-atmosphere" aria-label="فضای هم‌میز">${icon('photo', 17)}${windows[theme()]}</button><button data-act="h-sound" aria-label="پخش صدا"></button></div>`
  }
  return { windowArt, paint, stop, panel, toggle, theme }
}
