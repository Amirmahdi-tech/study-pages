import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

// Native window sizes depend on the desktop. Verify two distinguishable
// heights, not a hardcoded pixel count. Use a separate context per trial.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  for (const fallback of [false, true]) {
    const p = await browser.newPage({ viewport: null })
    const errors = []
    p.on('pageerror', (error) => errors.push(error))
    if (fallback)
      await p.addInitScript(() =>
        Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }),
      )
    const data = () => p.evaluate(() => JSON.parse(localStorage.getItem('darsbarg-v1')))
    await p.clock.install({ time: new Date('2026-03-21T04:00:00Z') })
    await p.goto('http://127.0.0.1:3000/#timer')
    const native = await p.evaluate(() => !!window.documentPictureInPicture)
    await p.click('[data-act=run]')
    const deadline = (await data()).timer.end
    const [w] = await Promise.all([
      p.context().waitForEvent('page', { timeout: 7000 }),
      p.click('[data-act=popClock]'),
    ])
    w.on('pageerror', (error) => errors.push(error))
    w.setDefaultTimeout(6000)
    await w.waitForSelector('footer [data-cmd=size]')
    assert.equal(await p.evaluate(() => !!window.documentPictureInPicture?.window), native)
    const initial = await w.evaluate(() => innerHeight)
    await w.click('[data-cmd=size]')
    if (native) await w.waitForFunction((h) => innerHeight !== h, initial)
    await w.click('[data-cmd=next]')
    assert.equal(await w.locator('.room1').count(), 1)
    assert.equal((await data()).timer.end, deadline)
    await w.click('[data-cmd=run]')
    assert.ok((await data()).timer.remaining)
    const paused = await w.textContent('time')
    await p.clock.fastForward('00:01:00')
    assert.equal(await p.textContent('.instrument time'), paused)
    await w.click('[data-cmd=run]')
    await p.clock.fastForward('00:25:01')
    await w.waitForFunction(() => document.querySelector('time').textContent === '00:00')
    assert.equal((await data()).sessions.length, 1)
    assert.equal((await data()).timer, null)
    await w.click('[data-cmd=close]')
    await p.waitForSelector('[data-act=popClock][aria-pressed=false]')
    assert.deepEqual(errors, [])
    console.log(native ? 'Native companion passed' : 'Popup companion passed')
    await p.close()
  }
} finally {
  await browser.close()
}
