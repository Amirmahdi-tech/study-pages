// A miniature railway. One world-space interval per day, Saturday on the right.
// Scene objects share instanced, vertex-tinted geometry within each moving part.
import * as T from './vendor/three.js'
const pi = Math.PI
const station = (day) => (3 - day) * 3.6
const clamp = (n, lo, hi) => Math.min(hi, Math.max(n, lo))

// Fine machined streaks and mottling on metal, without a network texture.
function metalTexture() {
  const source = document.createElement('canvas')
  source.width = source.height = 256
  const ctx = source.getContext('2d')
  const map = ctx.createImageData(256, 256)
  let seed = 519
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < 256; y++) {
    const stroke = noise() * 16
    for (let x = 0; x < 256; x++) {
      const c = 218 + stroke + noise() * 21 + Math.cos(0.15 * x + 0.1 * y) * 5
      map.data.set([c, c, c, 255], (y * 256 + x) * 4)
    }
  }
  ctx.putImageData(map, 0, 0)
  return new T.CanvasTexture(source)
}
function sculptor() {
  const map = metalTexture()
  const shapes = {
    box: new T.BoxGeometry(1, 1, 1),
    pipe: new T.CylinderGeometry(1, 1, 1, 36),
    cone: new T.ConeGeometry(1, 1, 10),
    rock: new T.IcosahedronGeometry(1, 0),
    ball: new T.IcosahedronGeometry(1, 1),
    round: new T.SphereGeometry(1, 18, 10),
    ring: new T.TorusGeometry(1, 0.13, 8, 36),
  }
  const paint = new T.MeshStandardMaterial({
    map,
    metalness: 0.39,
    roughness: 0.49,
    bumpMap: map,
    bumpScale: 0.002,
  })
  const enamel = new T.MeshStandardMaterial({ map, roughnessMap: map, metalness: 0.74, roughness: 0.358 })
  const light = new T.MeshBasicMaterial()
  const batches = []
  function build(root) {
    const parts = new Map()
    const put = (shape, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, lit = false) => {
      const material = lit
        ? light
        : [brass, chrome, iron, black].includes(color) || shape === 'pipe'
          ? enamel
          : paint
      const key = shape + material.id
      if (!parts.has(key)) parts.set(key, { shape, material, instances: [] })
      const o = new T.Object3D()
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      o.rotation.set(rx, ry, rz)
      o.updateMatrix()
      parts.get(key).instances.push([o.matrix, new T.Color(color)])
    }
    function finish() {
      for (const { shape, material, instances } of parts.values()) {
        const batch = new T.InstancedMesh(shapes[shape], material, instances.length)
        instances.forEach(([matrix, color], i) => {
          batch.setMatrixAt(i, matrix)
          batch.setColorAt(i, color)
        })
        batch.castShadow = material !== light
        batch.receiveShadow = material !== light
        batches.push(batch)
        root.add(batch)
      }
    }
    return { put, finish }
  }
  return {
    build,
    dispose() {
      map.dispose()
      for (const batch of batches) batch.dispose()
      for (const shape of Object.values(shapes)) shape.dispose()
      for (const material of [paint, enamel, light]) material.dispose()
    },
  }
}
const iron = 0x28282d,
  black = 0x10151a,
  brass = 0xe6a83d,
  chrome = 0xbdc9ce,
  ruby = 0x870f17,
  red = 0xae191c,
  wood = 0x654430
