// Use a fresh invitation on the local server. The desktop and Mini App
// exercise the real WebGL path, the loss of the context and the fallback.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const width of [1280, 390]) {
    const mobile = width === 390
    const p = await browser.newPage({
      viewport: { width, height: 910 },
      hasTouch: mobile,
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(45000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e))
    p.on('response', (r) => {
      if (r.status() >= 400 && r.url().includes('/ui/')) errors.push(r.url())
    })
    const click = (act) => p.click('[data-act="' + act + '"]')
    const select = (n) => p.click('.tableIndex [data-id="' + n + '"]')
    const seats = () => p.locator('.place').evaluateAll((places) => places.map((b) => +b.dataset.id))
    await p.goto(
      'http://127.0.0.1:3000/' + (mobile ? 'telegram.html' : '') + '#hall/' + randomBytes(16).toString('hex'),
    )
    await p.waitForSelector('.hallWindow.view3')
    await p.waitForSelector('.place:enabled')
    await p.waitForFunction(() => document.querySelector('.lamps canvas')?.width > 300)
    const scene = p.locator('.lamps canvas')
    const overviewHeight = await scene.evaluate((c) => c.clientHeight)
    assert.deepEqual(await seats(), mobile ? [1] : [1, 2, 3])
    await click('h-near')
    await select(8)
    assert.deepEqual(await seats(), [8])
    assert.ok((await scene.evaluate((c) => c.clientHeight)) > overviewHeight)
    await click('h-atmosphere')
    assert.equal(await p.locator('.windowChoices button').count(), 5)
    await p.click('[data-act=h-window][data-id="4"]')
    await p.click('#ambienceDone')
    await p.waitForSelector('.closeDesk .hallWindow.view4')
    await p.waitForSelector('.lamps canvas')
    await p.keyboard.press('Escape')
    assert.deepEqual(await seats(), mobile ? [8] : [7, 8, 9])
    assert.equal(await p.getAttribute('.closeDeskToggle', 'aria-pressed'), 'false')
    await p.click('.place[data-id="8"]')
    await p.click('dialog .primary')
    await p.waitForSelector('.myPlace')
    await click('h-near')
    await p.click('.hallKeys [data-act="run"]')
    await p.waitForSelector('.place.seat-reading[data-id="8"]')
    await scene.evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await p.waitForSelector('.closeDesk .lamps i.still-reading')
    await select(12)
    await p.waitForSelector('.closeDesk .lamps i.still-empty')
    assert.deepEqual(await seats(), [12])
    await click('h-near')
    assert.deepEqual(await seats(), mobile ? [12] : [10, 11, 12])
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    assert.deepEqual(errors, [])
    await p.close()
    console.log('Hall camera, lighting, seating, timer and WebGL fallback passed at', width)
  }
} finally {
  await browser.close()
}
