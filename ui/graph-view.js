// Bind the same viewport controls to each of the embedded Three.js scenes.
window.attachGraphView = (scene, camera, controls, renderer) => {
  const stage = document.getElementById('scene')
  const toolbar = document.createElement('div')
  toolbar.className = 'camera-tools'
  toolbar.setAttribute('role', 'group')
  toolbar.setAttribute('aria-label', 'نمای گراف')
  stage.append(toolbar)
  scene.background.set(0x101e36)
  if (scene.fog) scene.fog.color.copy(scene.background)

  function button(label, path, fn) {
    const el = document.createElement('button')
    el.title = label
    el.setAttribute('aria-label', label)
    el.innerHTML = `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" width="19" height="19" aria-hidden="true"><path d="${path}"/></svg>`
    el.addEventListener('click', fn)
    toolbar.append(el)
  }
  function zoom(scale) {
    const offset = camera.position.clone().sub(controls.target)
    offset.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, offset.length() * scale)))
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }
  button('بزرگ‌نمایی', 'M4 12H20M12 4V20', () => zoom(0.8))
  button('کوچک‌نمایی', 'M4 12H20', () => zoom(1.25))
  button('نمای اولیه', 'M3 4V10H9M3 10A9 9 0 1 1 4 16', () => {
    controls.reset()
    frame()
  })
  function frame() {
    const w = stage.clientWidth,
      h = stage.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.zoom = Math.min(1.38, camera.aspect * 1.15)
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  }
  frame()
  new ResizeObserver(frame).observe(stage)
}
