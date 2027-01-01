// Only combine rigid, opaque siblings. Leave the controls (hinges, lights,
// propeller pivots and anything with a replaceable material) independent.
import { InstancedMesh } from './vendor/three.js'

export function batchParts(parent, exclude = new Set()) {
  const groups = new Map()
  for (const part of parent.children) {
    if (!part.isMesh || part.isInstancedMesh || part.material.transparent || exclude.has(part)) continue
    const key = [part.geometry.id, part.material.id, part.castShadow, part.receiveShadow].join(':')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(part)
  }
  const batches = []
  for (const list of groups.values()) {
    if (list.length < 2) continue
    const first = list[0]
    const batch = new InstancedMesh(first.geometry, first.material, list.length)
    batch.castShadow = first.castShadow
    batch.receiveShadow = first.receiveShadow
    list.forEach((o, i) => {
      o.updateMatrix()
      batch.setMatrixAt(i, o.matrix)
      parent.remove(o)
    })
    parent.add(batch)
    batches.push(batch)
  }
  return batches
}