function track(scene, build) {
  const { put, finish } = build(scene)
  const box = (...p) => put('box', ...p)
  // Riveted plate girder with diagonals behind the rail.
  box(iron, 0, -0.31, 0, 64, 0.36, 1.15)
  for (const side of [-1, 1]) {
    const z = 0.495 * side
    box(black, 0, -0.119, z, 64, 0.16, 0.13)
    box(chrome, 0, -0.032, z, 64, 0.061, 0.105)
    box(0x525866, 0, -0.31, z * 1.5, 64, 0.25, 0.075)
    for (const y of [-0.46, -0.17]) box(0x29282b, 0, y, z * 1.48, 64, 0.062, 0.23)
    for (let i = -38; i <= 38; i++) {
      const x = i * 0.84
      box(0x343b42, x, -0.31, z * 1.6, 0.063, 0.28, 0.05)
      for (const y of [-0.405, -0.222]) put('pipe', 0x71737a, x, y, z * 1.67, 0.022, 0.03, 0.022, Math.PI / 2)
      box(iron, x, -0.81, z * 1.48, 1.04, 0.074, 0.08, 0, 0, i % 2 ? 0.79 : -0.79)
    }
    box(iron, 0, -1.16, z * 1.48, 64, 0.106, 0.136)
  }
  for (let i = -96; i <= 96; i++) box(i % 2 ? wood : 0x4c3427, i * 0.33, -0.177, 0, 0.178, 0.112, 1.48)
  finish()
}

