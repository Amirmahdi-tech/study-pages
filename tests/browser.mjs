import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:3000/'
// Synthetic inputs only. The bot origin is intercepted before navigation.
const uni = {
  meta: { app: 'uni-schedule', version: 2, termNo: 1 },
  data: {
    classes: [
      {
        id: 9,
        name: 'سیستم‌های عامل',
        start: '09:00',
        end: '10:30',
        day: 0,
        type: 'normal',
        classNo: '۳۲',
        prof: 'استاد نمونه',
      },
    ],
    exams: [{ id: 7, classId: 9, title: 'میان‌ترم سیستم‌عامل', time: '12:00', date: '2026-03-21' }],
    notes: [{ id: 3, text: 'تمرین اول', alertDate: '2026-03-23' }],
    settings: { profileClassStartDate: '2026-03-21' },
  },
}
const fum = {
  format: 'fum-planner-1',
  anchor: '2026-03-21',
  updatedAt: Date.now(),
  parity: 'odd',
  classes: [
    {
      id: '1',
      pooyaKey: '45',
      courseName: 'ریاضیات گسسته',
      dayOfWeek: 0,
      weekType: 'odd',
      startTime: '14:00',
      endTime: '15:30',
      teacher: 'استاد نمونه',
      room: '22',
    },
  ],
  deadlines: [
    {
      cmid: '1',
      courseTitle: 'هوش مصنوعی',
      title: 'پروژهٔ اول',
      dueAt: Date.parse('2026-03-22T16:00Z'),
      moduleType: 'assignment',
    },
  ],
}
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium' })
  try {
    for (const w of [390, 1280]) {
      const p = await b.newPage({ viewport: { width: w, height: 900 }, hasTouch: w < 500 })
      const errs = []
      p.on('pageerror', (err) => {
        console.log(err)
        errs.push(err)
      })
      p.setDefaultTimeout(10000)
      await p.clock.install({ time: new Date('2026-03-21T03:10:00Z') })
      let doc
      await p.route('https://bot.invalid/api/planner**', async (r) => {
        const req = r.request()
        assert(req.headers()['authorization'].startsWith('Bearer '))
        if (req.method() === 'PUT') doc = req.postDataJSON()
        await r.fulfill({ json: req.url().endsWith('backup') ? { revision: doc ? 1 : 0, data: doc } : fum })
      })
      const click = (s) => p.locator(s).first().click()
      const act = (s) => click('[data-act="' + s + '"]')
      const submit = () => click('dialog form button.primary')
      const nav = (s) => click('nav a[href="#' + s + '"]')
      const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('darsbarg-v1')))
      const shot = async (label) => {
        if (!process.env.SHOTS) return
        await p.waitForTimeout(400)
        await p.screenshot({ path: process.env.SHOTS + '/' + label + w + '.png' })
      }
      await p.goto(base + (w === 390 ? 'telegram.html' : '') + '#campus')
      const file = async () => {
        const event = p.waitForEvent('filechooser')
        await act('u-file')
        await (
          await event
        ).setFiles({
          name: 'term.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(uni)),
        })
        await submit()
      }
      await file()
      assert.equal((await state()).campus.items.length, 3)
      await act('u-info')
      await click('dialog [data-act=u-edit]')
      await p.fill('[name=place]', 'سالن شرقی')
      await submit()
      await file()
      assert.equal((await state()).campus.items.length, 3)
      assert.match(await p.locator('.term').innerText(), /سالن شرقی/)
      await act('u-link')
      await p.fill('[name=code]', 'https://bot.invalid ' + 'e'.repeat(64))
      await submit()
      await p.waitForSelector('.previewEntries')
      await submit()
      assert.equal((await state()).campus.items.length, 5)
      assert.equal(await p.locator('.loadWeek button').count(), 7)
      await act('u-current')
      assert.equal(await p.getAttribute('[data-act=u-current]', 'aria-checked'), 'true')
      await act('u-current')
      await shot('campus')
      await act('u-prefs')
      await shot('prefs')
      await submit()
      await nav('home')
      await p.waitForSelector('.skyPort')
      for (const [pin, route] of [
        ['libraryPin', 'library'],
        ['campusPin', 'campus'],
        ['timerPin', 'timer'],
      ]) {
        await click('.' + pin)
        await p.waitForSelector('.' + route + 'Page')
        await nav('home')
      }
      await act('openWindow')
      assert.equal(await p.inputValue('[name=start]'), '08:00')
      assert.equal(await p.inputValue('[name=min]'), '25')
      await p.keyboard.press('Escape')
      await act('addToday')
      await p.fill('[name=title]', 'مرور گسسته')
      await p.fill('input[name=start]', '09:15')
      await submit()
      assert.match(await p.locator('dialog .error').innerText(), /تداخل/)
      await p.fill('input[name=start]', '')
      await submit()
      await act('u-arrange')
      await shot('arrange')
      await submit()
      assert.equal((await state()).tasks[0].start, '08:00')
      await shot('home')
      await act('u-week')
      await p.waitForSelector('.ticketTable')
      assert.equal(await p.locator('.passCell').count(), 7)
      assert.equal(await p.locator('.passStop.wk-class').count(), 2)
      const labels = await p.locator('.flap b').allTextContents()
      assert.deepEqual(labels, ['۱', '۲', '۳', '۴', '۵', '۶', '۷'])
      assert.equal(await p.locator('.wkModes [aria-pressed=true]').count(), 1)
      await click('.flap[data-id="2"]')
      assert.equal(await p.locator('.passCell.picked').getAttribute('data-day'), '2')
      await shot('passes')
      await click('.passStop.wk-class')
      assert.match(await p.locator('dialog').innerText(), /سالن شرقی/)
      await p.keyboard.press('Escape')
      await act('w-grid')
      await p.waitForSelector('.weekTable')
      assert.equal(await p.locator('.weekTable .railDay').count(), 7)
      assert.equal(await p.locator('.weekTable .wk-class').count(), 2)
      assert.equal(await p.locator('.weekTable .wk-exam').count(), 1)
      assert.equal(await p.locator('.weekTable .wk-study').count(), 1)
      await shot('week')
      await click('.weekTable .wk-class')
      assert.match(await p.locator('dialog').innerText(), /سالن شرقی/)
      await p.keyboard.press('Escape')
      await act('w-free')
      await click('.timed[data-day="1"] .openTime')
      assert.match(await p.inputValue('[name=start]'), /^[0-9]{2}:[0-9]{2}$/)
      await p.keyboard.press('Escape')
      await act('next')
      await p.waitForSelector('.weekTable .wk-class')
      assert.equal(await p.locator('.weekTable .wk-class').count(), 1)
      await act('today')
      await act('w-list')
      assert.equal(await p.locator('.weekAgenda').count(), 7)
      await click('.weekAgenda')
      await click('.eventRow.exam')
      await act('u-prep')
      await shot('prep')
      await submit()
      await p.waitForSelector('.planPage')
      const rows = (await state()).tasks
      assert.equal(rows.length, 2)
      assert.deepEqual(
        rows.map((t) => t.start),
        ['08:00', '10:40'].slice(0, rows.length),
      )
      await shot('slots')
      await click('.dayRibbon')
      await click('.freeSlot')
      const slot = await p.inputValue('[name=start]')
      assert.equal(slot, '08:40')
      assert.equal(await p.inputValue('[name=min]'), '10')
      await p.keyboard.press('Escape')
      await nav('timer')
      const slider = p.locator('.miniature input')
      await slider.press('End')
      assert.equal((await state()).focus, 120)
      assert.equal(await p.locator('.cathode').count(), 5)
      const train = await p.locator('.rails').boundingBox()
      const track = await slider.boundingBox()
      const y = train.y + train.height / 2
      await p.mouse.move(train.x + train.width / 2, y)
      await p.mouse.down()
      await p.mouse.move(track.x + track.width / 2, y, { steps: 6 })
      await p.mouse.up()
      assert.ok(Math.abs((await state()).focus - 60) <= 1)
      assert.equal(await p.locator('.cathode').count(), 4)
      await act('mode')
      await slider.press('End')
      assert.equal((await state()).rest, 60)
      await click('[data-act=preset][data-id="5"]')
      assert.equal(await p.textContent('.instrument time'), '05:00')
      await act('mode')
      await click('[data-act=preset][data-id="15"]')
      await act('room')
      await p.check('[name=room][value="1"]')
      await p.check('[name=rain]')
      await submit()
      await p.waitForSelector('.room1 .rain')
      await act('immerse')
      assert.ok(await p.isHidden('nav'))
      await p.keyboard.press('Escape')
      await act('pick')
      await click('dialog [data-act=startTask]')
      const subject = (await state()).tasks.find((t) => t.id === rows[0].id).title
      await p.clock.fastForward('00:07:30')
      await act('run')
      assert.equal(await slider.count(), 0)
      const value = await p.locator('.instrument time').textContent()
      assert.equal(
        await p.locator('.cathode').evaluateAll((nodes) => nodes.map((n) => n.dataset.digit).join('')),
        value.replace(':', ''),
      )
      const fraction = Number(await p.locator('.sweep').getAttribute('stroke-dashoffset'))
      assert.ok(fraction > 0.47 && fraction < 0.53)
      await act('theme')
      await shot('focus')
      await p.reload()
      assert.equal(Number(await p.locator('.sweep').getAttribute('stroke-dashoffset')), fraction)
      await act('run')
      await p.clock.fastForward('00:07:31')
      await p.waitForSelector('.sessions b')
      assert.equal(await p.innerText('.sessions b'), subject)
      assert.equal((await state()).sessions.length, 1)
      await nav('stats')
      await p.waitForSelector('.report .sessions b')
      assert.equal(await p.innerText('.report .sessions b'), subject)
      await act('goal')
      await p.fill('[name=goal]', '15')
      await submit()
      assert.equal(await p.locator('.chart .bloomed').count(), 1)
      assert.equal(await p.locator('.cabinet .chart button').count(), 7)
      const webgl = await p.evaluate(() => !!document.createElement('canvas').getContext('webgl2'))
      if (webgl) {
        await p.waitForSelector('.bookWell.rendered canvas')
        await act('jacket')
        await p.waitForSelector('.viewing .orbitTools')
        await act('spin')
        await p.keyboard.press('Escape')
        assert.equal(await p.getAttribute('[data-act=jacket]', 'aria-pressed'), 'false')
      }
      await act('unbind')
      assert.equal(await p.locator('.cabinet.unbound').count(), 1)
      if (!webgl) await p.waitForSelector('.flatSpread')
      await p.keyboard.press('Escape')
      assert.equal(await p.getAttribute('[data-act=unbind]', 'aria-expanded'), 'false')
      await act('plot')
      assert.equal(await p.locator('.garden .sprout').count(), 7)
      await act('plot')
      assert.equal((await state()).goal, 15)
      await shot('garden')
      await act('inspect')
      await act('seeDay')
      await p.waitForSelector('.planPage')
      await act('profile')
      await p.waitForSelector('.earned')
      assert.equal(await p.locator('.heat button').count(), 28)
      assert.equal(await p.locator('.earned').count(), 1)
      await click('.earned')
      await click('dialog [data-act=historyDay]')
      await p.waitForSelector('.statsPage')
      await act('profile')
      if (w === 390) {
        await act('turnPage')
        assert.equal(await p.isVisible('.bookLog'), true)
        await act('turnPage')
      }
      await act('editProfile')
      assert.equal(await p.locator('[name=face]').count(), 21)
      await p.fill('[name=major]', 'ریاضی')
      await p.fill('[name=intention]', 'پروژهٔ هندسه')
      await p.check('[name=face][value="3"]')
      await p.check('[name=quiet]')
      await submit()
      await p.waitForSelector('.identity .f3')
      await act('place')
      await p.check('[name=place][value="2"]')
      await submit()
      await nav('home')
      await p.reload()
      await p.waitForSelector('.hero.place2')
      assert.equal((await state()).major, 'ریاضی')
      await p.waitForSelector('html.quiet')
      assert.equal(await p.evaluate(() => document.getAnimations().length), 0)
      await nav('campus')
      await act('u-data')
      await act('u-backup')
      await submit()
      await p.waitForFunction(() => document.querySelector('.syncStatus').textContent.includes('ذخیره شد'))
      assert.equal(doc.plan.timer, null)
      assert.equal(JSON.stringify(doc).includes('e'.repeat(64)), false)
      assert.deepEqual(errs, [])
      console.log('Timetable, planner, focus, goals, motion and backup passed at', w)
      await p.close()
    }
  } finally {
    await b.close()
  }
})()
