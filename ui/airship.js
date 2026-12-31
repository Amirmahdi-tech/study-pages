// The envelope is a tapered, ribbed surface of revolution. The cloth, enamel,
// rigging, engine and moving parts all turn together around the keel.
import * as T from './vendor/three.js'
const tau = 2 * Math.PI
const ribs = 20
function silk() {
  const el = document.createElement('canvas')
  el.width = el.height = 1536
  const c = el.getContext('2d')
  const brass = '#eaa340',
    cream = '#ffebb3',
    ink = '#103354'
  c.fillStyle = cream
  c.fillRect(0, 0, 1536, 1536)
  const step = 1536 / ribs
  function path(d, fill, stroke, width = 3) {
    const p = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke(p)
    }
  }
  for (let i = 0; i < ribs; i++) {
    c.save()
    c.translate(0, i * step)
    const g = c.createLinearGradient(0, 0, 0, step)
    const lower = i >= 6 && i < 14
    for (const [v, col] of [
      [0, '#794322'],
      [0.035, lower ? '#1c4a61' : '#f7ca78'],
      [0.4, lower ? '#236276' : '#fff0c0'],
      [0.9, lower ? ink : '#f6ca80'],
      [1, '#744020'],
    ])
      g.addColorStop(v, col)
    c.fillStyle = g
    c.fillRect(0, 0, 1536, step + 1)
    for (const side of [1, -1]) {
      c.save()
      if (side === -1) {
        c.translate(1536, 0)
        c.scale(-1, 1)
      }
      const len = side === 1 ? 518 : 367
      path('M0 0H' + len + 'Q' + (len - 230) + ' 34 ' + len + ' ' + step + 'H0Z', ink, brass, 6)
      path('M0 5H' + (len - 96) + 'Q' + (len - 229) + ' 36 ' + (len - 96) + ' 72H0Z', '#105367', '#fbc561', 2)
      path('M0 6H' + (len - 168) + 'L' + (len - 122) + ' 38L' + (len - 168) + ' 70H0Z', ink, brass)
      path('M' + (len - 154) + ' 38l-23 -10 -26 10 26 10Z', cream)
      c.restore()
    }
    c.restore()
  }
  for (const y of [384, 1152]) {
    c.save()
    c.translate(820, y)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      for (let i = 0; i < 4; i++) {
        const len = 354 - i * 49
        c.translate(0, i === 0 ? -52 : 30)
        path(
          'M0 0Q132 32 ' + len + ' -48Q' + (len - 10) + ' -16 ' + (len - 62) + ' 0Q180 56 0 37Z',
          ink,
          brass,
          4,
        )
        path('M120 17Q200 15 ' + (len - 34) + ' -25L' + (len - 73) + ' -4Z', cream)
      }
      c.restore()
    }
    c.scale(1, 1.09)
    for (const [r, col] of [
      [124, ink],
      [116, brass],
      [111, ink],
      [90, brass],
      [88, '#185569'],
    ]) {
      c.fillStyle = col
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.fill()
    }
    for (let i = 0; i < 48; i++) {
      c.rotate(tau / 48)
      c.fillStyle = cream
      c.fillRect(-1, -107, 2, i % 3 ? 7 : 14)
    }
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8)
      c.save()
      if (i % 2 === 0) c.scale(0.68, 0.68)
      path('M-19 -19L0 -101L19 -19L0 0Z', brass, ink)
      path('M0 0V-96L18 -19Z', cream)
      c.restore()
    }
    c.restore()
  }
  for (let x = 0; x < 1536; x += 4) {
    c.fillStyle = x % 12 ? '#60301a13' : '#ffecc128'
    c.fillRect(x, 0, 1, 1536)
  }
  const map = new T.CanvasTexture(el)
  map.anisotropy = 4
  map.colorSpace = 'srgb'
  return map
}
function model(progress) {
  const root = new T.Group(),
    cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 22, 16)
  const rod = new T.CylinderGeometry(1, 1, 1, 9)
  const metal = (color, metalness = 0.65, roughness = 0.34) =>
    new T.MeshStandardMaterial({ color, metalness, roughness })
  const gold = metal(0xffbc55),
    bronze = metal(0xb56826),
    blue = metal(0x164766, 0.41),
    walnut = metal(0x743419, 0.18),
    red = metal(0xa22b17, 0.27)
  const light = new T.MeshBasicMaterial({ color: 0xffdc7b })
  const glass = metal(0x082332, 0.25, 0.16)
  const map = silk()
  const fabric = new T.MeshStandardMaterial({ map, roughness: 0.63 })
  function part(parent, geometry, material, x = 0, y = 0, z = 0, a = 1, b = 1, d = 1) {
    const m = new T.Mesh(geometry, material)
    m.position.set(x, y, z)
    m.scale.set(a, b, d)
    parent.add(m)
    return m
  }
  function cable(parent, mat, start, end, r = 0.009) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end)
    const p = a.clone().lerp(b, 0.5)
    const m = part(parent, rod, mat, p.x, p.y, p.z, r, a.distanceTo(b), r)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
    return m
  }
  const radius = (x) => Math.sqrt(Math.max(0, 1 - (x / 2.85) ** 2)) * (1 + 0.088 * x)
  function skin(x0, x1, extra, n, mat) {
    const shape = new T.PlaneGeometry(1, 1, n, ribs * 8)
    const { position, uv } = shape.attributes
    for (let i = 0; i < position.count; i++) {
      const t = (1 - uv.getY(i)) * tau,
        x = x0 + uv.getX(i) * (x1 - x0)
      const r = radius(x) * (1 - 0.015 * Math.cos(ribs * t)) + extra
      position.setXYZ(i, x, Math.cos(t) * r, Math.sin(t) * r)
    }
    shape.computeVertexNormals()
    part(root, shape, mat)
  }
  skin(-2.85, 2.85, 0, 136, fabric)
  for (const x of [-2.47, -2.29, -1.83, -1.69, -0.94, 1.41, 1.95, 2.14, 2.54]) {
    skin(x - 0.025, x + 0.025, 0.021, 2, gold)
    skin(x + 0.03, x + 0.05, 0.017, 1, bronze)
  }
  for (const d of [-1, 1]) {
    part(root, sphere, bronze, 2.72 * d, 0, 0, 0.21, 0.35, 0.35)
    part(root, sphere, gold, 2.87 * d, 0, 0, 0.14, 0.19, 0.19)
    part(root, sphere, light, 3 * d, 0, 0, 0.053, 0.065, 0.065)
  }
  // Four swept rudders with enamel insets and raised metal edges.
  for (let i = 0; i < 4; i++) {
    const g = new T.Group()
    root.add(g)
    g.rotation.x = (i * tau) / 4
    const tip = [-3.27, 1.18, 0],
      aft = [-3.02, 0.3, 0],
      fore = [-1.86, 0.43, 0]
    const wing = new T.PlaneGeometry()
    const v = wing.attributes.position
    v.setXYZ(0, ...tip)
    v.setXYZ(1, -2.66, 1.14, 0)
    v.setXYZ(2, ...aft)
    v.setXYZ(3, ...fore)
    blue.side = T.DoubleSide
    part(g, wing, blue)
    for (const [a, b] of [
      [tip, aft],
      [tip, [-2.66, 1.14, 0]],
      [[-2.66, 1.14, 0], fore],
      [fore, aft],
    ])
      cable(g, gold, a, b, 0.024)
    for (const z of [-0.01, 0.01]) {
      cable(g, red, [-3.19, 0.98, z], [-2.53, 0.98, z], 0.092)
      cable(g, gold, [-3.16, 0.82, z], [-2.33, 0.82, z], 0.018)
    }
  }
  const screws = []
  const count = 10,
    lamps = Array.from({ length: count }, () => [])
  // A bowed lacquer hull below a glass cabin.
  part(root, sphere, walnut, 0.16, -1.51, 0, 1.62, 0.33, 0.36)
  part(root, sphere, gold, 0.16, -1.57, 0, 1.56, 0.226, 0.38)
  part(root, sphere, blue, 0.16, -1.61, 0, 1.5, 0.235, 0.346)
  part(root, cube, walnut, 0.23, -1.33, 0, 2.44, 0.39, 0.57)
  part(root, cube, gold, 0.23, -1.115, 0, 2.62, 0.056, 0.64)
  for (const s of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const x = 1.31 - i * 0.24
      part(root, cube, bronze, x, -1.32, 0.29 * s, 0.22, 0.33, 0.03)
      lamps[i].push(
        part(
          root,
          cube,
          i < Math.floor(progress * count) ? light : glass,
          x,
          -1.31,
          0.314 * s,
          0.166,
          0.24,
          0.022,
        ),
      )
      part(root, cube, gold, x, -1.31, 0.33 * s, 0.014, 0.24, 0.012)
    }
    for (const x of [-1.83, -0.94, 1.41, 1.98]) {
      const y = -radius(x) * 0.57
      const anchor = [x, y, 0.823 * radius(x) * s]
      cable(root, bronze, anchor, [x * 0.69, -1.51, s * 0.34], 0.017)
      cable(root, blue, anchor, [x * 0.24, -1.55, s * 0.36], 0.009)
      part(root, sphere, gold, ...anchor, 0.048, 0.048, 0.048)
    }
    for (let i = 0; i < 4; i++)
      cable(root, bronze, [-0.8, -1.52, 0.32 * s], [0.13, -1.52, 0.82 * s], 0.042).position.x += i * 0.27
    part(root, sphere, blue, -0.57, -1.52, 0.89 * s, 0.51, 0.16, 0.16)
    part(root, sphere, gold, -0.78, -1.52, 0.89 * s, 0.31, 0.17, 0.17)
    const p = new T.Group()
    root.add(p)
    p.position.set(-1.14, -1.52, 0.89 * s)
    screws.push(p)
    for (let i = 0; i < 3; i++) {
      const t = (i * tau) / 3
      part(p, sphere, bronze, 0, 0.235 * Math.cos(t), 0.235 * Math.sin(t), 0.032, 0.254, 0.067).rotation.x = t
    }
    part(p, sphere, gold, 0, 0, 0, 0.1, 0.096, 0.096)
    part(root, sphere, light, 1.49, -1.31, 0.19 * s, 0.055, 0.12, 0.065)
  }
  part(root, cube, blue, 1.46, -1.32, 0, 0.06, 0.37, 0.58)
  part(root, cube, light, 1.5, -1.31, 0, 0.04, 0.16, 0.24)
  return {
    root,
    screws,
    map,
    glass,
    setProgress(value) {
      lamps.forEach((pair, i) =>
        pair.forEach((m) => (m.material = i < Math.floor(value * count) ? light : glass)),
      )
    },
  }
}

