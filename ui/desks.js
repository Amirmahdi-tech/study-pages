// The counter is six world units per reader. Render only on interaction.
import * as T from './vendor/three.js'
const pi = Math.PI
function wood(c) {
  c.fillStyle = '#864622'
  c.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 1400; i++) {
    const y = i * 0.4 - 24
    c.lineWidth = 1 + Math.sin(i * 8.12) * 0.7
    c.strokeStyle = i % 3 ? '#300f0790' : '#ffb96750'
    c.beginPath()
    for (let x = 0; x <= 1024; x += 3)
      c.lineTo(
        x,
        y +
          Math.sin(x * 0.01 + y * 0.03) * 3 +
          Math.sin(x * 0.021 + y * 0.25) * 1.2 +
          8 * Math.sin(y * 0.062 + x * 0.008),
      )
    c.stroke()
  }
}
function glass(c) {
  const g = c.createLinearGradient(0, 0, 0, 512)
  for (const [t, tint] of [
    [0, '#003836'],
    [0.3, '#1cbe98'],
    [0.58, '#006773'],
    [0.86, '#39b39c'],
    [1, '#ffcd62'],
  ])
    g.addColorStop(t, tint)
  c.fillStyle = g
  c.fillRect(0, 0, 1024, 512)
  c.lineWidth = 9
  c.strokeStyle = '#261708'
  for (let i = 0; i <= 16; i++) {
    const x = i * 64
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, 512)
    c.moveTo(x, 186)
    c.quadraticCurveTo(x + 32, 228, x + 64, 186)
    c.stroke()
    c.beginPath()
    c.moveTo(x - 33, 422)
    c.lineTo(x, 239)
    c.lineTo(x + 33, 422)
    c.lineTo(x, 485)
    c.closePath()
    c.fillStyle = i % 2 ? '#ffd575' : '#ba5c22'
    c.fill()
    c.stroke()
  }
}
function pages(c) {
  c.fillStyle = '#fae6ba'
  c.fillRect(0, 0, 1024, 512)
  c.fillStyle = '#b4804e'
  c.fillRect(80, 100, 850, 6)
  for (let y = 136; y < 450; y += 23) {
    c.fillStyle = '#826349'
    for (let x = 926; x > 108; x -= 47)
      c.fillRect(x, y, -17 - 24 * Math.sin(y * 0.15 + x) * Math.sin(y * x), 6)
  }
  const grad = c.createLinearGradient(0, 0, 1024, 0)
  grad.addColorStop(0, '#40150096')
  grad.addColorStop(0.18, '#ebbb6100')
  grad.addColorStop(0.85, '#ebbb6100')
  grad.addColorStop(1, '#40150055')
  c.fillStyle = grad
  c.fillRect(0, 0, 1024, 512)
}
export function desks() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!context) return null
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-9, 9, 2.94, -1.06, 0.1, 80)
  const resources = new Set()
  const keep = (x) => {
    resources.add(x)
    return x
  }
  function texture(draw) {
    const el = document.createElement('canvas')
    el.width = 1024
    el.height = 512
    draw(el.getContext('2d'))
    const map = keep(new T.CanvasTexture(el))
    map.colorSpace = 'srgb'
    map.anisotropy = 4
    return map
  }
  const env = new T.RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = keep(pmrem.fromScene(env, 0.04)).texture
  scene.environmentIntensity = 0.22
  env.dispose()
  pmrem.dispose()
  scene.add(new T.HemisphereLight(0xffe1b1, 0x644226, 0.61))
  const key = new T.DirectionalLight(0xffd598, 1.48)
  key.position.set(-5, 8, 3)
  scene.add(key)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -10, right: 10, bottom: -7, top: 7, near: 0.2, far: 25 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(2048, 1024)
  key.shadow.bias = -0.0006
  key.shadow.normalBias = 0.019
  const rim = new T.DirectionalLight(0xa4c9ff, 1.04)
  rim.position.set(0, 4, -5)
  scene.add(rim)
  const cube = keep(new T.BoxGeometry()),
    sphere = keep(new T.SphereGeometry(1, 32, 18)),
    plane = keep(new T.PlaneGeometry())
  const shapes = new Map()
  const mat = (color, options = {}) => keep(new T.MeshStandardMaterial({ color, ...options }))
  const brass = mat('#e1a34a', { metalness: 0.85, roughness: 0.35 }),
    bronze = mat('#794526', { metalness: 0.58, roughness: 0.43 })
  const grain = texture(wood)
  const timber = mat('#be9279', { map: grain, bumpMap: grain, bumpScale: 0.012 })
  const cream = mat('#f7dda2'),
    ink = mat('#191211'),
    china = mat('#c5dcd5', { roughness: 0.16 })
  const lettering = texture(pages)
  const paper = mat('#edd9c0', { map: lettering, roughness: 1 })
  const litPaper = mat('#ffe8b9', {
    map: lettering,
    emissive: '#e5a043',
    emissiveIntensity: 0.49,
    emissiveMap: lettering,
  })
  const leather = texture((c) => {
    c.fillStyle = '#943b22'
    c.fillRect(0, 0, 1024, 512)
    c.strokeStyle = '#ffd38c'
    c.lineWidth = 3
    for (const i of [28, 42, 72]) c.strokeRect(i, i / 2, 1024 - 2 * i, 512 - i)
    c.translate(512, 256)
    c.scale(2, 1)
    c.fillStyle = '#ffcd77'
    for (let i = 0; i < 20; i++) {
      c.rotate(pi / 10)
      c.beginPath()
      c.ellipse(0, -61, 19, 50, 0, 0, 2 * pi)
      c.stroke()
      c.beginPath()
      c.ellipse(0, -121, 4, 9, 0, 0, 2 * pi)
      c.fill()
    }
    for (const r of [134, 144, 40]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * pi)
      c.stroke()
    }
    for (let i = 0; i < 40000; i++) {
      c.fillStyle = i % 2 ? '#fff4' : '#25120655'
      c.fillRect(Math.random() * 512 - 256, Math.random() * 512 - 256, 1, 1)
    }
  })
  const lid = mat('#ffe6c3', { map: leather, bumpMap: leather, bumpScale: 0.03 })
  const shade = texture(glass)
  const bindings = ['#263756', '#71231a', '#1f4942', '#493047'].map((s) => mat(s))
  const felt = ['#143837', '#472327', '#142f48'].map((s) => mat(s))
  const radial = texture((c) => {
    c.scale(2, 1)
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    g.addColorStop(0, 'white')
    g.addColorStop(0.35, '#ffffffa0')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
  })
  const shadow = keep(
    new T.MeshBasicMaterial({ color: '#0d0300', map: radial, depthWrite: false, transparent: true }),
  )
  function add(p, o, x = 0, y = 0, z = 0) {
    p.add(o)
    o.position.set(x, y, z)
    return o
  }
  function mesh(p, geo, m, x, y, z, w, h, d) {
    const obj = add(p, new T.Mesh(geo, m), x, y, z)
    obj.scale.set(w, h, d)
    if (!m.transparent) {
      obj.castShadow = geo !== plane
      obj.receiveShadow = true
    }
    return obj
  }
  const box = (p, m, ...dims) => mesh(p, cube, m, ...dims)
  function round(p, m, x, y, z, r, h, q = 1) {
    if (!shapes.has(q)) shapes.set(q, keep(new T.CylinderGeometry(q, 1, 1, 48)))
    return mesh(p, shapes.get(q), m, x, y, z, r, h, r)
  }
  function floor(p, m, x, y, z, w, d) {
    const obj = mesh(p, plane, m, x, y, z, w, d, 1)
    obj.rotation.x = -pi / 2
    return obj
  }
  function station(slot) {
    const group = add(scene, new T.Group())
    box(group, timber, 0, -0.65, 0, 6, 1.3, 3.36)
    box(group, bronze, 0, -0.19, 1.69, 6, 0.19, 0.06)
    box(group, brass, 0, -0.12, 1.73, 6, 0.024, 0.03)
    box(group, brass, 0, -0.33, 1.69, 6, 0.018, 0.03)
    box(group, timber, 0, 0.07, -1.65, 6, 0.14, 0.14)
    box(group, bronze, 0, 0.14, -1.65, 6, 0.025, 0.13)
    floor(group, shadow, 0, 0.004, 0.1, 6, 3.8)
    const pad = box(group, felt[slot], 0, 0.023, 0.34, 3.66, 0.035, 2.34)
    for (const s of [-1, 1]) {
      box(group, brass, s * 1.74, 0.043, 0.34, 0.013, 0.008, 2.15)
      box(group, brass, 0, 0.043, 0.34 + s * 1.07, 3.49, 0.008, 0.013)
      for (const t of [-1, 1]) round(group, brass, s * 1.66, 0.047, 0.34 + t, 0.035, 0.012)
    }
    // A turned brass spindle, two glass courses and a beaded pull chain.
    const lamp = add(group, new T.Group(), 1.52, 0, -1.03)
    floor(lamp, shadow, 0, 0.01, 0, 2.3, 1.85)
    for (const [y, r, h, q, m] of [
      [0.05, 0.47, 0.095, 0.96, bronze],
      [0.12, 0.46, 0.05, 0.93],
      [0.18, 0.4, 0.12, 0.55, bronze],
      [0.27, 0.24, 0.08, 0.73],
      [0.4, 0.11, 0.26, 0.7],
      [0.94, 0.058, 1.05],
      [1.37, 0.12, 0.12, 1.17],
      [1.52, 0.054, 0.25],
    ]) {
      round(lamp, m || brass, 0, y, 0, r, h, q)
    }
    for (const y of [0.5, 0.56, 1.26, 1.31]) round(lamp, bronze, 0, y, 0, 0.098, 0.042)
    mesh(lamp, sphere, brass, 0, 0.74, 0, 0.126, 0.19, 0.126)
    const panes = mat('#77aba3', {
      map: shade,
      emissiveMap: shade,
      emissive: '#ffffff',
      emissiveIntensity: 0.04,
      roughness: 0.23,
    })
    round(lamp, panes, 0, 1.79, 0, 0.79, 0.64, 0.32)
    round(lamp, brass, 0, 1.46, 0, 0.81, 0.05)
    round(lamp, brass, 0, 2.12, 0, 0.28, 0.06, 0.74)
    round(lamp, bronze, 0, 2.18, 0, 0.18, 0.1, 0.38)
    mesh(lamp, sphere, brass, 0, 2.28, 0, 0.071, 0.11, 0.071)
    const bulb = mat('#d8b889', { emissive: '#ffb433', emissiveIntensity: 0 })
    mesh(lamp, sphere, bulb, 0, 1.44, 0, 0.31, 0.105, 0.31)
    round(lamp, brass, 0.49, 1.14, 0, 0.014, 0.67)
    mesh(lamp, sphere, brass, 0.49, 0.84, 0, 0.05, 0.088, 0.05)
    const light = keep(
      new T.MeshBasicMaterial({
        color: '#ffb445',
        map: radial,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    floor(group, light, 1, 0.056, -0.02, 4.5, 3.35)
    const flare = keep(
      new T.SpriteMaterial({
        color: '#ffbd51',
        map: radial,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    add(lamp, new T.Sprite(flare), 0, 1.44, 0.65).scale.set(2.8, 1.9, 1)
    // Stamped bindings, ribbon markers and coffee.
    floor(group, shadow, -2, 0.018, -0.72, 2.6, 2.5)
    const stack = add(group, new T.Group(), -1.96, 0.04, -0.8)
    const books = []
    for (let k = 0; k < 3; k++) {
      const book = add(stack, new T.Group(), 0, k * 0.23, 0)
      books.push(book)
      book.rotation.y = 0.16 - 0.24 * k
      const cover = bindings[(slot + k) % 4]
      box(book, cream, 0, 0.11, 0, 1.48, 0.165, 1)
      for (const y of [0.018, 0.204]) box(book, cover, 0, y, 0, 1.56, 0.042, 1.08)
      box(book, cover, 0, 0.11, 0.512, 1.56, 0.22, 0.053)
      for (const x of [-0.66, -0.57, 0.57, 0.66]) box(book, brass, x, 0.11, 0.542, 0.026, 0.2, 0.01)
      box(book, brass, 0, 0.115, 0.542, 0.54, 0.047, 0.01)
      box(book, brass, 0, 0.227, 0, 1.14, 0.008, 0.61)
      box(book, cover, 0, 0.235, 0, 1.09, 0.008, 0.56)
    }
    const cup = add(group, new T.Group(), -2.29, 0, 0.8)
    floor(cup, shadow, 0, 0.009, 0, 1.59, 1.45)
    round(cup, china, 0, 0.053, 0, 0.46, 0.06, 1.1)
    round(cup, china, 0, 0.32, 0, 0.232, 0.5, 1.29)
    round(cup, brass, 0, 0.568, 0, 0.304, 0.025)
    round(cup, ink, 0, 0.583, 0, 0.27, 0.007)
    mesh(cup, keep(new T.TorusGeometry(0.146, 0.04, 12, 28)), china, -0.31, 0.34, 0, 1, 1, 1)
    const herb = add(group, new T.Group(), -2.35, 0, 0.74)
    floor(herb, shadow, 0, 0.01, 0, 1.7, 1.5)
    round(herb, bindings[2], 0, 0.28, 0, 0.27, 0.54, 1.32)
    round(herb, brass, 0, 0.5, 0, 0.376, 0.06)
    round(herb, ink, 0, 0.556, 0, 0.335, 0.01)
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4
      const leaf = mesh(
        herb,
        sphere,
        mat(i % 2 ? '#63883d' : '#307052'),
        0.28 * Math.cos(a),
        0.83 + 0.13 * Math.cos(i * 4),
        0.28 * Math.sin(a),
        0.11,
        0.42,
        0.046,
      )
      leaf.rotation.order = 'YXZ'
      leaf.rotation.y = pi / 2 - a
      leaf.rotation.x = 0.64 + 0.38 * Math.sin(i * 4)
    }
    const leaves = []
    const journal = add(group, new T.Group(), -0.12, 0.05, 0.38)
    const contact = floor(journal, shadow, 0, 0.008, 0, 3.86, 2.7)
    // Right-hand spine. The decorated underside faces up when shut.
    const hinge = add(journal, new T.Group(), 0, 0.254, 0)
    for (const s of [-1, 1]) {
      const page = add(s === 1 ? hinge : journal, new T.Group(), s * 0.64, s === 1 ? -0.114 : 0.14, 0)
      if (s === 1) {
        const binding = floor(page, lid, 0, -0.106, 0, 1.28, 1.81)
        binding.rotation.x = pi / 2
        box(page, brass, -0.48, -0.111, 0, 0.035, 0.007, 1.81)
      }
      page.rotation.z = s * 0.068
      box(page, bindings[1], 0, -0.079, 0, 1.28, 0.046, 1.81)
      box(page, cream, 0, 0, 0, 1.23, 0.125, 1.73)
      const sheet = keep(new T.PlaneGeometry(1, 1, 30, 1))
      const points = sheet.attributes.position
      for (let j = 0; j < points.count; j++) {
        points.setZ(j, 0.095 * Math.cos(points.getX(j) * pi))
      }
      sheet.computeVertexNormals()
      const leaf = mesh(page, sheet, paper, 0, 0.07, 0, 1.24, 1.74, 1)
      leaf.rotation.x = -pi / 2
      leaves.push(leaf)
      if (s === -1) leaf.rotation.z = pi
    }
    const silk = box(journal, bindings[1], 0, 0.18, 0.21, 0.072, 0.01, 1.7)
    const pen = add(group, new T.Group(), 1.46, 0.103, 0.61)
    pen.rotation.y = -0.23
    for (const [z, l, r, m, q] of [
      [0, 1.18, 0.052, ink, 1],
      [0.5, 0.055, 0.055, brass, 1],
      [0.68, 0.2, 0.055, brass, 0],
      [-0.55, 0.043, 0.055, brass, 1],
    ]) {
      round(pen, m, 0, 0, z, r, l, q).rotation.x = pi / 2
    }
    let seat,
      open = 0,
      target = 0,
      energy = 0,
      lit = 0,
      lastTime = 0
    return {
      group,
      set({ mode, n }) {
        target = mode ? 1 : 0
        lit = mode === 'reading' ? 1 : 0
        if (n !== seat || !allow) {
          open = target
          energy = lit
        }
        seat = n
        lastTime = performance.now()
        pad.material = felt[(n - 1) % 3]
        journal.rotation.y = 0.12 * Math.sin(n * 8)
        books[2].visible = n % 3 !== 1
        stack.rotation.y = 0.17 * Math.sin(n)
        herb.visible = n % 3 === 1
        cup.visible = !herb.visible
      },
      step(time) {
        const delta = Math.max(0, time - lastTime)
        lastTime = time
        function approach(x, to, ms) {
          return x + Math.sign(to - x) * Math.min(delta / ms, Math.abs(to - x))
        }
        open = approach(open, target, 760)
        energy = approach(energy, lit, 460)
        const closed = 1 - open * open * (3 - 2 * open)
        hinge.rotation.z = pi * closed
        journal.position.x = -0.12 + 0.74 * closed
        journal.scale.set(1 + 0.2 * closed, 1, 1 + 0.05 * closed)
        contact.position.x = -0.64 * closed
        contact.scale.x = 3.86 - 1.36 * closed
        silk.visible = closed < 0.55
        for (const leaf of leaves) leaf.material = energy > 0.5 ? litPaper : paper
        panes.emissiveIntensity = 0.04 + 0.18 * open + 0.91 * energy
        light.opacity = energy * 0.5
        flare.opacity = energy * 0.57
        bulb.emissiveIntensity = energy * 3
        return open !== target || energy !== lit
      },
    }
  }
  const desks = Array.from({ length: 3 }, (_, i) => station(i))
  let wasMoving = false,
    host,
    prev = '',
    frame,
    tilt = 0,
    goal = 0,
    allow = false
  function paint() {
    cancelAnimationFrame(frame)
    const time = performance.now()
    let moving = false
    for (const desk of desks) {
      if (desk.group.visible && desk.step(time)) moving = true
    }
    if (moving || wasMoving) renderer.shadowMap.needsUpdate = true
    wasMoving = moving
    tilt += 0.18 * (goal - tilt)
    camera.position.set(tilt, 9, 19)
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
    if (moving || Math.abs(tilt - goal) > 0.02) frame = requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio)
    renderer.setSize(Math.round(host.clientWidth * ratio), Math.round(host.clientHeight * ratio), false)
    paint()
  })
  function steer(target) {
    if (!allow) return
    goal = target
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(paint)
  }
  return {
    mount(stage) {
      if (host === stage.querySelector('.lamps')) return
      resize.disconnect()
      host = stage.querySelector('.lamps')
      host.replaceChildren(canvas)
      resize.observe(host)
      stage.onpointermove = (e) => {
        if (e.pointerType !== 'mouse') return
        steer(((e.clientX - stage.getBoundingClientRect().left) / host.clientWidth - 0.5) * 3)
      }
      stage.onpointerleave = () => steer(0)
    },
    show(items, animate, theme = 1) {
      allow = animate
      if (!allow) goal = tilt = 0
      const key = JSON.stringify([items, animate, theme])
      if (key === prev) return
      if (prev && animate && JSON.parse(prev)[0][0].n !== items[0].n)
        canvas.animate(
          [
            { opacity: 0.68, transform: 'translateY(5px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 330 },
        )
      prev = key
      scene.environmentIntensity = theme === 0 ? 0.37 : 0.22
      rim.intensity = theme === 0 ? 1.8 : 1.04
      rim.color.set(theme === 0 ? 0xffe6ad : 0xa4c9ff)
      camera.right = 3 * items.length
      camera.left = -camera.right
      camera.updateProjectionMatrix()
      desks.forEach((desk, i) => {
        desk.group.visible = !!items[i]
        if (!items[i]) return
        desk.group.position.x = 3 * (items.length - 1) - 6 * i
        desk.set(items[i])
      })
      renderer.shadowMap.needsUpdate = true
      paint()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      for (const item of resources) item.dispose()
      key.shadow.dispose()
      renderer.dispose()
    },
  }
}
