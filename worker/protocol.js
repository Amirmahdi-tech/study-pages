// Shared seat rules for Node and Cloudflare. Durable Objects schedule deadlines with alarms.
const send = (ws, data) => {
  if (ws.readyState !== 1) return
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
export function snapshot(room, recipients = room.clients) {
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
  if (!room.alarms && Number.isFinite(next)) room.deadline = setTimeout(() => snapshot(room), next - now)
  for (const ws of recipients)
    send(ws, { type: 'roster', now, users, mine: ws.member?.seat || 0, round: room.round })
}

export function start(room) {
  const round = room.round
  room.round = null
  for (const ws of room.clients) {
    if (!ws.member?.accepted) continue
    ws.member.accepted = false
    send(ws, { type: 'begin', now: Date.now(), ...round })
  }
  snapshot(room)
}
export function receive(ws, room, message, delay) {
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
    if (!room.alarms) room.timer = setTimeout(() => start(room), delay)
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
