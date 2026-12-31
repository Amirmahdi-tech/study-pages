// Run with playwright-core against the local server. No external service or bot calls.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const w of [390, 1280]) {
    const p = await browser.newPage({
      viewport: { width: w, height: 840 },
      hasTouch: w === 390,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e))
    p.setDefaultTimeout(18000)
    const shot = async (label) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + label + w + '.png' })
    }
    await p.clock.setFixedTime(new Date('2026-03-21T06:30:00Z'))
    await p.goto('http://127.0.0.1:3000/' + (w === 390 ? 'telegram.html' : '') + '#home')
    await p.waitForSelector('.voyage')
    const webgl = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
    if (webgl) {
      await p.waitForSelector('.aerostat.flying canvas')
      await p.click('.aerostat button')
      await p.waitForSelector('.inspectHull')
      assert.match(await p.innerText('.lampLog'), /۰ پنجره/)
      await p.click('.rudder button:last-child')
      await p.waitForTimeout(300)
      await shot('hull')
      await p.keyboard.press('Escape')
      assert.equal(await p.locator('.inspectHull').count(), 0)
    }
    await p.click('.voyageActions [data-act=startTask]')
    await p.waitForSelector('.focusDesk')
    await p.click('nav a[href="#home"]')
    await p.waitForSelector('.voyageActions [href="#timer"]')
    await p.click('.bearings [data-act=openWindow]')
    assert.equal(await p.inputValue('[name=start]'), '10:35')
    await p.keyboard.press('Escape')
    await p.click('.bearings a[href="#stats"]')
    await p.waitForSelector('.timeWheel')
    await shot('dial')
    await p.locator('.timeWheel').press('Home')
    assert.equal(await p.getAttribute('.timeWheel', 'aria-valuenow'), '0')
    await p.click('[data-act=earlierHour]')
    assert.equal(await p.getAttribute('.timeWheel', 'aria-valuenow'), '23')
    const dial = await p.locator('.timeWheel').boundingBox()
    await p.mouse.click(dial.x + dial.width * 0.505, dial.y + 20)
    assert.equal(await p.getAttribute('.timeWheel', 'aria-valuenow'), '12')
    await p.locator('.timeWheel').press('ArrowRight')
    assert.equal(await p.getAttribute('.timeWheel', 'aria-valuenow'), '13')
    await p.click('[data-act=profile]')
    await p.waitForSelector('.options')
    const goal = p.locator('.options [data-act=goal]')
    await goal.hover()
    assert.ok(await goal.evaluate((el) => parseInt(getComputedStyle(el).borderRadius) >= 12))
    await shot('profileHover')
    await p.click('.agentSettings')
    await p.waitForSelector('.verdict[data-mode=deny]')
    const draft = p.locator('.scope input')
    assert.equal(await draft.count(), 4)
    await draft.first().check()
    assert.equal(await p.getAttribute('.verdict', 'data-mode'), 'read')
    await draft.last().check()
    assert.equal(await p.getAttribute('.verdict', 'data-mode'), 'ask')
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=exportAccess]')])
    const exported = JSON.parse(await readFile(await download.path(), 'utf8'))
    assert.deepEqual(exported, {
      format: 'darsbarg-access-draft-1',
      preview: true,
      permissions: { availability: 'read', schedule: 'deny', totals: 'deny', proposal: 'ask' },
    })
    await p.reload()
    await p.waitForSelector('.verdict[data-mode=read]')
    assert.equal(await p.locator('.permitted').count(), 2)
    await p.click('[data-act=clearAccess]')
    assert.equal(await p.locator('.permitted').count(), 0)
    assert.deepEqual(errors, [])
    console.log(w, 'WebGL', webgl, 'Home, live session, free slot, dial, hover and permission draft passed')
    await p.close()
  }
} finally {
  await browser.close()
}