function locomotive(scene, build, dark) {
  const engine = new T.Group()
  scene.add(engine)
  const { put, finish } = build(engine)
  const box = (...args) => put('box', ...args)
  const cyl = (...args) => put('pipe', ...args)
  const axle = (c, x, y, z, r, len) => cyl(c, x, y, z, r, len, r, 0, 0, pi / 2)
  const rim = (c, x, y, z, r, thickness) => put('ring', c, x, y, z, r, r, thickness, 0, pi / 2)
  const glow = dark ? 0xffb95c : 0xffebbc
  // Running boards, frame, pressure vessel and smoke box.
  box(black, 0.08, 0.625, 0, 4.93, 0.215, 1.04)
  box(ruby, 0.08, 0.828, 0, 4.96, 0.176, 1.32)
  box(iron, 0.08, 0.955, 0, 5.02, 0.081, 1.36)
  box(brass, 0.08, 0.893, 0, 4.97, 0.028, 1.345)
  axle(0x152328, -0.3, 1.464, 0, 0.57, 3.06)
  axle(iron, -1.848, 1.464, 0, 0.611, 0.624)
  axle(black, -2.166, 1.464, 0, 0.628, 0.083)
  for (const x of [-2.11, -1.54, -0.91, -0.27, 0.37, 0.99]) axle(brass, x, 1.464, 0, 0.586, 0.058)
  rim(brass, -2.221, 1.464, 0, 0.52, 0.238)
  put('round', black, -2.21, 1.464, 0, 0.126, 0.484, 0.484)
  for (let i = 0; i < 16; i++) {
    const t = (i * pi) / 8
    axle(chrome, -2.237, 1.464 + 0.571 * Math.sin(t), 0.571 * Math.cos(t), 0.028, 0.044)
    axle(brass, -2.335, 1.464 + 0.33 * Math.sin(t), 0.33 * Math.cos(t), 0.019, 0.036)
  }
  axle(brass, -2.329, 1.464, 0, 0.165, 0.082)
  axle(ruby, -2.375, 1.464, 0, 0.121, 0.044)
  // Door dogs, locking handwheel and boiler seams.
  rim(brass, -2.421, 1.464, 0, 0.205, 0.103)
  for (let i = 0; i < 3; i++) box(chrome, -2.418, 1.464, 0, 0.033, 0.388, 0.024, (i * pi) / 3)
  axle(brass, -2.46, 1.464, 0, 0.046, 0.085)
  for (const x of [-1.491, -0.856, -0.217, 0.424]) {
    for (let j = 0; j < 25; j++) {
      const t = ((j - 12) * pi) / 16
      put('ball', iron, x, 1.464 + 0.569 * Math.cos(t), 0.569 * Math.sin(t), 0.023, 0.02, 0.02)
    }
  }
  // Flared smokestack, safety valves, brass bell and headlamp.
  for (const [r, y, h, c] of [
    [0.25, 2.051, 0.139, black],
    [0.166, 2.24, 0.42, iron],
    [0.235, 2.439, 0.082, brass],
    [0.265, 2.535, 0.124, black],
    [0.282, 2.613, 0.039, brass],
    [0.208, 2.636, 0.016, black],
  ])
    cyl(c, -1.827, y, 0, r, h, r)
  for (const [x, c] of [
    [-0.674, brass],
    [0.456, ruby],
  ]) {
    cyl(iron, x, 2.031, 0, 0.286, 0.112, 0.286)
    cyl(c, x, 2.183, 0, 0.23, 0.312, 0.23)
    put('round', c, x, 2.329, 0, 0.228, 0.145, 0.228)
    cyl(brass, x, 2.109, 0, 0.249, 0.033, 0.249)
  }
  cyl(brass, -1.267, 2.206, 0, 0.086, 0.24, 0.086)
  put('cone', brass, -1.267, 2.264, 0, 0.187, 0.246, 0.187)
  cyl(iron, -2.222, 2.042, 0, 0.047, 0.27, 0.047)
  axle(black, -2.223, 2.23, 0, 0.155, 0.31)
  axle(brass, -2.383, 2.23, 0, 0.151, 0.053)
  put('round', 0xfff1b6, -2.419, 2.23, 0, 0.052, 0.126, 0.126, 0, 0, 0, true)
  for (const side of [-1, 1]) {
    // Copper steam lines, insulated unions and support clips.
    for (const x of [-1.74, -1.26, -0.51, 0.112, 0.72]) {
      cyl(brass, x, 1.612, 0.554 * side, 0.043, 0.123, 0.043, pi / 2)
      axle(iron, x, 1.208, 0.596 * side, 0.057, 0.064)
      axle(brass, x, 1.208, 0.596 * side, 0.06, 0.021)
    }
    for (const x of [-1.81, -1.7, -1.59, -1.48, -1.37]) axle(0x773b1b, x, 0.617, 0.537 * side, 0.208, 0.041)
    // Guide rails for the crosshead and its piston gland.
    axle(brass, -1.29, 0.617, 0.797 * side, 0.081, 0.185)
    for (const y of [0.526, 0.708]) axle(iron, -0.925, y, 0.797 * side, 0.019, 0.715)
    axle(brass, -0.528, 1.635, 0.592 * side, 0.025, 2.94)
    axle(0xb67334, -0.325, 1.208, 0.596 * side, 0.04, 2.702)
    axle(iron, -1.59, 0.617, 0.537 * side, 0.205, 0.723)
    for (const x of [-1.935, -1.29]) axle(brass, x, 0.617, 0.537 * side, 0.217, 0.038)
    for (let i = 0; i < 17; i++) {
      cyl(black, i * 0.269 - 2.13, 1.056, side * 0.631, 0.019, 0.179, 0.019)
    }
    axle(iron, 0.022, 1.14, 0.631 * side, 0.021, 4.408)
    for (let i = 0; i < 24; i++)
      put('round', brass, -2.21 + i * 0.194, 0.811, side * 0.666, 0.019, 0.018, 0.012)
  }
  // Hardwood cab with framed windows, a curved metal canopy and side panels.
  box(ruby, 1.761, 1.314, 0, 1.454, 0.73, 1.255)
  box(black, 1.778, 1.66, 0, 1.506, 0.078, 1.306)
  for (const z of [-0.624, 0.624]) {
    for (const x of [1.098, 1.773, 2.445]) box(ruby, x, 2.024, z, 0.101, 0.842, 0.083)
    for (const x of [1.431, 2.113]) {
      box(brass, x, 2.052, z, 0.566, 0.701, 0.071)
      box(wood, x, 2.052, z, 0.518, 0.639, 0.092)
      box(dark ? glow : 0x273336, x, 2.061, z, 0.446, 0.559, 0.104, 0, 0, 0, dark)
      box(wood, x, 2.06, z * 1.093, 0.025, 0.56, 0.023)
      box(brass, x, 1.759, z * 1.094, 0.576, 0.034, 0.072)
      if (!dark) {
        box(0x435863, x, 2.27, z * 1.087, 0.438, 0.135, 0.012)
        for (const offset of [-0.125, 0.095]) box(0x395159, x + offset, 1.973, z * 1.087, 0.135, 0.317, 0.014)
      }
      box(wood, x, 2.169, z, 0.482, 0.034, 0.119)
      box(brass, x, 1.299, z, 0.568, 0.476, 0.067)
      box(ruby, x, 1.299, z, 0.532, 0.431, 0.079)
    }
    // Enameled winged medallion on the cab.
    for (let j = 0; j < 3; j++) box(brass, 1.778, 1.4 - j * 0.052, z * 1.105, 0.728 - j * 0.12, 0.024, 0.036)
    cyl(brass, 1.778, 1.312, z * 1.143, 0.164, 0.051, 0.164, pi / 2)
    cyl(black, 1.778, 1.312, z * 1.186, 0.122, 0.024, 0.122, pi / 2)
    cyl(brass, 1.778, 1.312, z * 1.215, 0.073, 0.025, 0.073, pi / 2)
    for (const x of [1.087, 2.443]) box(brass, x, 1.49, z * 1.096, 0.028, 1.126, 0.026)
    box(brass, 1.766, 1.075, z * 1.083, 1.397, 0.033, 0.029)
  }
  for (const x of [1.099, 2.455]) {
    box(ruby, x, 2.02, 0, 0.084, 0.782, 1.2)
    for (const side of [-1, 1])
      box(dark ? glow : 0x212726, x, 2.079, side * 0.34, 0.099, 0.495, 0.42, 0, 0, 0, dark)
  }
  function roof(x, w, y) {
    box(black, x, y - 0.181, 0, w - 0.06, 0.21, 1.425)
    for (let i = -8; i <= 8; i++) {
      const a = i * 0.056
      axle(0x1a2027, x, y - 0.00245 * i * i, a * 1.84, 0.064, w)
    }
    for (const z of [-0.864, 0.864]) axle(brass, x, y - 0.169, z, 0.035, w + 0.02)
  }
  roof(1.767, 1.783, 2.551)
  box(black, 1.884, 2.664, 0, 0.608, 0.106, 0.734)
  box(red, -2.43, 0.66, 0, 0.172, 0.239, 1.49)
  for (const z of [-0.5, 0.5]) {
    axle(iron, -2.571, 0.662, z, 0.096, 0.314)
    axle(black, -2.74, 0.66, z, 0.167, 0.074)
  }
  for (let i = -6; i <= 6; i++) box(iron, -2.64, 0.345, i * 0.112, 0.046, 0.673, 0.041, 0, 0, -0.698)
  box(ruby, -2.85, 0.115, 0, 0.145, 0.108, 1.473)
  // Tender followed by a dining carriage. Their wheel bogies are separate.
  box(black, 6.434, 0.592, 0, 8.49, 0.157, 0.641)
  box(black, 4.031, 0.719, 0, 2.449, 0.288, 1.158)
  box(ruby, 4.031, 1.175, 0, 2.37, 0.721, 1.15)
  for (const z of [-0.586, 0.586]) {
    for (const x of [2.956, 5.12]) {
      for (let y = 0; y < 6; y++) put('ball', brass, x, 0.972 + y * 0.093, z * 1.052, 0.016, 0.016, 0.012)
    }
    for (const x of [3.335, 4.615]) {
      for (let i = 0; i < 4; i++) box(iron, x, 0.462 + i * 0.044, z * 1.091, 0.31 + i * 0.09, 0.034, 0.074)
      for (const k of [-1, 1]) box(0x8a6238, x + 0.187 * k, 0.522, z * 1.14, 0.034, 0.174, 0.031)
    }
    box(brass, 4.035, 1.22, z, 2.197, 0.57, 0.03)
    box(ruby, 4.035, 1.22, z, 2.136, 0.515, 0.041)
    for (let i = 0; i < 7; i++) box(0x9f6736, 3.107 + i * 0.311, 1.23, z * 1.044, 0.028, 0.55, 0.027)
  }
  for (let k = 0; k < 80; k++) {
    const x = (k % 16) * 0.135 + 0.032 * Math.cos(4 * k)
    put(
      'rock',
      k % 3 ? 0x16181a : 0x252629,
      2.989 + x,
      1.554 + 0.194 * Math.sin(x * 1.6) + 0.036 * Math.sin(13 * k),
      -0.403 + 0.199 * Math.floor(k / 16),
      0.094,
      0.083,
      0.111,
      k,
      3 * k,
      2 * k,
    )
  }
  for (let i = 0; i < 40; i++)
    put(
      'rock',
      0x181819,
      3.08 + (i % 10) * 0.21,
      1.584 + Math.sin(i * 3) * 0.063,
      -0.388 + Math.floor(i / 10) * 0.24,
      0.186,
      0.125,
      0.142,
      0,
      i,
      0,
    )
  box(black, 8.22, 0.679, 0, 5.141, 0.25, 1.172)
  box(0x661516, 8.22, 1.52, 0, 4.862, 1.531, 1.209)
  for (const z of [-0.626, 0.626]) {
    box(0xb48343, 8.22, 1.832, z, 4.822, 1.005, 0.046)
    for (let i = 0; i < 8; i++) {
      const x = 6.192 + 0.575 * i
      box(wood, x, 1.826, z * 1.035, 0.53, 0.927, 0.071)
      box(dark ? glow : 0x344145, x, 1.867, z * 1.064, 0.416, 0.728, 0.059, 0, 0, 0, dark)
      box(dark ? 0x824625 : 0x624339, x, 1.816, z * 1.111, 0.039, 0.755, 0.023)
      box(wood, x, 2.081, z * 1.112, 0.495, 0.04, 0.031)
      box(brass, x, 1.061, z, 0.52, 0.39, 0.055)
      box(ruby, x, 1.061, z * 1.032, 0.486, 0.343, 0.036)
    }
    axle(brass, 8.22, 1.292, z * 1.082, 0.037, 4.818)
  }
  roof(8.22, 5.104, 2.482)
  const wheels = []
  for (const [x, r] of [
    [-0.672, 0.478],
    [0.328, 0.478],
    [1.328, 0.478],
    [-2.14, 0.276],
    [-1.505, 0.276],
    [2.207, 0.274],
    [3.335, 0.307],
    [4.615, 0.307],
    [6.16, 0.312],
    [6.915, 0.312],
    [9.545, 0.312],
    [10.301, 0.312],
  ]) {
    const hub = new T.Group()
    engine.add(hub)
    hub.position.set(x, r, 0)
    const wheel = build(hub)
    for (const side of [-1, 1]) {
      const z = 0.524 * side,
        c = x < 2 ? red : iron
      wheel.put('pipe', black, 0, 0, z, r, 0.15, r, pi / 2)
      wheel.put('ring', chrome, 0, 0, z * 1.152, r * 0.919, r * 0.919, r * 0.359)
      wheel.put('ring', c, 0, 0, z * 1.167, r * 0.74, r * 0.74, r * 0.563)
      for (let k = 0; k < 8; k++)
        wheel.put('box', c, 0, 0, z * 1.18, r * 1.53, r * 0.078, r * 0.108, 0, 0, (pi * k) / 8)
      if (r === 0.478) {
        const phase = side < 0 ? pi / 2 : 0
        wheel.put(
          'pipe',
          red,
          0.199 * Math.sin(phase),
          -0.199 * Math.cos(phase),
          side * 0.659,
          0.081,
          0.109,
          0.081,
          pi / 2,
        )
        // A segment counterweight sits opposite each crank pin.
        for (let k = -4; k <= 4; k++) {
          const t = phase + k * 0.122
          wheel.put(
            'box',
            ruby,
            -0.313 * Math.sin(t),
            0.313 * Math.cos(t),
            side * 0.649,
            0.052,
            0.124,
            0.059,
            0,
            0,
            t,
          )
        }
      }
      wheel.put('pipe', iron, 0, 0, z * 1.184, r * 0.219, 0.1, r * 0.219, pi / 2)
      wheel.put('pipe', brass, 0, 0, z * 1.28, r * 0.128, 0.029, r * 0.128, pi / 2)
    }
    wheel.finish()
    wheels.push(hub)
  }
  // Each side has a coupling rod, a main rod and a sliding crosshead.
  // Quartering offsets their dead centres by 90 degrees.
  const motion = [-1, 1].map((side) => {
    const z = 0.842 * side
    const coupler = new T.Group(),
      beam = new T.Group(),
      piston = new T.Group()
    engine.add(coupler, beam, piston)
    const link = build(coupler)
    link.put('box', chrome, 0.328, 0.478, 0.741 * side, 2.06, 0.091, 0.058)
    for (const x of [-0.172, 0.828]) link.put('box', iron, x, 0.478, 0.772 * side, 0.722, 0.034, 0.01)
    for (const x of [-0.672, 0.328, 1.328]) {
      link.put('pipe', chrome, x, 0.478, 0.731 * side, 0.096, 0.116, 0.096, pi / 2)
      link.put('pipe', iron, x, 0.478, 0.798 * side, 0.068, 0.062, 0.068, pi / 2)
      link.put('pipe', brass, x, 0.478, 0.834 * side, 0.039, 0.044, 0.039, pi / 2)
    }
    link.finish()
    const length = 1.226
    const rod = build(beam)
    rod.put('box', chrome, length / 2, 0, z, length, 0.078, 0.061)
    rod.put('box', 0x7b281f, length / 2, 0, z + 0.031 * side, length - 0.176, 0.031, 0.012)
    for (const x of [0, length]) {
      rod.put('pipe', iron, x, 0, z, 0.081, 0.085, 0.081, pi / 2)
      rod.put('pipe', brass, x, 0, z + 0.05 * side, 0.051, 0.048, 0.051, pi / 2)
      rod.put('pipe', chrome, x, 0, z + 0.071 * side, 0.025, 0.036, 0.025, pi / 2)
    }
    rod.finish()
    const slide = build(piston)
    slide.put('box', brass, 0, 0, 0.797 * side, 0.146, 0.135, 0.089)
    slide.put('pipe', chrome, -0.283, 0, 0.797 * side, 0.03, 0.566, 0.03, 0, 0, pi / 2)
    slide.finish()
    return (angle) => {
      const a = angle + (side < 0 ? pi / 2 : 0)
      const dx = 0.199 * Math.sin(a),
        dy = -0.199 * Math.cos(a)
      coupler.position.set(dx, dy, 0)
      const rise = 0.478 + dy - 0.617
      const run = Math.sqrt(length * length - rise * rise)
      beam.position.set(0.328 + dx - run, 0.617, 0)
      piston.position.copy(beam.position)
      beam.rotation.z = Math.atan2(rise, run)
    }
  })
  finish()
  return { engine, wheels, motion }
}

