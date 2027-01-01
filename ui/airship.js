// The envelope is a tapered, ribbed surface of revolution. The cloth, enamel,
// rigging, engine and moving parts all turn together around the keel.
import * as T from './vendor/three.js'
import { batchParts } from './instances.js'
const tau = 2 * Math.PI
const ribs = 20
const belts = [-2.47, -2.29, -1.83, -1.69, -0.94, 1.41, 1.95, 2.14, 2.54]
function weave() {
  const el = document.createElement('canvas')
  el.width = el.height = 256
  const c = el.getContext('2d'),
    image = c.createImageData(256, 256)
  let seed = 32
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const x = (i / 4) % 256,
      y = Math.floor(i / 1024)
    const grain =
      134 + 18 * Math.cos((x * tau) / 4) + 22 * Math.sin((y * tau) / 4) + (seed / 4294967296 - 0.5) * 70
    image.data[i] = image.data[i + 1] = image.data[i + 2] = grain
    image.data[i + 3] = 255
  }
  c.putImageData(image, 0, 0)
  const map = new T.CanvasTexture(el)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(4, 4)
  return map
}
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
  // Lockstitch each gore and shade the seams under the retaining bands.
  c.setLineDash([4, 3])
  c.lineWidth = 1.15
  for (let i = 0; i < ribs; i++) {
    for (const edge of [-3, 3]) {
      c.strokeStyle = edge > 0 ? '#ffd390bc' : '#6b381ca2'
      c.beginPath()
      c.moveTo(0, i * step + edge)
      c.lineTo(1536, i * step + edge)
      c.stroke()
    }
  }
  for (const x of belts) {
    const middle = (x / 5.7 + 0.5) * el.width
    const g = c.createLinearGradient(middle - 25, 0, middle + 25, 0)
    g.addColorStop(0, '#35170400')
    g.addColorStop(0.52, '#351704ad')
    g.addColorStop(1, '#35170400')
    c.fillStyle = g
    c.fillRect(middle - 25, 0, 50, 1536)
  }
  // Faint variations in the dyed warp run the entire length of the cloth.
  for (let i = 0; i < 1536; i++) {
    c.fillStyle = i % 3 ? '#5c17060c' : '#ffeed822'
    c.fillRect(0, i, 1536, 1)
    c.fillStyle = i % 4 ? '#3619030a' : '#ffecc114'
    c.fillRect(i, 0, 1, 1536)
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
  const grain = weave()
  const fabric = new T.MeshStandardMaterial({ map, roughness: 0.79, bumpMap: grain, bumpScale: 0.0024 })
  for (const m of [bronze, walnut, blue]) {
    m.roughness = 0.68
    m.roughnessMap = grain
  }
  const stud = new T.SphereGeometry(1, 9, 6)
  const bolt = (parent, x, y, z, r = 0.013, m = gold) => part(parent, stud, m, x, y, z, r, r, r)
  const hoop = new T.TorusGeometry(1, 0.061, 6, 44)
  function collar(x, y, z, r, mat = gold) {
    const band = part(root, hoop, mat, x, y, z, r, r, r)
    band.rotation.y = Math.PI / 2
  }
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
  for (const x of belts) {
    for (let k = 0; k < ribs; k++) {
      const a = ((k + 0.5) * tau) / ribs
      const r = 1.015 * radius(x) + 0.021
      bolt(root, x, r * Math.cos(a), r * Math.sin(a), 0.018, bronze)
    }
    skin(x - 0.025, x + 0.025, 0.021, 2, gold)
    skin(x + 0.03, x + 0.05, 0.017, 1, bronze)
  }
  for (const d of [-1, 1]) {
    part(root, sphere, bronze, 2.72 * d, 0, 0, 0.21, 0.35, 0.35)
    part(root, sphere, gold, 2.87 * d, 0, 0, 0.14, 0.19, 0.19)
    collar(d * 2.895, 0, 0, 0.196)
    collar(d * 2.983, 0, 0, 0.121, bronze)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      bolt(root, 2.87 * d, 0.244 * Math.cos(a), 0.244 * Math.sin(a), 0.017)
    }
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
      const enamel = part(g, cube, red, -2.883, 0.98, z, 0.64, 0.125, 0.009)
      enamel.rotation.z = -0.025
      for (let i = 0; i < 5; i++) bolt(g, -3.16 + i * 0.136, 0.98, z * 1.6, 0.016)
      cable(g, gold, [-3.07, 0.48, z], [-2.89, 1.146, z], 0.012)
      cable(g, bronze, [-2.88, 0.372, z], [-2.68, 1.136, z], 0.009)
      cable(g, gold, [-3.16, 0.82, z], [-2.33, 0.82, z], 0.018)
    }
    batchParts(g)
  }
  // A swept propeller with a twisted airfoil, narrower at the root and tip.
  const blade = new T.SphereGeometry(1, 18, 18)
  const coords = blade.attributes.position
  for (let i = 0; i < coords.count; i++) {
    const t = (coords.getY(i) + 1) / 2
    const a = 0.9 - 1.35 * t
    const u = coords.getX(i) * 0.021,
      z = coords.getZ(i) * (0.031 + 0.076 * t)
    coords.setXYZ(
      i,
      u * Math.cos(a) - z * Math.sin(a),
      0.044 + t * 0.453,
      0.11 * t * t + z * Math.cos(a) + u * Math.sin(a),
    )
  }
  blade.computeVertexNormals()
  const screws = []
  const count = 10,
    lamps = Array.from({ length: count }, () => [])
  // A bowed lacquer hull below a glass cabin.
  part(root, sphere, walnut, 0.16, -1.51, 0, 1.62, 0.33, 0.36)
  part(root, sphere, gold, 0.16, -1.57, 0, 1.56, 0.226, 0.38)
  part(root, sphere, blue, 0.16, -1.61, 0, 1.5, 0.235, 0.346)
  part(root, new T.RoundedBoxGeometry(2.48, 0.39, 0.593, 3, 0.06), walnut, 0.23, -1.33)
  part(root, new T.RoundedBoxGeometry(2.58, 0.083, 0.624, 2, 0.037), blue, 0.23, -1.157)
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
      part(root, cube, bronze, x, -1.265, 0.33 * s, 0.18, 0.012, 0.012)
      bolt(root, x, -1.463, 0.327 * s, 0.012)
    }
    for (const y of [-1.447, -1.194]) part(root, cube, gold, 0.231, y, 0.326 * s, 2.425, 0.016, 0.03)
    // Rope rail and gunwale stanchions.
    for (const y of [-1.573, -1.425]) cable(root, gold, [-1.02, y, 0.39 * s], [1.32, y, 0.39 * s], 0.011)
    for (let i = 0; i <= 10; i++) {
      const x = -1.02 + 0.234 * i
      cable(root, bronze, [x, -1.598, 0.321 * s], [x, -1.424, 0.39 * s], 0.011)
      bolt(root, x, -1.425, 0.39 * s, 0.018)
      bolt(root, x, -1.573, 0.39 * s, 0.015, bronze)
    }
    for (const x of [-1.83, -0.94, 1.41, 1.98]) {
      const y = -radius(x) * 0.57
      const anchor = [x, y, 0.823 * radius(x) * s]
      cable(root, bronze, anchor, [x * 0.69, -1.51, s * 0.34], 0.017)
      cable(root, blue, anchor, [x * 0.24, -1.55, s * 0.36], 0.009)
      part(root, sphere, gold, ...anchor, 0.048, 0.048, 0.048)
    }
    for (const x of [-0.85, -0.39]) {
      cable(root, bronze, [x, -1.47, 0.32 * s], [x + 0.13, -1.526, 0.89 * s], 0.032)
      cable(root, gold, [x + 0.18, -1.15, 0.32 * s], [x + 0.13, -1.526, 0.89 * s], 0.016)
    }
    for (let i = 0; i < 7; i++) {
      const x = -0.69 + i * 0.061
      collar(x, -1.52, 0.89 * s, 0.161 * Math.sqrt(1 - ((x + 0.57) / 0.51) ** 2), i % 3 ? bronze : gold)
    }
    collar(-0.95, -1.52, 0.89 * s, 0.144)
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12
      bolt(root, -0.806, -1.52 + 0.17 * Math.sin(a), 0.89 * s + 0.17 * Math.cos(a), 0.013, bronze)
    }
    part(root, sphere, blue, -0.57, -1.52, 0.89 * s, 0.51, 0.16, 0.16)
    part(root, sphere, gold, -0.78, -1.52, 0.89 * s, 0.31, 0.17, 0.17)
    const p = new T.Group()
    root.add(p)
    p.position.set(-1.14, -1.52, 0.89 * s)
    screws.push(p)
    for (let i = 0; i < 3; i++) {
      const t = (i * tau) / 3
      part(p, blade, bronze).rotation.x = t
    }
    part(p, sphere, gold, 0, 0, 0, 0.1, 0.096, 0.096)
    batchParts(p)
    part(root, sphere, light, 1.49, -1.31, 0.19 * s, 0.055, 0.12, 0.065)
  }
  part(root, cube, blue, 1.46, -1.32, 0, 0.06, 0.37, 0.58)
  part(root, cube, light, 1.5, -1.31, 0, 0.04, 0.16, 0.24)
  collar(1.52, -1.31, 0, 0.13)
  batchParts(root, new Set(lamps.flat()))
  return {
    root,
    grain,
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
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.96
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
  const { root, screws, map, grain, setProgress, glass } = model(progress)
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
        if (m.isInstancedMesh) assets.add(m)
        assets.add(m.material)
        assets.add(m.geometry)
      }
    })
    assets.add(glass)
    assets.add(grain)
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
