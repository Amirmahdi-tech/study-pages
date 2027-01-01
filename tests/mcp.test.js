import assert from 'node:assert/strict'
import test from 'node:test'
import { rpc } from '../mcp/rpc.js'
import { snapshot } from '../ui/mcp.js'
import { defaults } from '../ui/campus.js'
const now = Date.parse('2026-04-04T07:00:00Z')
const call = (state, name, args = {}) =>
  rpc(state, { jsonrpc: '2.0', method: 'tools/call', params: { name, arguments: args }, id: 2 }, now)
test('MCP snapshots only include fields explicitly selected, never private profile and study notes', () => {
  const state = {
    campus: defaults(),
    name: 'private',
    timer: null,
    log: {},
    tasks: [{ id: 4, day: '2026-04-04', min: 20, title: 'math', secret: 'private' }],
  }
  const api = { state, shift: (_, n) => new Date(now + n * 86400000).toISOString().slice(0, 10) }
  const time = { day: '2026-04-04', time: '10:30' }
  assert.deepEqual(snapshot(api, ['proposal'], time), {})
  const limited = snapshot(api, ['availability', 'totals'], time)
  assert.equal(limited.totals.length, 14)
  assert.equal(limited.availability.length, 14)
  assert.doesNotMatch(JSON.stringify(limited), /private|math/)
  const plan = snapshot(api, ['schedule'], time)
  assert.doesNotMatch(JSON.stringify(plan), /private/)
  assert.equal(plan.schedule[0].items[0].title, 'math')
})
test('MCP enforces permissions, future dates and proposal deduplication on the server', () => {
  const state = { snapshot: { schedule: [] }, scopes: ['proposal'], inbox: [] }
  const valid = { day: '2026-04-05', title: 'تمرین', minutes: 30, start: '13:30' }
  for (const tool of ['study_plan', 'free_time', 'focus_minutes', 'propose_move'])
    assert.equal(call(state, tool).error.code, -32602)
  for (const fields of [
    { start: '23:59' },
    { day: '2026-04-03' },
    { day: '2026-04-31' },
    { minutes: -3 },
    { title: '' },
    { extra: 1 },
  ])
    assert.ok(call(state, 'propose_study', { ...valid, ...fields }).error)
  assert.equal(state.inbox.length, 0)
  const result = call(state, 'propose_study', valid)
  assert.deepEqual(result, call(state, 'propose_study', valid))
  assert.equal(state.inbox.length, 1)
  assert.deepEqual(state.snapshot.schedule, [])
})