// Soft steam particles with a turbulent edge. They expand and dissipate as
// they rise. The white core of the headlamp has a separate additive halo.
function effects(scene, engine, dark) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const pixels = ctx.createImageData(128, 128)
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const index = (y * 128 + x) * 4
      const r = Math.hypot(x - 64, y - 64) / 64
      const noise =
        Math.sin(x * 0.21 + Math.sin(y * 0.12)) * Math.cos(y * 0.24) + 0.42 * Math.sin(y * 0.33 + x * 0.37)
      pixels.data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 1.2 * (1 + noise * 0.28)], index)
    }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  const overlay = document.createElement('canvas')
  overlay.className = 'exhaust'
  const painter = overlay.getContext('2d')
  const tip = new T.Object3D().position
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map: texture, color: 0xffc359, depthWrite: false, blending: T.AdditiveBlending }),
  )
  engine.add(halo)
  halo.position.set(-2.5, 2.23, 0.11)
  halo.scale.setScalar(dark ? 1.17 : 0.74)
  return {
    overlay,
    update(time, x, camera) {
      const { width, height } = overlay
      painter.clearRect(0, 0, width, height)
      for (let i = 0; i < 38; i++) {
        const v = (time * 0.34 + i / 38) % 1
        const sway = 0.22 * Math.sin(17 * i + v * 5)
        tip
          .set(
            x - 1.817 + v * v * 4.82 + v * sway,
            2.607 + 2.391 * v + Math.sin(v * 9 + i * 0.89) * v * 0.24,
            0.12 * Math.cos(i * 5),
          )
          .project(camera)
        const size = ((0.324 + v * (1.73 + sway)) * width) / (camera.right - camera.left)
        painter.setTransform(1, 0, 0, 1, (1 + tip.x) * 0.5 * width, (1 - tip.y) * 0.5 * height)
        painter.rotate(i + v * 1.4)
        painter.globalAlpha = (1 - v) ** 1.4 * (dark ? 0.27 : 0.65)
        painter.drawImage(canvas, -size / 2, -size / 2, size, size)
      }
      painter.resetTransform()
    },
    dispose() {
      overlay.remove()
      halo.material.dispose()
      texture.dispose()
    },
  }
}

