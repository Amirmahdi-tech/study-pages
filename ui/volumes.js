// Books stand on the XY plane facing +Z. The three layers of the front
// cover share a hinge, so opening it reveals two independent paper faces.
import * as T from './vendor/three.js'

import * as bindery from './bindery.js'
import { boundaries } from './archive.js'
const pi = Math.PI
const leathers = ['#492234', '#713514', '#0e422e', '#142d53', '#741627', '#094a4f', '#8c3a15']
const clamp = (n) => Math.max(0, Math.min(1, n))
const ease = (t) => {
  const n = clamp(t)
  return n * n * (3 - 2 * n)
}
const load = async (file) => {
  const img = new Image()
  img.src = new URL(file, import.meta.url).href
  await img.decode()
  return img
}

function painting(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  draw(ctx)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = 'srgb'
  texture.anisotropy = 4
  return texture
}
// Deterministic mottling avoids a different cover on every visit.
function grain(ctx, width, height, strength) {
  const image = ctx.getImageData(0, 0, width, height)
  let seed = 42
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    const delta = (strength * seed) / 2147483648
    for (let k = 0; k < 3; k++) image.data[i + k] += delta
  }
  ctx.putImageData(image, 0, 0)
}
function paperEdges() {
  return painting(512, 256, (c) => {
    const shade = c.createLinearGradient(0, 0, 0, 256)
    for (const [p, color] of [
      [0, '#372116'],
      [0.08, '#b99665'],
      [0.38, '#d4b787'],
      [0.9, '#917354'],
      [1, '#513119'],
    ])
      shade.addColorStop(p, color)
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 512; i++) {
      c.fillStyle = i % 18 === 0 ? '#361c13aa' : i % 3 === 0 ? '#602b1645' : '#ffe6ac1c'
      c.fillRect(i, 0, 1, 256)
    }
    const side = c.createLinearGradient(0, 0, 512, 0)
    side.addColorStop(0, '#180a03bf')
    side.addColorStop(0.16, '#180a0300')
    side.addColorStop(0.84, '#180a0300')
    side.addColorStop(1, '#180a03bc')
    c.fillStyle = side
    c.fillRect(0, 0, 512, 256)
    grain(c, 512, 256, 12)
  })
}
function wovenSilk() {
  return painting(96, 384, (c) => {
    const gold = c.createLinearGradient(0, 0, 96, 0)
    ;['#77450f', '#fff5b0', '#cb7b13', '#ffc751', '#ffe797', '#c78211', '#fff6a6', '#844610'].forEach(
      (v, i) => gold.addColorStop([0, 0.062, 0.11, 0.28, 0.68, 0.89, 0.935, 1][i], v),
    )
    c.fillStyle = gold
    c.fillRect(0, 0, 96, 384)
    c.fillStyle = '#a753132e'
    for (let y = 0; y < 384; y += 4) c.fillRect(0, y, 96, 1)
    c.save()
    c.translate(48, 278)
    c.scale(1, 0.6)
    c.rotate(Math.PI / 4)
    c.lineWidth = 5
    c.strokeStyle = '#8e490d'
    c.strokeRect(-17, -17, 34, 34)
    c.fillStyle = '#fffad3'
    c.fillRect(-9, -9, 18, 18)
    c.restore()
  })
}
function tooling(c, w, h, margin, metal) {
  c.strokeStyle = metal
  c.lineWidth = 3
  c.strokeRect(margin, margin, w - 2 * margin, h - 2 * margin)
  c.lineWidth = 1.5
  c.strokeRect(margin + 9, margin + 9, w - 2 * margin - 18, h - 2 * margin - 18)
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(i % 2 ? w - margin : margin, i > 1 ? h - margin : margin)
    c.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1)
    c.fillStyle = metal
    for (const a of [0, Math.PI / 2]) {
      c.save()
      if (a) c.transform(0, 1, 1, 0, 0, 0)
      c.beginPath()
      c.moveTo(3, 4)
      c.bezierCurveTo(52, 5, 42, 38, 86, 9)
      c.quadraticCurveTo(38, 54, 3, 4)
      c.fill()
      c.beginPath()
      c.ellipse(45, 31, 7, 3, 0.5, 0, pi * 2)
      c.fill()
      c.restore()
    }
    c.translate(28, 28)
    c.rotate(pi / 4)
    c.fillRect(-7, -7, 14, 14)
    c.restore()
  }
}
function engraving(ctx, label, x, y, size, max) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.direction = 'rtl'
  ctx.font = '800 ' + size + 'px Vazir'
  ctx.fillStyle = '#241004'
  ctx.fillText(label, x + 1, y + 3, max)
  ctx.fillStyle = '#ffe2a1'
  ctx.fillText(label, x, y, max)
}
function binding(art, book) {
  const i = 6 - book.day
  return painting(288, 864, (c) => {
    const start = boundaries[i] + 3
    c.drawImage(art, start, 0, boundaries[i + 1] - start - 3, art.height, 0, 0, 288, 864)
    engraving(c, book.name, 144, 180, 58, 218)
    const tint = c.createLinearGradient(0, 0, 288, 0)
    for (const [n, color] of [
      [0, '#110500e5'],
      [0.14, '#11050025'],
      [0.31, '#ffdc9119'],
      [0.52, '#ffedcb02'],
      [0.84, '#1306063b'],
      [1, '#0e0400ee'],
    ])
      tint.addColorStop(n, color)
    c.fillStyle = tint
    c.fillRect(0, 0, 288, 864)
  })
}
// Each volume has a different plate from the same print series used for
// weekly tickets. Feather the edges into the paper around the illustration.
function illustration(c, atlas, index) {
  const paper = document.createElement('canvas')
  paper.width = 560
  paper.height = 280
  const p = paper.getContext('2d')
  const w = atlas.width / 2,
    h = atlas.height / 4
  p.drawImage(atlas, (index % 2) * w + 2, Math.floor(index / 2) * h + 2, w - 4, h - 4, 0, 0, 560, 280)
  p.scale(2, 1)
  const fade = p.createRadialGradient(140, 140, 61, 140, 140, 149)
  fade.addColorStop(0, '#000')
  fade.addColorStop(0.55, '#000000eb')
  fade.addColorStop(0.88, '#00000056')
  fade.addColorStop(1, '#00000000')
  p.globalCompositeOperation = 'destination-in'
  p.fillStyle = fade
  p.fillRect(0, 0, 280, 280)
  c.save()
  c.globalCompositeOperation = 'multiply'
  c.globalAlpha = 0.87
  c.drawImage(paper, 72, 319)
  c.restore()
}
function folio(book, atlas, right) {
  return painting(704, 960, (c) => {
    const paper = c.createLinearGradient(0, 0, 704, 0)
    const stops = right
      ? ['#b3976c', '#eddabb', '#fff2d7', '#f7e2be']
      : ['#f6e5c1', '#fff2db', '#eddabc', '#b3976c']
    ;[0, 0.1, 0.9, 1].forEach((n, i) => paper.addColorStop(n, stops[i]))
    c.fillStyle = paper
    c.fillRect(0, 0, 704, 960)
    grain(c, 704, 960, 5)
    tooling(c, 704, 960, 35, '#af8c55')
    c.strokeStyle = '#bb9c6b'
    c.lineWidth = 2.8
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.direction = 'rtl'
    const text = (value, y, size, color = '#213346') => {
      c.font = '720 ' + size + 'px Vazir'
      c.fillStyle = color
      c.fillText(value, 352, y, 534)
    }
    if (right) {
      c.font = '84px Journal, Vazir'
      c.fillStyle = '#19365a'
      // Nastaliq ascenders vary considerably between weekdays.
      const bounds = c.measureText(book.name)
      const inkCenter = (bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2
      c.fillText(book.name, 352, 153 + (inkCenter || 0), 500)
      text(book.date, 267, 52, '#7e4226')
      illustration(c, atlas, book.illustration)
      text(book.amount, 674, 65)
      c.fillStyle = '#c5ad88'
      c.fillRect(114, 765, 476, 12)
      c.fillStyle = '#24665a'
      c.fillRect(590 - 476 * book.percent, 765, 476 * book.percent, 12)
      text(book.target, 842, 50, '#694127')
    } else {
      text(book.heading, 145, 62)
      if (book.summary) text(book.summary, 233, 49, '#7e4226')
      book.entries.forEach(([title, amount], i) => {
        const y = (book.summary ? 334 : 272) + 154 * i
        text(title.length > 24 ? title.slice(0, 23) + '…' : title, y, 59)
        text(amount, y + 68, 50, '#8a4823')
        c.beginPath()
        c.moveTo(104, y + 101)
        c.lineTo(600, y + 101)
        c.stroke()
      })
      if (!book.entries.length) text(book.missing, 475, 54)
      // Small ink histogram keeps the selected day's position visible while open.
      book.levels.forEach((fraction, i) => {
        const height = 10 + 88 * fraction
        c.fillStyle = i === book.day ? '#9a4520' : '#607f73'
        c.fillRect(539 - 70 * i, 874 - height, 46, height)
      })
    }
  })
}
function jacket(book, art) {
  return painting(512, 768, (c) => {
    const leather = c.createRadialGradient(196, 311, 35, 256, 403, 495)
    leather.addColorStop(0, leathers[6 - book.day])
    leather.addColorStop(1, '#190f09')
    c.fillStyle = leather
    c.fillRect(0, 0, 512, 768)
    grain(c, 512, 768, 14)
    tooling(c, 512, 768, 21, '#dba457')
    c.strokeStyle = '#b67e3b'
    c.lineWidth = 3
    c.strokeRect(123, 188, 266, 403)
    engraving(c, book.name, 256, 115, 66, 380)
    const i = 6 - book.day
    c.drawImage(art, boundaries[i] + 2, 260, boundaries[i + 1] - boundaries[i] - 4, 443, 132, 198, 248, 381)
    engraving(c, book.amount, 256, 665, 46, 380)
  })
}
export async function mountVolumes(host, books, active, quiet) {
  const [art, atlas] = await Promise.all([
    load('bindings.webp'),
    load('postcards.webp'),
    document.fonts.ready,
    document.fonts.load('84px Journal', 'سه‌شنبه').catch(() => {}),
  ])
  if (!host.isConnected) return
  const canvas = document.createElement('canvas')
  // A 2x framebuffer already smooths small shelves. On narrow displays
  // extra multisampling can leave hairlines where the curled sheets overlap.
  const antialias = host.clientWidth > 720
  const gl = canvas.getContext('webgl2', { alpha: true, antialias, powerPreference: 'low-power' })
  if (!gl) return
  const engine = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias })
  const camera = new T.OrthographicCamera(-6, 6, 2, -2, 0.1, 60)
  const scene = new T.Scene()
  const resources = new Set()
  function keep(obj) {
    resources.add(obj)
    return obj
  }
  const box = keep(new T.BoxGeometry(1, 1, 1))
  const back = keep(bindery.roundedBack())
  const board = keep(bindery.board())
  const block = keep(bindery.signatures())
  const band = keep(bindery.headband())
  const ribbon = keep(bindery.bookmark())
  const verso = keep(bindery.leaf(false))
  const recto = keep(bindery.leaf(true))
  const cover = keep(new T.PlaneGeometry(1, 1))
  const stock = keep(paperEdges())
  const contact = keep(
    painting(192, 128, (c) => {
      const g = c.createRadialGradient(96, 64, 5, 96, 64, 91)
      g.addColorStop(0, '#080300')
      g.addColorStop(0.55, '#140701d8')
      g.addColorStop(1, '#0f060000')
      c.fillStyle = g
      c.fillRect(0, 0, 192, 128)
    }),
  )
  const material = (color, map, roughness = 0.78) =>
    keep(new T.MeshStandardMaterial({ color, map: map || null, roughness }))
  const paper = material('#eadac9', stock)
  const silk = material('#e4c987', keep(wovenSilk()), 0.51)
  silk.side = T.DoubleSide
  const thread = material(
    '#fff0ca',
    keep(
      painting(256, 32, (c) => {
        c.fillStyle = '#7c231e'
        c.fillRect(0, 0, 256, 32)
        c.fillStyle = '#edc378'
        for (let x = 0; x < 256; x += 16) c.fillRect(x, 0, 8, 32)
      }),
    ),
  )
  const shade = keep(new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false }))
  const dim = keep(
    new T.MeshBasicMaterial({ color: 0x080503, transparent: true, opacity: 0, depthWrite: false }),
  )
  function add(parent, mat, w, h, d, x, y, z, shape = box) {
    const piece = new T.Mesh(shape, mat)
    piece.scale.set(w, h, d)
    piece.position.set(x, y, z)
    parent.add(piece)
    return piece
  }
  const piece = (parent, mat, shape, x, y, z) => add(parent, mat, 1, 1, 1, x, y, z, shape)
  const backdrop = add(scene, dim, 14, 7, 0.01, 0, 1, 1.1, cover)
  const liftShade = keep(
    new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: 0 }),
  )
  const drop = add(scene, liftShade, 7, 5, 1, 0, 1.27, 1.15, cover)
  backdrop.renderOrder = -1
  // Reuse just two paper textures. Printing fourteen pages up front would
  // allocate tens of megabytes even when no volume is ever opened.
  const pages = [true, false].map(() => keep(new T.MeshBasicMaterial()))
  // Slivers of the leaves underneath catch the light at the edges.
  const underSheets = ['#d0b890', '#886b4b', '#e9cf9c', '#a88053'].map((color) =>
    keep(new T.MeshBasicMaterial({ color })),
  )
  let printed
  function printSpread(book) {
    if (book === printed) return
    printed = book
    pages.forEach((mat, i) => {
      mat.map?.dispose()
      mat.map = folio(book, atlas, i === 0)
      mat.needsUpdate = true
    })
  }
  const volumes = books.map((b, i) => {
    const root = new T.Group()
    scene.add(root)
    const leather = material(leathers[6 - i])
    const spine = material('#ffffff', keep(binding(art, b)), 0.54)
    spine.bumpMap = spine.map
    spine.bumpScale = 0.028
    const front = material('#fbf0e4', keep(jacket(b, art)), 0.66)
    const hinge = new T.Group()
    root.add(hinge)
    hinge.position.set(-0.398, 0, -0.1)

    piece(root, paper, block, 0, 0.5, -1.14)
    piece(root, leather, board, 0.398, 0.5, -1.15)
    add(root, leather, 0.819, 0.98, 0.2, 0, 0.5, -0.058)
    piece(root, spine, back, 0, 0, 0)
    piece(root, thread, band, 0, 0, 0)
    piece(hinge, leather, board, 0, 0.5, -1.05)
    add(hinge, front, 2.036, 0.975, 1, -0.034, 0.5, -1.05, cover).rotation.y = -pi / 2
    add(root, front, 2.036, 0.975, 1, 0.432, 0.5, -1.15, cover).rotation.y = pi / 2
    const inside = piece(hinge, pages[0], recto, 0.037, 0.5, -1.008)
    inside.rotation.y = pi / 2
    const page = piece(root, pages[1], verso, -0.373, 0.5, -1.108)
    page.rotation.y = -pi / 2
    const stack = underSheets.flatMap((mat, i) => {
      const offset = 0.009 * (i + 1)
      const a = piece(hinge, mat, recto, 0.037 - offset * 0.67, 0.5, -1.008 - offset)
      const b = piece(root, mat, verso, -0.373 + offset * 0.67, 0.5, -1.108 - offset)
      a.rotation.y = pi / 2
      b.rotation.y = -pi / 2
      for (const leaf of [a, b]) {
        leaf.scale.y = 1 + offset * 0.64
        leaf.scale.z = 1 - offset * 7
      }
      return [a, b]
    })
    if (b.met) piece(root, silk, ribbon, 0, 0, 0)
    const shadow = add(scene, shade, 1.85, 1.35, 0.001, 0, 0.018, 0.75)
    shadow.rotation.x = -pi / 2
    return { root, hinge, spine, shadow, inside, page, stack, chosen: i === active ? 1 : 0 }
  })
  const sun = new T.DirectionalLight(0xffebd2, 2.35)
  sun.position.set(-4, 6, 6)
  const lamp = new T.DirectionalLight(0xffd998, 1.2)
  lamp.position.set(3, 6, -3)
  scene.add(sun, lamp, new T.HemisphereLight(0xfff8e8, 0xffe8ce, 1.85))
  const glint = new T.DirectionalLight(0xffefcc, 1.1)
  glint.position.set(-4, 1, 3)
  scene.add(glint)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let slow = false
  let selected = active,
    requested = active,
    hover = -1,
    opening = false,
    phase = 0,
    frame = 0,
    last = 0,
    disposed = false,
    rotation = 0,
    angle = 0
  function paint(now) {
    if (disposed) return
    const snap = quiet || motion.matches || !last
    const dt = Math.max(1, Math.min(125, now - last))
    last = now
    let moving = false
    const approach = (n, value) => {
      if (snap || Math.abs(value - n) < 0.001) return value
      moving = true
      return n + (value - n) * (1 - Math.exp(-dt / 115))
    }
    // Finish closing the old volume before pulling another one off the shelf.
    const unfold = opening && selected === requested
    phase = snap ? +opening : clamp(phase + ((unfold ? 1 : -1) * dt) / 940)
    if (snap || !phase) selected = requested
    if (phase !== +opening || selected !== requested) moving = true
    const turn = ease((phase - 0.22) / 0.43),
      spread = ease((phase - 0.49) / 0.51),
      lift = ease(phase / 0.39)
    if (phase) printSpread(books[selected])
    rotation = approach(rotation, opening ? 0 : angle)
    camera.position.set(rotation, 2.59, 15)
    camera.lookAt(0, 1.31, 0)
    backdrop.material.opacity = 0.74 * turn
    glint.position.x = -4 + rotation * 3 + turn * 5
    liftShade.opacity = turn * 0.98
    drop.position.x = -0.82 * turn * (1 - spread)
    drop.scale.x = 5 + 3 * spread
    volumes.forEach(({ root, hinge, spine, shadow, inside, page }, i) => {
      const v = volumes[i],
        b = books[i],
        main = i === selected
      v.chosen = approach(v.chosen, main ? 1 : hover === i ? 0.46 : 0)
      const choose = v.chosen
      const pull = main ? lift : 0
      const show = main ? turn : 0
      const open = main ? spread : 0
      const x = (3 - i) * 0.932 + Math.sign(selected - i) * (0.15 - 0.095 * turn)
      const y = b.height
      const z = 0.6 + 0.82 * choose + 1.99 * pull - 0.15 * (turn - show)
      root.position.set(
        x * (1 - show) - 0.98 * show * (1 - open) + 0.1 * open,
        0.044 + 0.032 * choose + 0.025 * show,
        z,
      )
      const width = [1.04, 0.964, 1.035, 1, 0.923, 1.006, 1.028][i]
      root.scale.set(width + (1 - width) * show, y + (3.24 - y) * show, 1 + 0.21 * show)
      root.rotation.y = (1 - show) * (0.17 * choose + 0.009 * (3 - i)) + (show * pi) / 2
      root.rotation.x = -0.028 * choose * (1 - show) - 0.105 * show
      root.rotation.z = [-0.014, 0.005, 0.013, -0.018, 0.015, -0.013, 0.009][i] * (1 - show)
      hinge.rotation.y = open * pi
      inside.visible = page.visible = open > 0
      for (const sheet of v.stack) sheet.visible = open > 0
      shadow.position.set(root.position.x, 0.014, z - 0.29)
      spine.color.setScalar((b.future ? 0.53 : b.value ? 0.91 : 0.7) + 0.25 * choose)
    })
    // On slow GPUs, draw motion at screen resolution. Render the still
    // frame at print resolution so the small Persian type stays sharp.
    slow = moving && (slow || dt > 60)
    const ratio = slow ? 1 : Math.min(2, 2600 / host.clientWidth)
    if (engine.getPixelRatio() !== ratio) engine.setPixelRatio(ratio)
    engine.render(scene, camera)
    frame = moving ? requestAnimationFrame(paint) : 0
  }
  function request() {
    if (disposed || frame) return
    last = performance.now()
    frame = requestAnimationFrame(paint)
  }
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return
    engine.setPixelRatio(Math.min(2, 2600 / host.clientWidth))
    engine.setSize(host.clientWidth, host.clientHeight, false)
    request()
  }
  canvas.addEventListener('webglcontextlost', () => host.parentElement?.classList.remove('rendered'))
  canvas.addEventListener('webglcontextrestored', () => {
    host.parentElement?.classList.add('rendered')
    request()
  })
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  host.append(canvas)
  resize()
  cancelAnimationFrame(frame)
  paint(performance.now())
  host.parentElement.classList.add('rendered')
  return {
    select(i) {
      requested = i
      request()
    },
    turn(value) {
      opening = value
      request()
    },
    hover(i, shift) {
      if (quiet || motion.matches) return
      hover = i
      angle = shift
      request()
    },
    dispose() {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      pages.forEach((mat) => mat.map?.dispose())
      resources.forEach((obj) => obj.dispose())
      engine.dispose()
      engine.forceContextLoss()
      canvas.remove()
    },
  }
}
