// One process owns each room. Only the ephemeral, public seat information is kept.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { WebSocketServer, WebSocket } from 'ws'
import { receive, snapshot } from './worker/protocol.js'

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
