import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-webgl'],
})
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: { width: mobile ? 360 : 1280, height: 920 },
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(14000)
    const base = process.env.PAGES_URL || 'http://127.0.0.1:3000/'
    if (!process.env.PAGES_URL)
      await page.route('**/ui/mcp.js*', async (route) => {
        const r = await route.fetch()
        await route.fulfill({
          response: r,
          body: (await r.text()).replace(
            'https://darsbarg-mcp.amirmahdi-farjadi.workers.dev',
            'http://127.0.0.1:8790',
          ),
        })
      })
    await page.goto(base + (mobile ? 'telegram.html' : '') + '#agents')
    await page.waitForSelector('#issueLink')
    await page.fill('#agentName', 'آزمون')
    await page.check('[name=proposal]')
    await page.check('[name=schedule]')
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + '/agents' + (mobile ? 'phone' : 'web') + '.png',
        fullPage: true,
      })
    await page.click('#issueLink')
    await page.waitForSelector('#agentURL')
    const call = (name, args = {}) =>
      page.evaluate(
        async ({ name, args }) => {
          const url = document.querySelector('#agentURL').value
          const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'tools/call',
              params: { name, arguments: args },
            }),
          })
          return r.json()
        },
        { name, args },
      )
    const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const args = { day, title: 'مرور گراف', minutes: 35, start: '13:30' }
    const token = await page.inputValue('#agentURL')
    assert.equal((await call('focus_minutes')).error.code, -32602)
    assert.ok((await call('propose_study', args)).result)
    const list = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem('darsbarg-v1')).tasks.filter((t) => t.title === 'مرور گراف'),
      )
    assert.equal((await list()).length, 0)
    const approve = async () => {
      await page.keyboard.press('Escape')
      await page.click('#checkAgents')
      await page.click('.agentProposal button.primary')
      await page.click('dialog form button.primary')
      await page.waitForSelector('.agentProposal', { state: 'detached' })
    }
    await approve()
    assert.equal((await list())[0]?.start, '13:30')
    const synced = page.waitForResponse(
      (r) =>
        r.url().endsWith('/manage') &&
        r.request().method() === 'POST' &&
        r.request().postDataJSON().op === 'sync',
    )
    await page.locator('.grantActions button').nth(1).click()
    await synced
    await page.locator('.grantActions button').first().click()
    const plan = JSON.parse((await call('study_plan')).result.content[0].text)
    const task = plan.days.flatMap((d) => d.items).find((t) => t.title === args.title)
    assert.ok(task)
    assert.ok((await call('propose_move', { taskId: task.taskId, day, start: '15:00' })).result)
    await approve()
    assert.equal((await list()).length, 1)
    assert.equal((await list())[0].start, '15:00')
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
    await page.click('.grant .danger')
    await page.click('dialog form button.primary')
    await page.waitForSelector('.grant', { state: 'detached' })
    assert.equal(
      await page.evaluate(
        async (token) =>
          (
            await fetch(token, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: '{}',
            })
          ).status,
        token,
      ),
      404,
    )
    assert.deepEqual(errors, [])
    console.log(
      'MCP permissions, review, scheduling, sync, move and revocation passed',
      mobile ? 'mini' : 'web',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
