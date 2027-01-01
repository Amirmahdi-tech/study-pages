import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
// Two isolated browser profiles against the real running Node server.
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-webgl'],
})
const errors = []
try {
  const guest = async (width, path) => {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.on('pageerror', (e) => errors.push(e))
    p.setDefaultTimeout(5000)
    if (process.env.TEST_HALL_SERVER) {
      await p.addInitScript((url) => {
        const observer = new MutationObserver(() => {
          if (!document.head) return
          observer.disconnect()
          const meta = document.createElement('meta')
          meta.name = 'hall-server'
          meta.content = url
          document.head.append(meta)
        })
        observer.observe(document, { childList: true, subtree: true })
      }, process.env.TEST_HALL_SERVER)
    }
    await p.goto('http://127.0.0.1:3000/' + path + '#hall')
    await p.waitForSelector('.place:enabled')
    return p
  }
  const a = await guest(1280, ''),
    b = await guest(390, 'telegram.html')
  const click = (page, act) => page.click('[data-act="' + act + '"]')
  const seat = async (page, n, alias) => {
    await page.click('.tableIndex [data-id="' + n + '"]')
    await page.click('.place[data-id="' + n + '"]')
    await page.fill('[name=alias]', alias)
    if (n === 2) {
      await page.fill('[name=goal]', 'تمرین خصوصی جبر')
      await page.selectOption('[name=subject]', '2')
    }
    await page.click('dialog .primary')
    await page.waitForSelector('.myPlace')
  }
  const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('darsbarg-v1')))
  await seat(a, 2, 'یلدا')
  await seat(b, 1, 'رضا')
  await a.waitForSelector('.roster button:nth-child(2)')
  await click(a, 'run')
  await b.waitForSelector('.tableIndex .seat-reading[data-id="2"]')
  await b.waitForFunction(() => document.querySelector('.roster').textContent.includes('حل تمرین'))
  assert.equal((await b.locator('body').innerText()).includes('تمرین خصوصی جبر'), false)
  await click(a, 'h-quiet')
  await b.waitForSelector('.roster [data-id="2"] svg[width="13"]')
  await b.click('.roster [data-id="2"]')
  assert.equal(await b.locator('#cheer').count(), 0)
  await click(b, 'close')
  await click(a, 'h-quiet')
  await click(a, 'h-away')
  await b.waitForSelector('.roster [data-return]')
  assert.ok((await state(a)).timer.remaining)
  await a.click('.hallControls [data-act=h-away]')
  await a.waitForSelector('.myPlace')
  await click(a, 'run')
  await a.click('nav [href="#timer"]')
  await click(a, 'run')
  await b.waitForSelector('.tableIndex .seat-pause[data-id="2"]')
  await b.click('.roster [data-id="2"]')
  await b.click('#cheer')
  await a.waitForFunction(() => document.querySelector('#notice').textContent.includes('رضا'))
  await click(a, 'reset')
  await a.click('dialog .primary')
  await a.click('nav [href="#hall"]')
  await click(a, 'settings')
  await a.fill('[name=focus]', '1')
  await a.click('dialog .primary')
  await click(a, 'h-round')
  await a.click('dialog .primary')
  await click(b, 'h-accept')
  await a.waitForFunction(() => document.querySelector('.hallRound').textContent.includes('۲ نفر'))
  await b.waitForSelector('.hallKeys [data-act="run"]', { timeout: 25000 })
  await a.waitForSelector('.tableIndex .seat-reading[data-id="1"]')
  const ta = (await state(a)).timer,
    tb = (await state(b)).timer
  assert.equal(tb.groupMinutes, 1)
  assert.equal((await state(b)).focus, 25)
  assert.ok(Math.abs(ta.end - tb.end) < 1000)
  await click(b, 'h-leave')
  await a.waitForSelector('.roster button:nth-child(2)', { state: 'detached' })
  assert.equal((await state(b)).timer.end, tb.end)
  await click(a, 'h-invite')
  await a.click('#changeHall')
  await a.waitForFunction(() => document.querySelector('#hallLink')?.value.includes('hall/'))
  const hash = new URL(await a.inputValue('#hallLink')).hash
  await click(a, 'close')
  await seat(a, 1, 'یلدا')
  assert.equal(await b.locator('.roster button').count(), 0)
  await b.evaluate((hash) => (location.hash = hash), hash)
  await b.waitForSelector('.roster [data-id="1"]')
  await b.click('nav [href="#plan"]')
  await b.click('nav [href^="#hall/"]')
  await b.waitForSelector('.roster [data-id="1"]')
  await a.close()
  await b.waitForSelector('.roster button', { state: 'detached' })
  await b.waitForFunction(() => JSON.parse(localStorage.getItem('darsbarg-v1')).sessions.length === 1, null, {
    timeout: 65000,
  })
  assert.equal((await state(b)).sessions[0].min, 1)
  assert.equal((await state(b)).sessions[0].title, 'مطالعهٔ گروهی')
  assert.deepEqual(errors, [])
  console.log(
    'Shared attendance, pause, cheers, countdown, isolation, link return, leave, completion and logging passed',
  )
} finally {
  await browser.close()
}
