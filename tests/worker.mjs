// Network check against Wrangler or the deployed Worker. Uses isolated rooms.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { WebSocket } from 'ws'
const relay = process.env.TEST_HALL_SERVER || 'ws://127.0.0.1:8787'
const path = () => relay + '/reading/' + randomBytes(16).toString('hex')
const room = path()
const clients = []
const take = async (ws) => JSON.parse((await once(ws, 'message', { signal: AbortSignal.timeout(12000) }))[0])
async function guest(url, origin) {
  const ws = new WebSocket(url, { origin, handshakeTimeout: 15000 })
  clients.push(ws)
  assert.deepEqual((await take(ws)).users, [])
  return ws
}
try {
  const denied = new WebSocket(room, { origin: 'https://invalid.example', handshakeTimeout: 15000 })
  const [, res] = await once(denied, 'unexpected-response')
  assert.equal(res.statusCode, 403)
  res.destroy()
  const a = await guest(room, 'https://amirmahdifarjadi.me')
  const b = await guest(room, 'https://amirmahdi-tech.github.io')
  const both = Promise.all([take(a), take(b)])
  const join = {
    type: 'join',
    name: 'کتاب',
    face: 2,
    seat: 1,
    minutes: 1,
    mode: 'reading',
    left: 2000,
    goal: 'private',
  }
  a.send(JSON.stringify(join))
  const [mine, other] = await both
  assert.equal(mine.mine, 1)
  assert.equal(other.mine, 0)
  assert.equal(other.users[0].mode, 'reading')
  assert.ok(!JSON.stringify(other).includes('private'))
  const finished = take(b)
  await guest(path(), 'https://amirmahdifarjadi.me')
  assert.equal((await finished).users[0].mode, 'ready')
  const left = take(b)
  a.close()
  assert.deepEqual((await left).users, [])
  console.log('Worker origins, room isolation, clock expiry, privacy and release passed')
} finally {
  for (const ws of clients) ws.close()
}
