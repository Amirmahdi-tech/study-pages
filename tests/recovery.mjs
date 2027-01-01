import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
try {
  for (const width of [390, 1280]) {
    const p = await browser.newPage({ viewport: { width, height: 940 }, reducedMotion: 'reduce' })
    const errors = []
    p.on('pageerror', (e) => errors.push(e))
    p.setDefaultTimeout(14000)
    const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('darsbarg-v1')))
    await p.clock.install({ time: new Date('2026-03-21T06:30Z') })
    await p.goto('http://127.0.0.1:3000/' + (width === 390 ? 'telegram.html' : '') + '#plan')
    await p.waitForSelector('.schedule')
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('darsbarg-v1'))
      s.tasks = [
        { id: 1, day: '2026-03-20', start: '14:00', min: 40, priority: 1, title: 'تمرین گراف' },
        { id: 2, day: '2026-03-21', start: '08:00', min: 35, title: 'مرور فصل دوم' },
        { id: 3, day: '2026-03-21', start: '16:00', min: 45, title: 'پروژهٔ جبر' },
      ]
      s.sessions = [16, 17, 18, 19, 20].map((d, i) => ({
        title: 'مبانی ریاضی',
        end: Date.parse('2026-03-' + d + 'T11:15:00Z'),
        min: 35 + i,
      }))
      s.log = Object.fromEntries(s.sessions.map((e) => [new Date(e.end).toISOString().slice(0, 10), e.min]))
      localStorage.setItem('darsbarg-v1', JSON.stringify(s))
    })
    await p.reload()
    const original = await state()
    await p.click('[data-act=rescue]')
    assert.equal(await p.locator('.rescueItem').count(), 2)
    assert.match(await p.locator('.rescueItem output').first().textContent(), /طلایی/)
    await p.uncheck('input[name=move][value="2"]')
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/rescue' + width + '.png' })
    await p.keyboard.press('Escape')
    assert.deepEqual((await state()).tasks, original.tasks)
    await p.click('[data-act=rescue]')
    await p.uncheck('input[name=move][value="2"]')
    await p.click('dialog .primary')
    const changed = (await state()).tasks
    assert.equal(changed[0].day, '2026-03-21')
    assert.equal(changed[0].start, '14:00')
    assert.deepEqual(changed.slice(1), original.tasks.slice(1))
    await p.click('nav a[href="#stats"]')
    await p.waitForSelector('.rhythm')
    assert.match(await p.innerText('.rhythm strong'), /۱۴:۰۰/)
    await p.click('[data-act=reservePeak]')
    assert.equal(await p.inputValue('[name=start]'), '14:50')
    await p.keyboard.press('Escape')
    assert.deepEqual((await state()).tasks, changed)
    assert.deepEqual(errors, [])
    await p.close()
    console.log('Rescue selection, cancellation, golden hour and free slot passed at', width)
  }
} finally {
  await browser.close()
}