export function launch(host, progress) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!context) return
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-3.65, 3.65, 1.85, -1.85, 0.1, 50)
  camera.position.set(0, 0, 14)
  const env = new T.RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer)
  const reflections = pmrem.fromScene(env, 0.04)
  env.dispose()
  pmrem.dispose()
  scene.environment = reflections.texture
  scene.environmentIntensity = 0.43
  scene.add(new T.HemisphereLight(0xb6d5ff, 0xe08c5b, 0.7))
  for (const [x, y, z, c, i] of [
    [-5, 4, -3, 0xffbd6a, 3.6],
    [4, 3, 4, 0xffead1, 1.58],
    [-1, -4, 0, 0xff9341, 1.4],
  ]) {
    const key = new T.DirectionalLight(c, i)
    key.position.set(x, y, z)
    scene.add(key)
  }
  const { root, screws, map, setProgress, glass } = model(progress)
  root.scale.setScalar(0.935)
  scene.add(root)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const still = () => document.documentElement.classList.contains('quiet') || reduce.matches
  let mount,
    frame,
    visible = false,
    drag,
    angle = 0,
    target = 0,
    last = 0,
    phase = 0
  const pause = () => {
    cancelAnimationFrame(frame)
    frame = null
  }
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    frame = null
    const dt = Math.min((now - last) / 1000, 0.065)
    if (dt < 0.041 && !drag && !still()) {
      wake()
      return
    }
    last = now
    if (!still()) phase += dt
    const moving = Math.abs(target - angle) > 0.001 && !still()
    angle = moving ? angle + (target - angle) * Math.min(1, dt * (drag ? 26 : 8)) : target
    root.rotation.set(
      -0.19 + 0.05 * Math.cos(phase * 0.64),
      angle - 0.39 + 0.08 * Math.sin(phase * 0.45),
      0.12 + 0.022 * Math.sin(phase * 0.92),
      'ZXY',
    )
    root.position.set(0.14, 0.33 + 0.07 * Math.sin(phase * 1.12), 0)
    screws.forEach((s, i) => (s.rotation.x = phase * (i ? -6 : 6)))
    renderer.render(scene, camera)
    mount.classList.add('flying')
    if (!still() || moving) wake()
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.target !== mount) return
    visible = entry.isIntersecting
    if (visible) wake()
    else pause()
  })
  const resize = new ResizeObserver(() => {
    const w = Math.round(Math.min(1280, mount.clientWidth * Math.max(1.6, devicePixelRatio)))
    if (w && w !== canvas.width) {
      renderer.setSize(w, Math.round((w * 3.7) / 7.3), false)
      wake()
    }
  })
  const listeners = new AbortController(),
    options = { signal: listeners.signal }
  function attach(el, value) {
    resize.disconnect()
    observer.disconnect()
    mount = el
    drag = null
    setProgress(value)
    el.prepend(canvas)
    const control = el.querySelector('button')
    control.hidden = false
    const hero = el.closest('.panorama')
    const panel = hero.querySelector('.inspection')
    const turns = panel.querySelectorAll('button')
    turns[0].onclick = () => {
      target += tau / 8
      wake()
    }
    turns[1].onclick = () => {
      target -= tau / 8
      wake()
    }
    control.onclick = () => {
      const open = hero.classList.toggle('inspectHull')
      control.setAttribute('aria-expanded', String(open))
      control.title = open ? 'بازگشت به خانه' : 'نمای نزدیک کشتی'
      control.setAttribute('aria-label', control.title)
      panel.hidden = !open
      if (!open) target = 0
      wake()
    }
    control.onkeydown = (e) => {
      if (e.key === 'Home') target = 0
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') target += e.key === 'ArrowRight' ? 0.3 : -0.3
      else return
      e.preventDefault()
      wake()
    }
    observer.observe(el)
    resize.observe(el)
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { start: e.clientX, angle }
  }
  canvas.onpointermove = (e) => {
    if (drag && e.isPrimary) {
      target = drag.angle + ((e.clientX - drag.start) * tau) / canvas.clientWidth
      wake()
    }
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.ondblclick = () => {
    target = 0
    wake()
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : wake()), options)
  reduce.addEventListener('change', wake, options)
  function dispose() {
    visible = false
    pause()
    listeners.abort()
    observer.disconnect()
    resize.disconnect()
    const assets = new Set()
    root.traverse((m) => {
      if (m.isMesh) {
        assets.add(m.material)
        assets.add(m.geometry)
      }
    })
    assets.add(glass)
    assets.add(map)
    assets.add(reflections)
    assets.forEach((a) => a.dispose())
    renderer.dispose()
    canvas.remove()
  }
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      if (mount.closest('.inspectHull')) mount.querySelector('button').click()
      mount.classList.remove('flying')
      mount.querySelector('button').hidden = true
      dispose()
    },
    options,
  )
  attach(host, progress)
  return { attach, dispose, lost: () => listeners.signal.aborted }
}
