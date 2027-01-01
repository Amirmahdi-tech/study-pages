// One process owns each room. Only the ephemeral, public seat information is kept.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'

const mime = {
  html: 'text/html; charset=utf-8',
  css: 'text/css',
  js: 'text/javascript',
  webp: 'image/webp',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
}
async function files(req, res) {
  const path = req.url.split('?')[0].replace(/\/$/, '/index.html')
  const type = mime[path.split('.').pop()]
  if (type && /^\/(?:[\w-]+\.html|(?:ui|leonida-vi|docs)\/(?:[\w-]+\/)*[\w.-]+\.\w+)$/.test(path)) {
    try {
      const file = await readFile(new URL('.' + path, import.meta.url))
      res.writeHead(200, {
        'content-type': type,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'same-origin',
      })
      return res.end(file)
    } catch {}
  }
  res.writeHead(404).end()
}

const send = (ws, data) => {
  if (ws.readyState !== WebSocket.OPEN) return
  if (ws.bufferedAmount > 65536) return ws.terminate()
  ws.send(JSON.stringify(data))
}
const integer = (x, min, max) => Number.isInteger(x) && x >= min && x <= max
function clock(data, now) {
  if (
    !integer(data.minutes, 1, 120) ||
    !integer(data.left, 0, data.minutes * 60000) ||
    !['ready', 'reading', 'pause', 'rest'].includes(data.mode)
  )
    return
  return { minutes: data.minutes, mode: data.mode, left: data.left, at: now }
}
function finish(m, now) {
  if (m.mode === 'reading' && m.at + m.left <= now) {
    m.mode = 'ready'
    m.left = 0
    m.idle = now
    return true
  }
  return false
}
function snapshot(room, recipients = room.clients) {
  // A suspended browser may not send its completion until it wakes.
  // Schedule just the earliest deadline, including after a pause or a move.
  clearTimeout(room.deadline)
  let next = Infinity
  const now = Date.now(),
    users = []
  for (const { member: m } of room.clients) {
    if (!m) continue
    if (finish(m, now)) recipients = room.clients
    if (m.mode === 'reading') next = Math.min(next, m.at + m.left)
    if (m.away && m.away <= now) {
      m.away = 0
      recipients = room.clients
    }
    if (m.away) next = Math.min(next, m.away)
    const { seat, name, face, mode, minutes, left, at, accepted, subject, quiet, away } = m
    users.push({ seat, name, face, mode, minutes, left, at, accepted, subject, quiet, away })
  }
  if (Number.isFinite(next)) room.deadline = setTimeout(() => snapshot(room), next - now)
  for (const ws of recipients)
    send(ws, { type: 'roster', now, users, mine: ws.member?.seat || 0, round: room.round })
}