export function mountTrain(host, { dark, day, quiet, onDay }) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  const camera = new T.OrthographicCamera(-13, 13, 3, -3, 0.1, 70)
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 0.92
  const model = sculptor()
  const scene = new T.Scene()
  const pmrem = new T.PMREMGenerator(renderer)
  const studio = new T.RoomEnvironment()
  const reflection = pmrem.fromScene(studio, 0.04, 0.1, 100, { size: 64 })
  studio.dispose()
  pmrem.dispose()
  scene.environment = reflection.texture
  scene.environmentIntensity = dark ? 0.55 : 1.02
  scene.add(new T.HemisphereLight(dark ? 0xa5bdff : 0xfff4df, dark ? 0x555d8b : 0xbca681, dark ? 0.94 : 1.52))
  const sunlight = new T.DirectionalLight(dark ? 0x91baff : 0xffe6b9, dark ? 2.22 : 3.14)
  const rimLight = new T.DirectionalLight(dark ? 0xffb253 : 0xffedc4, 3.56)
  rimLight.position.set(-3, 5, -5)
  scene.add(sunlight, sunlight.target, rimLight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  sunlight.castShadow = true
  sunlight.shadow.mapSize.set(1024, 512)
  Object.assign(sunlight.shadow.camera, { left: -8, right: 8, top: 5, bottom: -5, near: 1, far: 29 })
  sunlight.shadow.normalBias = 0.013
  sunlight.shadow.bias = -0.0003
  track(scene, model.build)
  const { engine, wheels, motion } = locomotive(scene, model.build, dark)
  const steam = effects(scene, engine, dark)
  let shadowCenter = null,
    lastView = null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const still = () => quiet || reduced.matches
  let previous = station(day),
    target = previous,
    started = 0,
    last = 0,
    frame = 0,
    visible = false,
    disposed = false
  let zoom = false,
    width = 0,
    height = 0,
    worldWidth = 0
  let elapsed = 0,
    yaw = 0,
    pitch = 0
  let point = null
  engine.position.x = target
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    width = host.clientWidth
    height = host.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75))
    renderer.setSize(width, height, false)
    steam.overlay.width = width
    steam.overlay.height = height
    lastView = null

    const page = host.closest('.weekPage')
    const margin = page?.querySelector('.railDays')?.offsetWidth
      ? 0
      : page?.querySelector('.clockCol')?.getBoundingClientRect().width || 0
    const h = zoom
      ? Math.max(4.56, (6.26 * height) / width)
      : Math.min(6.3, Math.max(5.55, (25.2 * height) / Math.max(1, width - margin)))
    worldWidth = (width / height) * h
    camera.left = -worldWidth / 2
    camera.right = worldWidth / 2
    camera.top = h / 2
    camera.bottom = -h / 2
    camera.updateProjectionMatrix()
    draw(performance.now())
  }
  function draw(now) {
    if (disposed || !width) return
    const t = still() ? 1 : clamp((now - started) / 870, 0, 1)
    const location = previous + (target - previous) * (t * t * (3 - 2 * t))
    const x = clamp(location, -9.45, 9.76)
    if (x !== shadowCenter) {
      shadowCenter = x
      sunlight.position.set(x - 7, 9, 4)
      sunlight.target.position.set(x, 0, 0)
      renderer.shadowMap.needsUpdate = true
    }
    engine.position.x = x
    // Angle equals distance travelled divided by wheel radius.
    for (const wheel of wheels) wheel.rotation.z = -x / wheel.position.y
    for (const turn of motion) turn(wheels[0].rotation.z)
    const cx = zoom
      ? x
      : worldWidth >= 25.2
        ? (worldWidth - 25.2) / 2
        : clamp(x, worldWidth / 2 - 12.6, 12.6 - worldWidth / 2)
    const elev = zoom ? 0.22 + pitch : 0.112
    const theta = zoom ? -0.54 + yaw : -0.124
    const cy = zoom ? 1.36 : 1.95
    camera.position.set(
      cx + 20 * Math.sin(theta) * Math.cos(elev),
      cy + 20 * Math.sin(elev),
      20 * Math.cos(theta) * Math.cos(elev),
    )
    camera.lookAt(cx, cy, 0)
    const time = elapsed * 0.001
    // At a station only the lightweight steam changes. Submit a new 3D
    // frame on camera motion, travel, resize or context restoration.
    const key = [x, theta, elev, cx].join('/')
    if (key !== lastView) {
      renderer.render(scene, camera)
      lastView = key
    }
    steam.update(time, x, camera)
  }
  function animate(now) {
    frame = 0
    if (!visible || document.hidden || disposed || still()) return
    if (now - last >= 1000 / (now - started < 900 ? 48 : 22)) {
      elapsed += Math.min(90, now - last)
      draw(now)
      last = now
    }
    frame = requestAnimationFrame(animate)
  }
  function resume() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden || disposed) return
    last = performance.now()
    draw(last)
    if (!still()) frame = requestAnimationFrame(animate)
  }
  const view = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting
    resume()
  })
  const size = new ResizeObserver(resize)
  const off = new AbortController()
  const listen = (o, name, f) => o.addEventListener(name, f, { signal: off.signal })
  listen(document, 'visibilitychange', resume)
  listen(reduced, 'change', resume)
  listen(canvas, 'pointerdown', (e) => {
    point = { x: e.clientX, y: e.clientY, yaw, pitch }
    if (zoom) canvas.setPointerCapture(e.pointerId)
  })
  listen(canvas, 'pointermove', (e) => {
    if (!zoom || !point) return
    yaw = clamp(point.yaw + (e.clientX - point.x) * 0.009, -0.87, 1.69)
    pitch = clamp(point.pitch + (e.clientY - point.y) * 0.005, -0.23, 0.59)
    if (still()) draw(performance.now())
  })
  listen(canvas, 'pointercancel', () => (point = null))
  listen(canvas, 'pointerup', (e) => {
    if (point && !zoom && Math.hypot(e.clientX - point.x, e.clientY - point.y) < 10) {
      const x =
        camera.position.x + ((e.clientX - canvas.getBoundingClientRect().left) / width - 0.5) * worldWidth
      onDay(clamp(Math.round(3 - x / 3.6), 0, 6))
    }
    point = null
  })
  listen(canvas, 'webglcontextlost', () => {
    canvas.hidden = true
    host.classList.remove('ready')
    visible = false
    cancelAnimationFrame(frame)
  })
  listen(canvas, 'webglcontextrestored', () => {
    canvas.hidden = false
    host.classList.add('ready')
    lastView = null
    shadowCenter = null
    visible = true
    resume()
  })
  function attach(next) {
    host = next
    host.append(canvas, steam.overlay)
    size.disconnect()
    size.observe(host)
    view.disconnect()
    view.observe(host)
    resize()
  }
  attach(host)
  return {
    attach,
    select(i) {
      if (target === station(i)) return
      started = performance.now()
      previous = engine.position.x
      target = station(i)
      resume()
    },
    closeup(value) {
      if (zoom === value) return
      zoom = value
      pitch = 0
      yaw = 0
      resize()
    },
    destroy() {
      disposed = true
      cancelAnimationFrame(frame)
      off.abort()
      size.disconnect()
      view.disconnect()
      model.dispose()
      steam.dispose()
      reflection.dispose()
      sunlight.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
