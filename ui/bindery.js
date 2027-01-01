// The local Y coordinate goes from the foot (0) to the head (1). Only
// the Y axis is scaled by study time. +Z faces the reader on the shelf.
import * as T from './vendor/three.js'

function surface(columns, rows, point) {
  const geo = new T.PlaneGeometry(1, 1, columns, rows)
  const { position, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i)
    position.setXYZ(i, ...point(u, v))
  }
  geo.computeVertexNormals()
  return geo
}

// A leather wrap with rolled caps, rounded shoulders and raised sewing
// stations. Heights correspond to the goldwork in the binding atlas.
export function roundedBack() {
  const bands = [0.012, 0.118, 0.29, 0.855, 0.984]
  return surface(32, 128, (s, t) => {
    const u = 2 * s - 1
    const end = Math.max(0, 1 - Math.min(t, 1 - t) / 0.023)
    const corner = Math.pow(u, 8)
    const roll = bands.reduce((z, h) => z + 0.035 * Math.exp(-(((t - h) / 0.009) ** 2)), 0)
    return [
      0.429 * (1.13 * u - 0.13 * u ** 5) * (1 - 0.055 * end ** 2) + 0.34 * u * roll,
      1 - t + (0.5 - t) * (0.009 * (1 - u * u) - 0.02 * corner * end),
      0.194 - 0.11 * u * u - 0.137 * corner - 0.055 * end ** 2 + roll,
    ]
  })
}

// Fillet each edge in world units before applying the volume's scale.
export function board() {
  const geo = new T.BoxGeometry(0.066, 1, 2.105, 6, 12, 16)
  const p = geo.attributes.position
  const v = new T.Vector3(),
    core = new T.Vector3()
  const extent = new T.Vector3(0.013, 0.492, 1.024)
  const lo = extent.clone().negate()
  const fillet = new T.Vector3(0.02, 0.008, 0.0285)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    core.copy(v).clamp(lo, extent)
    v.sub(core).normalize().multiply(fillet).add(core)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

// Folded paper signatures. The fore-edge is hollowed, and the paper
// sits just below the leather boards, with a sewn band near the spine.
export function signatures() {
  const geo = new T.BoxGeometry(0.734, 0.956, 1.98, 86, 1, 5)
  const { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      u = x / 0.367,
      v = p.getZ(i) / 1.98 + 0.5
    const gathering = Math.sin(39 * u) * 0.002 + Math.sin(85 * u) * 0.001
    p.setY(i, p.getY(i) * (1 + gathering - 0.006 * (1 - u * u)))
    p.setZ(i, p.getZ(i) + 0.064 * (1 - u * u) + gathering * 2)
    // On the fore-edge show the paper grain, not the dark gutter at v=0.
    const foreEdge = geo.attributes.normal.getZ(i) < -0.9
    uv.setXY(i, 0.5 + u / 2, foreEdge ? 0.5 + p.getY(i) * 0.56 : v)
  }
  geo.computeVertexNormals()
  return geo
}

export function headband() {
  return surface(36, 5, (s, t) => {
    const u = 2 * s - 1
    return [0.372 * u, 0.975 + 0.012 * Math.sin(Math.PI * t), -0.147 + 0.072 * (1 - u * u) + t * 0.105]
  })
}

// The marker comes out between leaves and hangs over the upper band.
// A narrow V is cut into the woven end rather than painted over the cover.
export function bookmark() {
  return surface(14, 32, (s, t) => {
    const u = 2 * s - 1
    const bend = Math.min(1, t * 2)
    const tail = Math.max(0, t * 2 - 1)
    const cut = (1 - Math.abs(u)) * Math.max(0, tail - 0.72)
    return [
      0.218 + 0.072 * u + 0.022 * tail,
      1.012 + 0.012 * Math.sin(bend * Math.PI) - 0.17 * tail + 0.116 * cut,
      -0.218 + 0.47 * Math.sin(bend * Math.PI * 0.5) + 0.011 * Math.sin(tail * 5) - 0.012 * u * u,
    ]
  })
}

// Paper rises away from the gutter and curls down at the fore-edge.
// Mirror the deformation, not the UVs, to keep Persian lettering readable.
export function leaf(right) {
  return surface(48, 12, (s, t) => {
    const u = right ? s : 1 - s
    const curl = 0.076 * Math.sin(Math.PI * u ** 0.54) + 0.029 * (1 - Math.exp(-u * 16))
    const tip = Math.pow(u, 7) * Math.pow(t, 6)
    return [
      2.015 * (s - 0.5),
      (0.5 - t) * (0.955 + 0.011 * Math.sin(Math.PI * u)) + 0.01 * tip,
      curl + 0.047 * tip,
    ]
  })
}
