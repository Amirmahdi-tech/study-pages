import { DurableObject } from 'cloudflare:workers'
import { receive, snapshot, start } from './protocol.js'

export default {
  fetch(request, env) {
    const { pathname, search } = new URL(request.url)
    if (pathname === '/health') return Response.json({ service: 'darsbarg-hall', ok: true })
    const key = /^\/reading\/(public|[a-f0-9]{32})$/.exec(pathname)?.[1]
    if (!key || search) return new Response(null, { status: 404 })
    if (!env.HALL_ORIGINS.split(',').includes(request.headers.get('Origin')))
      return new Response(null, { status: 403 })
    if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket')
      return new Response(null, { status: 426 })
    return env.ROOMS.getByName(key).fetch(request)
  },
}

// Only live sockets carry state. Recover the synchronized countdown and seat
// roster after hibernation without storing names or room links in a database.
const idleMs = 15 * 60 * 1000
export class ReadingRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.room = { clients: new Set(), alarms: true, round: null, lastRound: 0 }
    for (const ws of ctx.getWebSockets()) {
      const { round, lastRound, ...client } = ws.deserializeAttachment()
      Object.assign(ws, client)
      this.room.clients.add(ws)
      this.room.round = round
      this.room.lastRound = lastRound
    }
    this.deadline = undefined
  }
  fetch() {
    if (this.room.clients.size >= 64) return new Response(null, { status: 429 })
    const [client, ws] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    Object.assign(ws, { tokens: 12, last: Date.now(), member: null })
    this.room.clients.add(ws)
    snapshot(this.room, [ws])
    this.save()
    return new Response(null, { status: 101, webSocket: client })
  }
  webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 1024 || new TextEncoder().encode(data).length > 1024)
      return ws.close(1009, 'size')
    const now = Date.now()
    ws.tokens = Math.min(12, ws.tokens + (now - ws.last) / 500) - 1
    ws.last = now
    if (ws.tokens < 0) return ws.close(1008, 'rate')
    let message
    try {
      message = JSON.parse(data)
    } catch {
      return ws.close(1007, 'json')
    }
    receive(ws, this.room, message, 20000)
    this.save()
  }
  webSocketClose(ws) {
    if (!this.room.clients.delete(ws)) return
    if (ws.member) receive(ws, this.room, { type: 'leave' }, 20000)
    this.save()
  }
  webSocketError(ws) {
    this.webSocketClose(ws)
  }
  save() {
    const { round, lastRound, clients } = this.room
    let deadline = round?.start ?? Infinity
    for (const ws of clients) {
      const { member, cheered, received, last, tokens } = ws
      ws.serializeAttachment({ member, cheered, received, last, tokens, round, lastRound })
      if (!member) continue
      if (member.away) deadline = Math.min(deadline, member.away)
      if (member.mode === 'reading') deadline = Math.min(deadline, member.at + member.left)
      else if (!member.accepted) deadline = Math.min(deadline, member.idle + idleMs)
    }
    if (deadline === this.deadline) return
    this.deadline = deadline
    if (Number.isFinite(deadline)) this.ctx.storage.setAlarm(deadline)
    else this.ctx.storage.deleteAlarm()
  }
  alarm() {
    this.deadline = undefined
    const now = Date.now()
    if (this.room.round?.start <= now) start(this.room)
    for (const ws of this.room.clients) {
      const m = ws.member
      if (m && m.mode !== 'reading' && !m.accepted && now - m.idle >= idleMs) {
        ws.send(JSON.stringify({ type: 'expired' }))
        ws.member = null
      }
    }
    snapshot(this.room)
    this.save()
  }
}
