// Test the deployed project subpath. Without PAGES_URL map only that URL to
// our local server; no network is needed outside localhost.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
try {
  for (const mobile of [false, true]) {
    const base = process.env.PAGES_URL || 'https://darsbarg-test.github.io/study-pages/'
    const p = await browser.newPage({
      viewport: { width: mobile ? 390 : 1280, height: 940 },
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('websocket', (s) => errors.push(s.url()))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    if (!process.env.PAGES_URL)
      await p.route('**/*', async (route) => {
        const url = route.request().url()
        if (!url.startsWith(base)) {
          errors.push(url)
          return route.abort()
        }
        const response = await p.request.get('http://127.0.0.1:3000/' + url.slice(base.length))
        await route.fulfill({ response })
      })
    const act = (id) =>
      p
        .locator('[data-act="' + id + '"]')
        .first()
        .click()
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('darsbarg-v1')))
    await p.clock.install()
    await p.goto(base + (mobile ? 'telegram.html' : '') + '#home')
    await p.waitForSelector('.skyPort')
    if (process.env.PAGES_URL) await p.evaluate(() => (location.hash = 'hall/solo'))
    else await p.click('nav a[href="#hall"]')
    await p.waitForSelector('.place:enabled')
    assert.match(await p.innerText('#hallStatus'), /شخصی/)
    assert.equal(await p.locator('[data-act=h-invite]').count(), 0)
    await act('h-near')
    await p.click('.tableIndex [data-id="2"]')
    await p.click('.place[data-id="2"]')
    await p.fill('[name=goal]', 'مرور جبر')
    await p.click('dialog .primary')
    await p.waitForSelector('.myPlace')
    assert.equal(await p.locator('[data-act=h-round],[data-act=h-quiet]').count(), 0)
    await p.click('.hallKeys [data-act=run]')
    await p.waitForSelector('.place.seat-reading')
    assert.equal((await state()).timer.studyGoal, 'مرور جبر')
    await act('h-away')
    assert.ok((await state()).timer.remaining)
    await p.clock.fastForward(301000)
    await p.click('.hallKeys [data-act=run]')
    await p.clock.fastForward((await state()).focus * 60000 + 2000)
    await p.waitForSelector('.reviewSlip')
    assert.equal((await state()).sessions.length, 1)
    await act('h-finished')
    await act('h-leave')
    await p.waitForSelector('.lamps .still-empty')
    assert.deepEqual(errors, [])
    console.log(
      'Static home, personal desk, timed break, resume, finish and log passed',
      mobile ? 'mini' : 'web',
    )
    await p.close()
  }
} finally {
  await browser.close()
}