function start(room) {
  const round = room.round
  room.round = null
  for (const ws of room.clients) {
    if (!ws.member?.accepted) continue
    ws.member.accepted = false
    send(ws, { type: 'begin', now: Date.now(), ...round })
  }
  snapshot(room)
}
function receive(ws, room, message, delay) {
  const now = Date.now(),
    m = ws.member
  const reject = (reason) => send(ws, { type: 'error', reason, mine: ws.member?.seat || 0 })
  if (!message || typeof message !== 'object') return
  const at = (seat) => Array.from(room.clients).find((c) => c.member?.seat === seat)
  const { type, seat } = message
  if (type === 'join') {
    if (
      !integer(seat, 1, 12) ||
      !integer(message.face, 0, 20) ||
      typeof message.name !== 'string' ||
      !/^[\p{L}\p{M}\p{N} ‌_-]{1,22}$/u.test(message.name) ||
      !/[\p{L}\p{N}]/u.test(message.name) ||
      !clock(message, now)
    )
      return reject('invalid')
    if (at(seat) && at(seat) !== ws) return reject('taken')
    ws.member = {
      name: message.name.trim(),
      seat,
      subject: integer(message.subject, 0, 5) ? message.subject : 0,
      quiet: message.quiet === true,
      away: m?.away || 0,
      face: message.face,
      ...clock(message, now),
      idle: now,
      accepted: m?.accepted || false,
    }
  } else if (!m) return
  else if (type === 'leave') ws.member = null
  else if (type === 'clock') {
    const c = clock(message, now)
    if (!c) return
    Object.assign(m, c, { idle: now })
    if (c.mode !== 'ready') m.accepted = false
    if (c.mode === 'reading' || c.mode === 'rest') m.away = 0
  } else if (type === 'away') {
    if (message.yes && (m.mode === 'reading' || m.mode === 'rest' || m.accepted)) return reject('busy')
    m.away = message.yes ? now + 300000 : 0
    m.idle = now
  } else if (type === 'card') {
    if (!integer(message.subject, 0, 5) || typeof message.quiet !== 'boolean') return reject('invalid')
    m.subject = message.subject
    m.quiet = message.quiet
  } else if (type === 'cheer') {
    const peer = at(seat)
    if (!peer || peer === ws || peer.member.name !== message.name) return reject('gone')
    if (peer.member.quiet || peer.member.away) return reject('quiet')
    if (now - ws.cheered < 15000 || now - peer.received < 5000) return reject('slow')
    ws.cheered = peer.received = now
    send(peer, { type: 'cheer', name: m.name })
    return send(ws, { type: 'sent' })
  } else if (type === 'round') {
    if (room.round || m.away || m.mode !== 'ready' || !integer(message.minutes, 1, 120)) return reject('busy')
    if (now - room.lastRound < 60000) return reject('slow')
    room.lastRound = now
    room.round = { minutes: message.minutes, start: now + delay }
    room.timer = setTimeout(() => start(room), delay)
    m.accepted = true
  } else if (type === 'accept') {
    if (!room.round || m.away || message.start !== room.round.start || m.mode !== 'ready')
      return reject('busy')
    m.accepted = message.yes === true
  } else return
  if (room.round && ![...room.clients].some((client) => client.member?.accepted)) {
    clearTimeout(room.timer)
    room.round = null
  }
  snapshot(room)
}

export function createHallServer({ origins = [], delay = 20000 } = {}) {
  const server = createServer(files)
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  const rooms = new Map()
  server.on('upgrade', (req, socket, head) => {
    const key = req.url.match(/^\/reading\/(public|[a-f0-9]{32})$/)?.[1]
    const origin = req.headers.origin
    if (
      !key ||
      !['https://' + req.headers.host, 'http://' + req.headers.host, ...origins].includes(origin) ||
      sockets.clients.size >= 512 ||
      rooms.get(key)?.clients.size >= 64
    )
      return socket.destroy()
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const room = rooms.get(key) || { clients: new Set(), round: null }
      rooms.set(key, room)
      room.clients.add(ws)
      ws.alive = true
      ws.on('pong', () => (ws.alive = true))
      ws.on('error', () => ws.terminate())
      let tokens = 12,
        last = Date.now()
      ws.on('message', (raw, binary) => {
        const now = Date.now()
        tokens = Math.min(12, tokens + (now - last) / 500)
        last = now
        if (--tokens < 0 || binary) return ws.close(1008)
        let data
        try {
          data = JSON.parse(raw)
        } catch {
          return ws.close(1007)
        }
        receive(ws, room, data, delay)
      })
      ws.on('close', () => {
        room.clients.delete(ws)
        if (!room.clients.size) {
          clearTimeout(room.timer)
          clearTimeout(room.deadline)
          rooms.delete(key)
        } else if (ws.member) receive(ws, room, { type: 'leave' }, delay)
      })
      snapshot(room, [ws])
    })
  })
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const ws of room.clients) {
        if (!ws.alive) {
          ws.terminate()
          continue
        }
        ws.alive = false
        ws.ping()
        const m = ws.member
        if (!m) continue
        if (m.mode !== 'reading' && !m.accepted && Date.now() - m.idle > 15 * 60000) {
          send(ws, { type: 'expired' })
          receive(ws, room, { type: 'leave' }, delay)
        }
      }
    }
  }, 20000)
  server.on('close', () => {
    clearInterval(heartbeat)
    sockets.close()
  })
  return server
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createHallServer({ origins: (process.env.HALL_ORIGINS || '').split(',').filter(Boolean) }).listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || '0.0.0.0',
  )
}
