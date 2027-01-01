// 6 world units per seat. A station owns its lamp, book hinge and accessories;
// geometry and textures are shared across the three visible seats.
import * as T from './vendor/three.js'
import { deskSources, sample, calfskin, journalPage, stackEdges } from './marquetry.js'
import { batchParts } from './instances.js'
const pi = Math.PI
const tau = pi * 2
const v3 = (a) => new T.Vector3(...a)
export async function desks(onLost) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!context) return null
  const [swatch, flowers] = await deskSources()
  await document.fonts.ready
  if (context.isContextLost()) return null
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.toneMapping = T.NeutralToneMapping
  const scene = new T.Scene()
  const lens = new T.PerspectiveCamera(23, 1, 0.1, 50)
  const camera = new T.OrthographicCamera(-9, 9, 2.97, -1.03, 0.1, 80)
  const resources = new Set()
  const keep = (x) => {
    resources.add(x)
    return x
  }
  const env = new T.RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = keep(pmrem.fromScene(env, 0.035)).texture
  env.dispose()
  pmrem.dispose()
  const ambient = new T.HemisphereLight(0xfff0da, 0x674435, 0.56)
  const sun = new T.DirectionalLight(0xffdb9b, 2)
  sun.position.set(4, 7, -4)
  const fill = new T.DirectionalLight(0xfff0d0, 1)
  fill.position.set(-5, 4, 5)
  scene.add(ambient, sun, fill)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -10, right: 10, bottom: -7, top: 7, near: 0.1, far: 27 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 1536)
  sun.shadow.bias = -0.00026
  sun.shadow.normalBias = 0.012
  const cache = new Map()
  function shared(id, fn) {
    if (!cache.has(id)) cache.set(id, keep(fn()))
    return cache.get(id)
  }
  function paintMap(w, h, draw) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    draw(el.getContext('2d'))
    const tex = keep(new T.CanvasTexture(el))
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return tex
  }
  const mat = (color, opts = {}) => keep(new T.MeshStandardMaterial({ color, ...opts }))
  const basic = (opts) => keep(new T.MeshBasicMaterial(opts))
  const patina = paintMap(512, 512, (c) => sample(c, swatch, 2, 512, 512, 'grayscale(1) brightness(155%)'))
  const gilded = (color, roughness) =>
    mat(color, {
      metalness: 0.87,
      roughness,
      roughnessMap: patina,
      map: patina,
      bumpMap: patina,
      bumpScale: 0.0017,
    })
  const gold = gilded(0xffc466, 0.31),
    copper = gilded(0xc37b3b, 0.44),
    bronze = gilded(0x92582e, 0.51)
  const dark = mat(0x1a100d, { roughness: 0.45 })
  const ink = mat(0x071a20, { roughness: 0.16, metalness: 0.36 })
  const glaze = mat(0xede6cf, { roughness: 0.18 })
  const midnight = mat(0x0f4050, { roughness: 0.22 })
  const grain = paintMap(1024, 512, (c) => sample(c, swatch, 0, 1024, 512, 'saturate(.76) brightness(.92)'))
  const timber = mat(0xc99b84, { map: grain, roughness: 0.48, bumpMap: grain, bumpScale: 0.0033 })
  const edge = mat(0x92583d, { map: grain, roughness: 0.44 })
  const edges = paintMap(512, 128, stackEdges)
  const paper = mat(0xefe5cc, { map: edges, roughness: 0.88, bumpMap: edges, bumpScale: 0.0016 })
  const silk = mat(0x92261b, { roughness: 0.64, side: T.DoubleSide })
  const hides = [0x104444, 0x622222, 0x1b3354, 0x61391c]
  const boards = hides.map((color) => mat(color, { roughness: 0.41 }))
  const pads = [],
    covers = [],
    titles = []
  for (const [i, color] of ['#32766a', '#984046', '#435984'].entries()) {
    const cover = paintMap(640, 896, (c) => calfskin(c, swatch, color, true))
    covers.push(mat(0xfff3dc, { map: cover, bumpMap: cover, bumpScale: 0.004, roughness: 0.48 }))
    const pad = paintMap(896, 576, (c) => calfskin(c, swatch, ['#305c55', '#673128', '#2e495b'][i], false))
    pads.push(mat(0xeddcc8, { map: pad, roughness: 0.72, bumpMap: pad, bumpScale: 0.003 }))
    titles.push(
      [-1, 1].map((side) => {
        const page = paintMap(512, 704, (c) => journalPage(c, swatch, side, i))
        return mat(0xfff7ed, { map: page, roughness: 0.91 })
      }),
    )
  }
  const enamel = paintMap(1024, 384, (c) => c.drawImage(flowers, 0, 0, 1024, 384))
  enamel.wrapS = T.RepeatWrapping
  enamel.repeat.x = 2
  const radial = paintMap(192, 192, (c) => {
    const g = c.createRadialGradient(96, 96, 0, 96, 96, 96)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.35, '#ffffffaa')
    g.addColorStop(0.72, '#ffffff22')
    g.addColorStop(1, '#fff0')
    c.fillStyle = g
    c.fillRect(0, 0, 192, 192)
  })
  const under = paintMap(256, 192, (c) => {
    c.filter = 'blur(8px)'
    c.fillStyle = '#fff'
    c.fillRect(18, 14, 220, 164)
  })
  const pressure = basic({ color: 0x0c0300, map: under, transparent: true, opacity: 0.81, depthWrite: false })
  const shadow = basic({ color: 0x0c0200, map: radial, transparent: true, opacity: 0.89, depthWrite: false })
  function add(p, o, x = 0, y = 0, z = 0) {
    p.add(o)
    o.position.set(x, y, z)
    return o
  }
  const group = (p, ...v) => add(p, new T.Group(), ...v)
  function mesh(p, g, m, x, y, z, w = 1, h = 1, d = 1) {
    const o = add(p, new T.Mesh(g, m), x, y, z)
    o.scale.set(w, h, d)
    if (!m.transparent && m.isMeshStandardMaterial) {
      o.castShadow = true
      o.receiveShadow = true
    }
    return o
  }
  const bead = keep(new T.SphereGeometry(1, 9, 6))
  const plane = keep(new T.PlaneGeometry()),
    cube = keep(new T.BoxGeometry()),
    ball = keep(new T.SphereGeometry(1, 20, 12))
  function box(p, m, x, y, z, w, h, d, r = 0) {
    if (!r) return mesh(p, cube, m, x, y, z, w, h, d)
    const shape = shared('fillet' + [w, h, d, r], () => new T.RoundedBoxGeometry(w, h, d, 2, r))
    return mesh(p, shape, m, x, y, z)
  }
  const oval = (p, m, ...v) => mesh(p, ball, m, ...v)
  function floor(p, m, x, y, z, w, d) {
    const o = mesh(p, plane, m, x, y, z, w, d)
    o.rotation.x = -pi / 2
    o.castShadow = false
    return o
  }
  // Profiles run from bottom to top, then back down the inside of hollow objects.
  function turn(p, m, profile, x = 0, y = 0, z = 0, n = 48) {
    const geo = shared(
      'lathe' + [n, ...profile],
      () =>
        new T.LatheGeometry(
          profile.map((q) => new T.Vector2(...q)),
          n,
        ),
    )
    return mesh(p, geo, m, x, y, z)
  }
  function disc(p, m, x, y, z, r, h, q = 1) {
    return mesh(
      p,
      shared('drum' + q, () => new T.CylinderGeometry(q, 1, 1, 32)),
      m,
      x,
      y,
      z,
      r,
      h,
      r,
    )
  }
  function ring(p, m, x, y, z, r, t = 0.01) {
    const o = mesh(
      p,
      shared('rim' + [r, t], () => new T.TorusGeometry(r, t, 8, 48)),
      m,
      x,
      y,
      z,
    )
    o.rotation.x = pi / 2
    return o
  }
  function tube(p, m, points, r) {
    const g = shared(
      'path' + [r, ...points],
      () => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v3)), 24, r, 8, false),
    )
    return mesh(p, g, m, 0, 0, 0)
  }
  function beads(p, material, points) {
    const batch = keep(new T.InstancedMesh(bead, material, points.length))
    const o = new T.Object3D()
    points.forEach(([x, y, z, r, h = r], i) => {
      o.position.set(x, y, z)
      o.scale.set(r, h, r)
      o.updateMatrix()
      batch.setMatrixAt(i, o.matrix)
    })
    batch.receiveShadow = true
    p.add(batch)
  }
  function lamp(parent) {
    const base = group(parent, 1.76, 0, -1.29)
    floor(base, shadow, -0.06, 0.011, 0.156, 1.76, 1.86)
    turn(base, bronze, [
      [0, 0.01],
      [0.456, 0.01],
      [0.473, 0.048],
      [0.459, 0.095],
      [0.43, 0.103],
      [0.423, 0.134],
      [0.36, 0.15],
      [0.31, 0.193],
      [0.228, 0.216],
      [0.197, 0.247],
      [0.174, 0.29],
      [0.16, 0.29],
      [0.146, 0.318],
      [0.1, 0.36],
      [0.092, 0.45],
      [0.12, 0.506],
      [0.137, 0.584],
      [0.129, 0.645],
      [0.094, 0.71],
      [0.077, 0.82],
      [0.07, 1.18],
      [0.107, 1.28],
      [0.14, 1.32],
      [0.16, 1.445],
      [0.046, 1.49],
    ])
    for (const [y, r, t] of [
      [0.09, 0.448, 0.024],
      [0.159, 0.353, 0.012],
      [0.256, 0.201, 0.018],
      [0.34, 0.126, 0.016],
      [0.468, 0.102, 0.018],
      [0.67, 0.116, 0.016],
      [0.786, 0.084, 0.014],
      [1.22, 0.087, 0.016],
      [1.28, 0.122, 0.015],
    ])
      ring(base, gold, 0, y, 0, r, t)
    for (const y of [0.57, 1.37]) ring(base, copper, 0, y, 0, 0.144, 0.026)
    disc(base, copper, 0, 0.995, 0, 0.072, 0.41)
    const trim = Array.from({ length: 40 }, (_, i) => [
      0.384 * Math.cos((i * tau) / 40),
      0.148,
      0.384 * Math.sin((i * tau) / 40),
      0.021,
    ])
    const chain = Array.from({ length: 21 }, (_, i) => [0.452, 0.83 + i * 0.035, 0.2, 0.014])
    beads(base, gold, [...trim, ...chain])
    disc(base, bronze, 0.452, 1.18, 0.2, 0.006, 0.725)
    oval(base, gold, 0.452, 0.79, 0.2, 0.04, 0.073, 0.04)
    oval(base, midnight, 0.452, 0.72, 0.2, 0.031, 0.047, 0.031)
    const panes = mat(0x789996, {
      map: enamel,
      bumpMap: enamel,
      bumpScale: 0.006,
      roughness: 0.21,
      emissiveMap: enamel,
      emissive: 0xffecd0,
      emissiveIntensity: 0.1,
    })
    // Open bell mouth with scalloped border and leaded glass panels.
    const profile = [
      [0.806, 1.416],
      [0.807, 1.496],
      [0.802, 1.553],
      [0.786, 1.625],
      [0.742, 1.731],
      [0.686, 1.807],
      [0.623, 1.88],
      [0.548, 1.944],
      [0.47, 1.997],
      [0.367, 2.049],
      [0.25, 2.081],
    ]
    const glass = turn(base, panes, profile, 0, 0, 0, 100)
    glass.rotation.y = pi / 4
    // The ribs follow the glass profile, tied into the crown and rim.
    const rib = shared(
      'lead',
      () =>
        new T.TubeGeometry(
          new T.CatmullRomCurve3(profile.map(([r, y]) => new T.Vector3(r + 0.002, y, 0))),
          14,
          0.0065,
          6,
          false,
        ),
    )
    for (let i = 0; i < 12; i++) mesh(base, rib, bronze, 0, 0, 0).rotation.y = (i * tau) / 12
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16
      oval(base, gold, 0.108 * Math.sin(a), 0.581, 0.108 * Math.cos(a), 0.027, 0.09, 0.027)
    }
    ring(base, bronze, 0, 1.42, 0, 0.806, 0.026)
    ring(base, gold, 0, 1.454, 0, 0.811, 0.008)
    ring(base, copper, 0, 2.076, 0, 0.257, 0.018)
    turn(base, bronze, [
      [0.293, 2.058],
      [0.291, 2.099],
      [0.254, 2.127],
      [0.217, 2.136],
      [0.193, 2.174],
      [0.103, 2.192],
      [0.081, 2.22],
      [0.044, 2.249],
      [0, 2.25],
    ])
    ring(base, gold, 0, 2.127, 0, 0.238, 0.013)
    oval(base, gold, 0, 2.261, 0, 0.057, 0.079, 0.057)
    oval(base, midnight, 0, 2.331, 0, 0.039, 0.045, 0.039)
    beads(
      base,
      dark,
      Array.from({ length: 20 }, (_, i) => [
        0.273 * Math.cos((i * tau) / 20),
        2.107,
        0.273 * Math.sin((i * tau) / 20),
        0.021,
      ]),
    )
    const bulb = mat(0xffdeb0, { emissive: 0xffc566 })
    oval(base, bulb, -0.183, 1.434, 0.032, 0.108, 0.123, 0.1)
    const pool = add(base, new T.PointLight(0xffb85c, 0, 4.6, 2), -0.36, 1.295, 0.39)
    const halo = keep(
      new T.SpriteMaterial({
        color: 0xffb842,
        map: radial,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    )
    add(base, new T.Sprite(halo), -0.18, 1.345, 0.56).scale.set(2.45, 1.54, 1)
    const wash = basic({
      color: 0xffa84d,
      map: radial,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    floor(base, wash, 0.03, 0.003, 0.54, 2.26, 2.04)
    for (const batch of batchParts(base)) keep(batch)
    return (level, night) => {
      wash.opacity = (night ? 0.32 : 0.15) * level
      panes.emissiveIntensity = 0.055 + (night ? 0.065 : 0) + 1.21 * level
      pool.intensity = level * (night ? 6.4 : 4.3)
      bulb.emissiveIntensity = 0.06 + level * 4
      halo.opacity = 0.37 * level
    }
  }
  const optics = mat(0x9ce3fd, {
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    roughness: 0.09,
    metalness: 0.4,
  })
  function spectacles(parent) {
    const frame = group(parent, 0, 0.113, 0.04)
    frame.rotation.y = -0.26
    for (const sign of [-1, 1]) {
      const x = sign * 0.25
      const bezel = ring(frame, copper, x, 0, 0, 0.219, 0.014)
      bezel.scale.y = 0.89
      const lens = oval(frame, optics, x, 0, 0, 0.219, 0.013, 0.197)
      lens.castShadow = false
      tube(
        frame,
        gold,
        [
          [sign * 0.438, 0.006, 0.021],
          [sign * 0.47, -0.026, 0.02],
          [sign * 0.414, -0.067, 0.001],
          [-0.21 * sign, -0.077, -0.02],
          [-0.402 * sign, -0.07, -0.117],
        ],
        0.011,
      )
      tube(
        frame,
        dark,
        [
          [-0.219 * sign, -0.076, -0.026],
          [-0.285 * sign, -0.078, -0.047],
          [-0.421 * sign, -0.07, -0.121],
        ],
        0.016,
      )
      oval(frame, gold, sign * 0.458, 0.003, 0.012, 0.031, 0.019, 0.027)
    }
    tube(
      frame,
      gold,
      [
        [-0.05, 0, -0.069],
        [0, 0.024, -0.102],
        [0.05, 0, -0.069],
      ],
      0.014,
    )
    for (const batch of batchParts(frame)) keep(batch)
    return frame
  }
  const namePlates = ['هندسه', 'اخترشناسی', 'ریاضیات', 'جبر'].map((label) => {
    const map = paintMap(320, 64, (c) => {
      c.fillStyle = '#281910'
      c.fillRect(0, 0, 320, 64)
      c.fillStyle = '#ffe4a6'
      c.textAlign = 'center'
      c.font = 'bold 48px Vazir'
      c.fillText(label, 160, 47)
    })
    return mat(0xfff7c2, { map })
  })
  function shelf(parent) {
    const stack = group(parent, -2.02, 0.009, -1.106)
    floor(stack, pressure, -0.04, 0.004, 0.07, 2.05, 1.54)
    const books = []
    let foot = 0
    for (const [i, [width, depth, thick]] of [
      [1.57, 1.095, 0.222],
      [1.39, 1.04, 0.178],
      [1.49, 0.99, 0.216],
    ].entries()) {
      const book = group(stack, i === 1 ? 0.05 : 0, foot + thick / 2, 0)
      foot += thick + 0.005
      book.rotation.y = [0.08, -0.14, 0.17][i]
      const binding = boards[0],
        z = depth / 2
      box(book, paper, 0, 0, -0.015, width - 0.092, thick - 0.054, depth - 0.075, 0.015)
      for (const s of [-1, 1]) box(book, binding, 0, (s * (thick - 0.028)) / 2, 0, width, 0.028, depth, 0.012)
      const back = disc(book, binding, 0, 0, z - 0.065, thick * 0.5, width)
      back.rotation.z = pi / 2
      back.scale.z = 0.091
      for (const x of [-0.427, -0.36, 0.36, 0.427]) {
        const cord = disc(book, gold, x * width, 0, z - 0.065, thick * 0.52, 0.018)
        cord.rotation.z = pi / 2
        cord.scale.z = 0.098
      }
      box(book, copper, 0, 0, z + 0.026, width * 0.48, thick * 0.62, 0.012, 0.005)
      const title = mesh(book, plane, namePlates[0], 0, 0, z + 0.034, width * 0.461, thick * 0.54)
      const top = floor(book, covers[0], 0, thick / 2 + 0.003, 0, depth - 0.016, width - 0.016)
      top.rotation.z = pi / 2
      for (const batch of batchParts(book)) keep(batch)
      const leather = book.children.filter((part) => part.material === binding)
      books.push({ book, leather, title, top })
    }
    const glasses = spectacles(stack)
    return (n, id) => {
      // Keep the same stack when moving from a wide view to a single seat.
      books.forEach(({ leather, title, top }, i) => {
        for (const part of leather) part.material = boards[(i + id) % 4]
        title.material = namePlates[(i + id) % 4]
        top.material = covers[(i + id) % 3]
      })
      glasses.visible = n % 2 === 0
      glasses.position.y = n % 3 !== 1 ? foot + 0.105 : foot - 0.116
      books[2].book.visible = n % 3 !== 1
      stack.rotation.y = 0.088 * Math.sin(n)
    }
  }
  function teacup(parent) {
    const cup = group(parent, -2.363, 0, 0.76)
    floor(cup, shadow, -0.04, 0.007, 0.064, 1.83, 1.82)
    turn(cup, glaze, [
      [0, 0.014],
      [0.225, 0.014],
      [0.25, 0.024],
      [0.32, 0.035],
      [0.445, 0.063],
      [0.491, 0.086],
      [0.502, 0.103],
      [0.49, 0.112],
      [0.361, 0.091],
      [0.23, 0.06],
      [0, 0.056],
    ])
    ring(cup, gold, 0, 0.11, 0, 0.485, 0.009)
    ring(cup, midnight, 0, 0.093, 0, 0.407, 0.01)
    turn(cup, glaze, [
      [0, 0.056],
      [0.189, 0.056],
      [0.202, 0.08],
      [0.19, 0.108],
      [0.235, 0.144],
      [0.29, 0.224],
      [0.31, 0.31],
      [0.321, 0.48],
      [0.328, 0.506],
      [0.328, 0.523],
      [0.31, 0.523],
      [0.302, 0.5],
      [0.288, 0.289],
      [0.239, 0.183],
      [0, 0.132],
    ])
    ring(cup, gold, 0, 0.52, 0, 0.323, 0.01)
    ring(cup, midnight, 0, 0.473, 0, 0.322, 0.018)
    ring(cup, gold, 0, 0.44, 0, 0.318, 0.008)
    ring(cup, copper, 0, 0.093, 0, 0.199, 0.006)
    tube(
      cup,
      glaze,
      [
        [-0.31, 0.43, 0],
        [-0.43, 0.48, 0],
        [-0.504, 0.422, 0],
        [-0.48, 0.311, 0],
        [-0.343, 0.215, 0],
        [-0.269, 0.212, 0],
      ],
      0.031,
    )
    tube(
      cup,
      gold,
      [
        [-0.316, 0.465, 0],
        [-0.43, 0.511, 0],
        [-0.534, 0.422, 0],
        [-0.511, 0.3, 0],
        [-0.363, 0.19, 0],
      ],
      0.006,
    )
    const coffee = shared('coffee', () => {
      const crema = paintMap(256, 256, (c) => {
        const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
        for (const [v, k] of [
          [0, '#31120a'],
          [0.76, '#612d11'],
          [0.96, '#b67936'],
          [1, '#fbe8c3'],
        ])
          g.addColorStop(v, k)
        c.fillStyle = g
        c.fillRect(0, 0, 256, 256)
        c.translate(128, 128)
        for (let j = 0; j < 600; j++) {
          c.rotate(2.398)
          c.fillStyle = '#f2b36775'
          c.beginPath()
          c.arc(93 + 25 * Math.cos(j * 14), 0, 1.5 + 1.25 * Math.sin(j * 37), 0, tau)
          c.fill()
        }
        c.fillStyle = '#fff7cbad'
        for (let x = 0; x < 4; x++) c.fillRect(-68 + x * 21, -84, 18, 14)
      })
      return new T.MeshStandardMaterial({ map: crema, roughness: 0.14, metalness: 0.19 })
    })
    disc(cup, coffee, 0, 0.454, 0, 0.302, 0.012)
    ring(cup, copper, 0, 0.459, 0, 0.291, 0.008)
    beads(
      cup,
      copper,
      Array.from({ length: 24 }, (_, i) => [
        0.28 * Math.cos(i * 0.08),
        0.46,
        0.28 * Math.sin(i * 0.08),
        0.003 + 0.005 * (1 + Math.sin(i * 5)),
      ]),
    )
    return cup
  }
  const leafMap = paintMap(128, 256, (c) => {
    c.fillStyle = '#488435'
    c.fillRect(0, 0, 128, 256)
    for (let i = 0; i < 95; i++) {
      c.strokeStyle = i % 8 ? '#cdd27233' : '#ffe981aa'
      c.beginPath()
      c.moveTo(0, 256 - i * 2.75 - 32)
      c.lineTo(64, 256 - i * 2.75)
      c.lineTo(128, 256 - i * 2.75 - 32)
      c.stroke()
    }
    c.fillStyle = '#d5e783'
    c.fillRect(62, 0, 3, 256)
  })
  const greens = [0xacc368, 0xa0cfa1, 0xffed97, 0xcbdca9].map((color) =>
    mat(color, { map: leafMap, side: T.DoubleSide, roughness: 0.5 }),
  )
  function plant(parent) {
    const pot = group(parent, -2.4, 0, 0.76)
    floor(pot, shadow, 0, 0.009, 0, 1.39, 1.26)
    turn(pot, midnight, [
      [0, 0.013],
      [0.202, 0.013],
      [0.23, 0.042],
      [0.214, 0.098],
      [0.264, 0.156],
      [0.313, 0.28],
      [0.305, 0.41],
      [0.329, 0.46],
      [0.333, 0.517],
      [0.292, 0.517],
      [0.283, 0.476],
      [0, 0.47],
    ])
    ring(pot, gold, 0, 0.49, 0, 0.328, 0.014)
    ring(pot, copper, 0, 0.453, 0, 0.329, 0.009)
    ring(pot, gold, 0, 0.106, 0, 0.221, 0.01)
    disc(pot, dark, 0, 0.489, 0, 0.3, 0.014)
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4
      const stem = group(pot, 0.095 * Math.sin(a), 0.465, 0.095 * Math.cos(a))
      stem.rotation.y = a
      const shape = shared('leaf' + i, () => {
        const leaf = new T.PlaneGeometry(1, 1, 6, 11)
        const { position: p, uv } = leaf.attributes
        const lean = 0.9 * (i / 20) ** 0.65 + 0.21 * Math.sin(i)
        for (let j = 0; j < p.count; j++) {
          const s = 2 * uv.getX(j) - 1,
            u = uv.getY(j)
          const width = Math.pow(Math.max(0, Math.sin(u * pi)), 0.78) * (0.117 + 0.055 * Math.sin(i * 2.4))
          p.setXYZ(
            j,
            s * width,
            0.86 * u - 0.53 * lean * u * u - Math.abs(s) * width * 0.42,
            lean * 0.59 * u * u,
          )
        }
        leaf.computeVertexNormals()
        return leaf
      })
      mesh(stem, shape, greens[i % 4], 0, 0, 0, 1, 0.84 + 0.24 * Math.cos(i * 4), 0.93)
    }
    return pot
  }
  function inkwell(parent) {
    const g = group(parent, -2.4, 0, 0.87)
    floor(g, shadow, 0, 0.009, 0, 1.5, 1.19)
    box(g, edge, 0, 0.05, 0, 0.82, 0.09, 0.716, 0.031)
    box(g, gold, 0, 0.098, 0, 0.73, 0.018, 0.628, 0.009)
    const bottle = turn(
      g,
      ink,
      [
        [0, 0.1],
        [0.291, 0.1],
        [0.343, 0.165],
        [0.344, 0.374],
        [0.313, 0.43],
        [0.199, 0.467],
        [0.19, 0.514],
        [0, 0.51],
      ],
      0,
      0,
      0,
      8,
    )
    bottle.rotation.y = pi / 8
    turn(g, copper, [
      [0, 0.48],
      [0.225, 0.48],
      [0.235, 0.524],
      [0.217, 0.558],
      [0.219, 0.607],
      [0.221, 0.632],
      [0.096, 0.661],
      [0.043, 0.71],
      [0, 0.72],
    ])
    ring(g, gold, 0, 0.622, 0, 0.22, 0.015)
    ring(g, gold, 0, 0.537, 0, 0.229, 0.012)
    oval(g, gold, 0, 0.711, 0, 0.066, 0.043, 0.066)
    box(g, copper, 0, 0.291, 0.319, 0.237, 0.146, 0.014, 0.006)
    box(g, midnight, 0, 0.29, 0.329, 0.203, 0.12, 0.012)
    oval(g, gold, 0, 0.29, 0.343, 0.031, 0.046, 0.021)
    return g
  }
  function fountainPen(parent) {
    const pen = group(parent, 1.481, 0.117, 0.612)
    floor(pen, shadow, 0, -0.058, 0, 0.34, 2.5)
    pen.rotation.y = -0.16
    const body = turn(
      pen,
      ink,
      [
        [0, -0.81],
        [0.031, -0.798],
        [0.054, -0.733],
        [0.067, -0.53],
        [0.065, 0.11],
        [0.061, 0.28],
        [0.055, 0.37],
        [0.039, 0.436],
        [0.047, 0.495],
        [0, 0.495],
      ],
      0,
      0,
      0,
      24,
    )
    body.rotation.x = pi / 2
    for (const z of [-0.704, -0.364, -0.32, 0.325, 0.465])
      disc(pen, gold, 0, 0, z, 0.068, 0.028).rotation.x = pi / 2
    tube(
      pen,
      gold,
      [
        [0, 0.056, -0.736],
        [0, 0.091, -0.69],
        [0, 0.093, -0.422],
        [0, 0.071, -0.412],
      ],
      0.011,
    )
    disc(pen, gold, 0, 0, 0.596, 0.066, 0.208, 0.04).rotation.x = pi / 2
    box(pen, dark, 0, 0.039, 0.549, 0.006, 0.007, 0.11)
    oval(pen, dark, 0, 0.05, 0.535, 0.01, 0.006, 0.01)
  }

  // Curled sheets meet at a narrow hinge. The top cover folds over the
  // right block. The spine stays seated as the paper signatures fan out.
  function journal(parent) {
    const book = group(parent, -0.11, 0.065, 0.362)
    const contact = floor(book, pressure, -0.03, 0.004, 0.057, 3.32, 2.428)
    const hinge = group(book, 0, 0.269, 0)
    const sheets = [],
      boardsOnDesk = []
    const layers = []
    let jacket
    const sheet = shared('sheet', () => {
      const g = new T.PlaneGeometry(1, 1, 36, 8)
      const { position: p, uv } = g.attributes
      for (let j = 0; j < p.count; j++) {
        const t = uv.getX(j)
        const a = Math.sin(t * pi)
        p.setZ(j, 0.065 * a + 0.013 * a * Math.sin(uv.getY(j) * 4) - 0.014 * Math.cos(t * tau))
      }
      g.computeVertexNormals()
      return g
    })
    for (const s of [-1, 1]) {
      const page = group(s === 1 ? hinge : book, s * 0.639, s === 1 ? -0.136 : 0.133, 0)
      const board = box(page, boards[1], 0, -0.092, 0, 1.284, 0.051, 1.837, 0.023)
      boardsOnDesk.push(board)
      if (s === 1) {
        const front = floor(page, covers[0], 0, -0.118, 0, 1.258, 1.803)
        front.rotation.x = pi / 2
        front.rotation.z = pi
        jacket = front
      }
      const pages = shared('block', () => {
        const geo = new T.BoxGeometry(1.238, 0.151, 1.746, 30, 1, 1)
        const p = geo.attributes.position
        for (let i = 0; i < p.count; i++) {
          const t = p.getX(i) / 1.238 + 0.5
          if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.021 * Math.sin(pi * t))
        }
        geo.computeVertexNormals()
        return geo
      })
      mesh(page, pages, paper, 0, 0.011, 0)
      for (let k = 0; k < 5; k++) {
        const leaf = mesh(
          page,
          sheet,
          k === 0 ? titles[0][0] : paper,
          0,
          0.104 - k * 0.011,
          0,
          1.227 + k * 0.006,
          1.748 + k * 0.007,
          1 - 0.16 * k,
        )
        layers.push({ leaf, k })
        leaf.rotation.x = -pi / 2
        if (k === 0) sheets.push(leaf)
      }
    }
    const thong = tube(
      book,
      silk,
      [
        [0, 0.24, -0.84],
        [0, 0.212, 0],
        [0, 0.221, 0.827],
        [0.003, 0.181, 0.93],
        [-0.034, 0.045, 1.007],
        [-0.112, -0.001, 1.17],
      ],
      0.026,
    )
    const spine = disc(book, boards[0], 0.015, 0.245, 0, 0.085, 1.819)
    spine.rotation.x = pi / 2
    spine.scale.z = 0.233
    return {
      set(index, n) {
        boardsOnDesk.forEach((board) => (board.material = boards[index]))
        jacket.material = covers[index]
        sheets.forEach((page, s) => (page.material = titles[index][s]))
        spine.material = boards[index]
        book.rotation.y = 0.082 * Math.sin(n * 8)
      },
      fold(closed) {
        hinge.rotation.z = pi * closed
        for (const { leaf, k } of layers) leaf.scale.z = (1 - 0.12 * k) * (0.81 - 0.5 * closed)
        book.position.x = -0.112 + 0.68 * closed
        book.scale.set(1 + 0.125 * closed, 1, 1 + 0.048 * closed)
        contact.position.x = -0.64 * closed
        contact.scale.x = 3.32 - 1.68 * closed
        thong.visible = closed < 0.49
        spine.visible = closed > 0.74
      },
    }
  }
  function station(slot) {
    const root = group(scene)
    // Continue the countertop off frame for the camera's lateral travel.
    const slab = group(root)
    box(slab, edge, 0, -0.61, 0, 6, 1.13, 3.69)
    box(slab, timber, 0, -0.085, 0, 6, 0.17, 3.78, 0.029)
    box(slab, bronze, 0, -0.196, 1.864, 6, 0.052, 0.058, 0.012)
    box(slab, gold, 0, -0.228, 1.86, 6, 0.015, 0.04)
    box(slab, timber, 0, -0.306, 1.856, 6, 0.101, 0.116, 0.036)
    box(slab, copper, 0, -0.39, 1.851, 6, 0.026, 0.054)
    box(slab, timber, 0, 0.087, -1.828, 6, 0.174, 0.117, 0.024)
    box(slab, copper, 0, 0.18, -1.828, 6, 0.023, 0.107)
    floor(root, pressure, -0.04, 0.005, 0.472, 4.41, 2.935)
    box(root, boards[3], 0, 0.027, 0.432, 3.633, 0.047, 2.39, 0.022)
    const pad = floor(root, pads[slot], 0, 0.052, 0.432, 3.606, 2.363)
    const light = lamp(root),
      stack = shelf(root),
      book = journal(root)
    const objects = [plant(root), teacup(root), inkwell(root)]
    fountainPen(root)
    let seat,
      open = 0,
      target = 0,
      energy = 0,
      lit = 0,
      lastTime = 0
    return {
      root,
      set({ mode, n }) {
        slab.scale.x = close || single ? 1.87 : 1
        target = mode ? 1 : 0
        lit = mode === 'reading' ? 1 : mode ? 0.32 : 0
        if (n !== seat || !allow) {
          open = target
          energy = lit
        }
        seat = n
        lastTime = performance.now()
        const id = (n - 1 + Math.floor((n - 1) / 3)) % 3
        pad.material = pads[id]
        book.set(id, n)
        stack(n, id)
        objects.forEach((obj, i) => (obj.visible = i === id))
      },
      step(time) {
        const dt = Math.max(0, time - lastTime)
        lastTime = time
        const approach = (x, to, ms) => x + Math.sign(to - x) * Math.min(dt / ms, Math.abs(to - x))
        open = approach(open, target, 820)
        energy = approach(energy, lit, 560)
        book.fold(1 - open * open * (3 - 2 * open))
        light(energy, night)
        return open !== target || energy !== lit
      },
    }
  }
  const stations = []
  let animateBook = false,
    host,
    prev = '',
    frame,
    tilt = 0,
    goal = 0,
    allow = false,
    night = false,
    close = false,
    disposed = false,
    single = false
  function paint() {
    cancelAnimationFrame(frame)
    frame = 0
    if (disposed || !host?.isConnected) return
    const time = performance.now()
    let moving = false
    for (const desk of stations) if (desk.root.visible && desk.step(time)) moving = true
    if (moving || animateBook) renderer.shadowMap.needsUpdate = true
    animateBook = moving
    tilt += 0.19 * (goal - tilt)
    // During motion use a smaller framebuffer. The resting frame always
    // gets the full resolution, including after the last pointer event.
    const active = moving || Math.abs(tilt - goal) > 0.018
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    const dpr = active ? Math.min(1.35, 1200 / w) : Math.min(2.25, Math.max(1.45, devicePixelRatio), 1872 / w)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr))
      renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
    const aspect = w / h
    const span = 4
    const width = single ? Math.max(6, aspect * 4) : 18
    const center = 0.97
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = center + span / 2
    camera.bottom = center - span / 2
    camera.updateProjectionMatrix()
    camera.position.set(tilt, 10, 19)
    camera.lookAt(0, 0, 0)
    if (close) {
      lens.aspect = aspect
      const span = Math.max(4.5, 6.54 / aspect)
      lens.fov = (360 / pi) * Math.atan(span / 24)
      lens.updateProjectionMatrix()
      lens.position.set(tilt, 8.48, 9.27)
      lens.lookAt(0, 0.69, 0)
    }
    renderer.render(scene, close ? lens : camera)
    if (!document.hidden && active) frame = requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(() => {
    if (!host.clientWidth || !host.clientHeight || disposed) return
    paint()
  })
  function steer(value) {
    if (!allow) return
    goal = value
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function wake() {
    if (!document.hidden) paint()
  }
  document.addEventListener('visibilitychange', wake)
  const lost = () => onLost?.()
  canvas.addEventListener('webglcontextlost', lost)
  return {
    mount(stage) {
      if (host === stage.querySelector('.lamps')) return
      resize.disconnect()
      host = stage.querySelector('.lamps')
      host._content = null
      host.replaceChildren(canvas)
      resize.observe(host)
      stage.onpointermove = (e) => {
        if (e.pointerType !== 'mouse') return
        steer(((e.clientX - stage.getBoundingClientRect().left) / host.clientWidth - 0.5) * (close ? 6 : 2.5))
      }
      stage.onpointerleave = () => steer(0)
    },
    show(items, animate, theme = 3, near = false) {
      allow = animate
      if (!allow) goal = tilt = 0
      const key = JSON.stringify([items, animate, theme, near])
      if (key === prev) return
      if (prev && animate && JSON.parse(prev)[0][0].n !== items[0].n)
        canvas.animate([{ opacity: 0.64 }, { opacity: 1 }], { duration: 250 })
      prev = key
      close = near
      single = items.length === 1
      night = theme === 1 || theme === 2 || theme === 4
      scene.environmentIntensity = night ? 0.22 : 0.39
      sun.intensity = night ? 0.76 : 1.93
      sun.color.set(night ? 0x96bfff : 0xffdfac)
      fill.intensity = night ? 0.44 : 0.86
      ambient.intensity = night ? 0.34 : 0.64
      renderer.toneMappingExposure = night ? 0.91 : 1.06
      while (stations.length < items.length) stations.push(station(stations.length))
      stations.forEach((desk, i) => {
        const item = items[i]
        desk.root.visible = !!item
        if (!desk.root.visible) return
        desk.root.position.x = 3 * (items.length - 1) - 6 * i
        desk.set(item)
      })
      renderer.shadowMap.needsUpdate = true
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(paint)
    },
    dispose() {
      if (disposed) return
      disposed = true
      canvas.removeEventListener('webglcontextlost', lost)
      if (host?.parentElement) {
        host.parentElement.onpointermove = null
        host.parentElement.onpointerleave = null
      }
      canvas.remove()
      cancelAnimationFrame(frame)
      resize.disconnect()
      document.removeEventListener('visibilitychange', wake)
      for (const r of resources) r.dispose()
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
