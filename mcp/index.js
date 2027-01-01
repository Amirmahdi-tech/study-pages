import { DurableObject } from 'cloudflare:workers'
import { rpc } from './rpc.js'

const origins = ['https://amirmahdifarjadi.me', 'https://amirmahdi-tech.github.io']
const secret = () => crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
const digest = async (value) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
const empty = (status) => new Response(null, { status })
const valid = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const origin = req.headers.get('Origin')
    const local = ['localhost', '127.0.0.1'].includes(url.hostname)
    if (origin && !origins.includes(origin) && !(local && origin === 'http://127.0.0.1:3000'))
      return empty(403)
    const headers = {
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      Vary: 'Origin',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID, MCP-Method, MCP-Name',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    }
    if (origin) headers['Access-Control-Allow-Origin'] = origin
    const reply = (data, status = 200) =>
      data === null ? new Response(null, { headers, status }) : Response.json(data, { headers, status })
    if (req.method === 'OPTIONS') return reply(null, 204)
    if (url.pathname === '/health') return reply({ service: 'darsbarg-mcp', ok: true })
    if (req.method !== 'POST')
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST, OPTIONS' } })
    if (!/^application\/json(;|$)/i.test(req.headers.get('Content-Type') || '')) return reply(null, 415)
    const owner = url.pathname === '/manage'
    const bearer = req.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1]
    const key = url.pathname === '/mcp' ? bearer : url.pathname.match(/^\/mcp\/([a-f0-9]{64})$/)?.[1]
    if (!owner && !key) return reply(null, 404)
    if (owner && !origin) return reply(null, 403)
    const length = Number(req.headers.get('Content-Length'))
    const limit = owner ? 60000 : 12000
    if (!req.body || length > limit) return reply(null, 413)
    const reader = req.body.getReader()
    let size = 0
    const parts = []
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        reader.cancel()
        return reply(null, 413)
      }
      parts.push(value)
    }
    let data
    try {
      data = JSON.parse(await new Blob(parts).text())
    } catch {
      return reply({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error' }, id: null }, 400)
    }
    const create = owner && data?.op === 'create'
    if (create && !(await env.CREATES.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' })).success)
      return reply(null, 429)
    const token = create ? secret() : owner ? data?.token : key
    if (!valid(token) || (owner && !create && !valid(bearer))) return reply(null, 403)
    const admin = create ? secret() : bearer
    const link = env.LINKS.getByName(await digest(token))
    const result = await link.run(owner ? await digest(admin) : null, data)
    if (create && result.status === 200) return reply({ ...result.body, admin, token })
    return reply(result.body, result.status)
  },
}
export class Link extends DurableObject {
  async alarm() {
    await this.ctx.storage.deleteAll()
  }
  run(admin, data) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const db = this.ctx.storage
      const state = await db.get('grant')
      const fail = (status) => ({ status, body: null })
      const now = Date.now()
      if (admin && data.op === 'create') {
        if (
          state ||
          ![1, 6, 24].includes(data.hours) ||
          !Array.isArray(data.scopes) ||
          !data.scopes.length ||
          !data.scopes.every((k) => ['availability', 'schedule', 'totals', 'proposal'].includes(k)) ||
          !data.snapshot
        )
          return fail(400)
        const expires = now + data.hours * 3600000
        await db.setAlarm(expires)
        await db.put('grant', {
          admin,
          expires,
          scopes: data.scopes,
          snapshot: data.snapshot,
          updated: now,
          inbox: [],
        })
        return { status: 200, body: { expires, updated: now } }
      }
      if (!state || now >= state.expires) return fail(404)
      if (admin) {
        if (admin !== state.admin) return fail(403)
        if (data.op === 'revoke') {
          await db.deleteAll()
          return { status: 200, body: { revoked: true } }
        }
        if (data.op === 'sync' && data.snapshot) {
          state.snapshot = data.snapshot
          state.updated = now
        } else if (data.op === 'dismiss') state.inbox = state.inbox.filter((item) => item.id !== data.id)
        else if (data.op !== 'check') return fail(400)
        if (data.op !== 'check') await db.put('grant', state)
        return { status: 200, body: { inbox: state.inbox, updated: state.updated } }
      }
      const count = state.inbox.length
      const body = rpc(state, data, now)
      if (state.inbox.length !== count) await db.put('grant', state)
      return { status: body === null ? 202 : 200, body }
    })
  }
}
