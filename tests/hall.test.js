import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { createHallServer } from '../server.js'
import { logFocus } from '../ui/personal.js'

async function setup(t) {
  const server = createHallServer({ delay: 150 })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const root = '127.0.0.1:' + server.address().port
  t.after(() => server.close())
  async function client(room = 'public') {
    const ws = new WebSocket('ws://' + root + '/reading/' + room, { origin: 'http://' + root })
    t.after(() => ws.terminate())
    const messages = []
    ws.on('message', (d) => messages.push(JSON.parse(d)))
    const get = async (type = 'roster', check = () => true) => {
      const deadline = Date.now() + 2000
      while (Date.now() < deadline) {
        const i = messages.findIndex((m) => m.type === type && check(m))
        if (i >= 0) return messages.splice(i, 1)[0]
        await new Promise((r) => setTimeout(r, 5))
      }
      assert.fail('No ' + type + ' in ' + JSON.stringify(messages))
    }
    const initial = await get()
    const send = (data) => ws.send(JSON.stringify(data))
    return { ws, get, send, initial }
  }
  return { root, client }
}
const join = (seat) => ({ type: 'join', seat, face: 2, name: 'هم‌درس', mode: 'ready', minutes: 25, left: 0 })
test('One owner per seat, only public fields, isolated link rooms and automatic release', async (t) => {
  const { client } = await setup(t)
  const a = await client(),
    b = await client()
  a.send({ ...join(3), task: 'private task', key: 'secret' })
  const s = await a.get()
  assert.equal(s.mine, 3)
  assert.equal(JSON.stringify(s).includes('private task'), false)
  assert.equal(JSON.stringify(s).includes('secret'), false)
  b.send(join(3))
  assert.equal((await b.get('error')).reason, 'taken')
  const hidden = await client('a'.repeat(32))
  assert.deepEqual(hidden.initial.users, [])
  hidden.send(join(3))
  assert.equal((await hidden.get()).mine, 3)
  a.ws.close()
  await b.get('roster', (s) => s.users.length === 0)
  b.send(join(3))
  assert.equal((await b.get('roster', (s) => s.mine)).mine, 3)
})
test('No injected aliases, out-of-range times or unsolicited countdown starts', async (t) => {
  const { client } = await setup(t)
  const a = await client(),
    b = await client(),
    c = await client()
  a.send({ ...join(1), name: '<img onerror>' })
  assert.equal((await a.get('error')).reason, 'invalid')
  a.send({ ...join(1), left: 999999999 })
  assert.equal((await a.get('error')).reason, 'invalid')
  a.send(join(1))
  b.send(join(2))
  c.send(join(3))
  await a.get('roster', (s) => s.users.length === 3)
  a.send({ type: 'round', minutes: 37 })
  const round = (await b.get('roster', (s) => s.round)).round
  b.send({ type: 'accept', yes: true, start: round.start })
  const accepted = await c.get('roster', (s) => s.users.filter((m) => m.accepted).length === 2)
  assert.equal(accepted.users.find((m) => m.seat === 3).accepted, false)
  assert.equal((await a.get('begin')).start, round.start)
  assert.equal((await b.get('begin')).minutes, 37)
  await c.get('roster', (s) => !s.round && s.now >= round.start)
})
test('Clock events and private, rate limited cheers', async (t) => {
  const { client } = await setup(t)
  const a = await client(),
    b = await client()
  a.send(join(1))
  b.send(join(2))
  await b.get('roster', (s) => s.users.length === 2)
  a.send({ type: 'clock', minutes: 10, left: 60000, mode: 'reading' })
  await b.get('roster', (s) => s.users.some((m) => m.mode === 'reading'))
  a.send({ type: 'clock', minutes: 10, left: 56000, mode: 'pause' })
  await b.get('roster', (s) => s.users.some((m) => m.mode === 'pause' && m.left === 56000))
  b.send({ type: 'cheer', seat: 1, name: 'هم‌درس' })
  assert.equal((await a.get('cheer')).name, 'هم‌درس')
  b.send({ type: 'cheer', seat: 1, name: 'هم‌درس' })
  assert.equal((await b.get('error')).reason, 'slow')
})
test('Server only serves app resources and rejects unknown browser origins', async (t) => {
  const { root } = await setup(t)
  for (const path of ['/server.js', '/.git/config', '/node_modules/ws/index.js', '/ui/%2E%2E/server.js']) {
    assert.equal((await fetch('http://' + root + path)).status, 404)
  }
  assert.equal((await fetch('http://' + root + '/telegram.html')).status, 200)
  const socket = new WebSocket('ws://' + root + '/reading/public', { origin: 'https://other.invalid' })
  await once(socket, 'error')
})
test('Group rounds count once at the joined length without changing personal presets', () => {
  const state = { timer: { end: Date.now(), groupMinutes: 37 }, log: {}, tasks: [], sessions: [], focus: 25 }
  logFocus(state)
  assert.equal(state.focus, 25)
  assert.equal(state.sessions[0].min, 37)
  assert.equal(state.sessions[0].title, 'مطالعهٔ گروهی')
  assert.deepEqual(Object.values(state.log), [37])
})
test('A reading lamp goes out on time even if the browser sleeps', async (t) => {
  const { client } = await setup(t)
  const a = await client()
  a.send({ ...join(1), mode: 'reading', left: 100 })
  const active = await a.get('roster', (s) => s.users[0]?.mode === 'reading')
  const done = await a.get('roster', (s) => s.users[0]?.mode === 'ready')
  assert.ok(done.now >= active.users[0].at + 100)
})
test('Starting a solo timer cancels an unshared group countdown', async (t) => {
  const { client } = await setup(t)
  const a = await client()
  a.send(join(1))
  await a.get()
  a.send({ type: 'round', minutes: 25 })
  await a.get('roster', (s) => s.round)
  a.send({ type: 'clock', minutes: 25, left: 1500000, mode: 'reading' })
  const next = await a.get('roster', (s) => !s.round)
  assert.equal(next.users[0].accepted, false)
})
test('Only a selected activity is shared. The server enforces quiet seats and timed absences', async (t) => {
  const { client } = await setup(t)
  const a = await client(),
    b = await client()
  a.send({ ...join(1), quiet: true, subject: 2, studyGoal: 'my private task' })
  b.send(join(2))
  const s = await b.get('roster', (s) => s.users.length === 2)
  assert.ok(!JSON.stringify(s).includes('my private task'))
  assert.equal(s.users.find((m) => m.seat === 1).subject, 2)
  const cheer = { type: 'cheer', seat: 1, name: 'هم‌درس' }
  b.send(cheer)
  assert.equal((await b.get('error')).reason, 'quiet')
  a.send({ type: 'card', subject: 0, quiet: false })
  a.send({ type: 'away', yes: true })
  const paused = await b.get('roster', (s) => s.users.some((m) => m.away))
  const delta = paused.users.find((m) => m.seat === 1).away - paused.now
  assert.ok(delta > 298000 && delta <= 300000)
  b.send(cheer)
  assert.equal((await b.get('error')).reason, 'quiet')
  a.send({ type: 'round', minutes: 15 })
  assert.equal((await a.get('error')).reason, 'busy')
  a.send({ type: 'away', yes: false })
  await b.get('roster', (s) => s.users.length === 2 && s.users.every((m) => !m.away && !m.quiet))
  b.send(cheer)
  await a.get('cheer')
})
