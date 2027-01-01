import test from 'node:test'
import assert from 'node:assert/strict'
import { LEAD_MS, ROUND_MS, RoomCore, cleanName, cleanRoom, isCode, newCode } from '../src/js/roomcore.js'

function make(mode = 'Battle', names = ['Asha', 'Ben']) {
  const box = {}, clock = { t: 1_000_000 }
  const r = new RoomCore({ code: 'A1B2C3', mode, tracks: 18, now: () => clock.t, post: (id, m) => (box[id] ??= []).push(m) })
  names.forEach((name, i) => r.join(i ? `g${i}` : 'host', { name }))
  return { r, box, clock, last: id => box[id].findLast(m => m.type === 'room') }
}
test('codes', () => { for (let i = 0; i < 50; i++) assert.ok(isCode(newCode())) })
test('only the host picks and starts, and not in the middle of a round', () => {
  const { r, clock } = make()
  r.handle('g1', { type: 'pick', value: 4 }); r.handle('g1', { type: 'start' })
  assert.deepEqual([r.track, r.time], [0, 0])
  for (const bad of [-1, 18, 1.5, '3', null]) r.handle('host', { type: 'pick', value: bad })
  assert.equal(r.track, 0)
  r.handle('host', { type: 'pick', value: 4 }); r.handle('host', { type: 'start' })
  assert.deepEqual([r.track, r.time], [4, clock.t + LEAD_MS])
  const { time } = r
  clock.t += 5000; r.handle('host', { type: 'pick', value: 2 }); r.handle('host', { type: 'start' })
  assert.deepEqual([r.track, r.time], [4, time])
  clock.t = time + ROUND_MS; r.handle('host', { type: 'pick', value: 2 }); assert.equal(r.track, 2)
})
test('scores count once, at the end, within 0 to 100, and not from the audience', () => {
  const { r, clock, last } = make('Battle', ['Asha', 'Ben', 'Cleo'])
  r.handle('g2', { type: 'role' }); r.handle('host', { type: 'start' })
  clock.t = r.time + 1000; r.handle('host', { type: 'score', value: 99 }); assert.equal(last('host').members[0].score, null)
  clock.t = r.time + ROUND_MS
  r.handle('host', { type: 'score', value: 999 }); r.handle('host', { type: 'score', value: 5 })
  r.handle('g1', { type: 'score', value: 'NaN' }); r.handle('g2', { type: 'score', value: 80 })
  assert.deepEqual(last('g1').members.map(m => m.score), [100, null, null])
})
test('votes: one each, never for yourself, gone when the voter goes', () => {
  const { r, last } = make('Battle', ['Asha', 'Ben', 'Cleo'])
  r.handle('g1', { type: 'vote', value: 'host' }); assert.equal(last('host').members[0].votes, 0)
  r.handle('host', { type: 'start' })
  r.handle('g1', { type: 'vote', value: 'g1' }); r.handle('g1', { type: 'vote', value: 'host' }); r.handle('g1', { type: 'vote', value: 'g2' }); r.handle('g2', { type: 'vote', value: 'host' })
  assert.deepEqual(last('host').members.map(m => m.votes), [1, 0, 1])
  r.leave('g1'); assert.deepEqual(last('host').members.map(m => m.votes), [1, 0])
})
test('a duet has two singers, late guests watch, eight people fit', () => {
  const { r, box } = make('Duet', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'])
  assert.equal(r.members.length, 8); assert.equal(box.g8.at(-1).type, 'error')
  assert.equal(r.members.filter(m => !m.role).length, 2)
  r.handle('g2', { type: 'role' }); assert.equal(r.members[2].role, 'Audience')
  const late = make(); late.r.handle('host', { type: 'start' }); late.r.join('g9', { name: 'Late' }); assert.equal(late.r.members[2].role, 'Audience')
})
test('floods and oversized signals are dropped', () => {
  const { r, box } = make()
  for (let i = 0; i < 500; i++) r.handle('g1', { type: 'react', value: '🔥' })
  assert.ok(box.host.filter(m => m.type === 'react').length <= 60)
  r.handle('host', { type: 'signal', to: 'g1', data: 'x'.repeat(30000) }); assert.ok(!box.g1.some(m => m.type === 'signal'))
  for (const junk of [null, 5, 'x', [], {}, { type: '__proto__' }]) r.handle('host', junk)
})
test('a guest believes nothing odd from a host', () => {
  const good = { code: 'A1B2C3', mode: 'Duet', track: 3, time: 5, host: 'host', members: [{ id: 'host', name: 'A', role: '', score: 50, mic: true, votes: 1 }] }
  assert.deepEqual(cleanRoom(good, 18), good)
  const bad = change => cleanRoom({ ...structuredClone(good), ...change }, 18)
  for (const c of [{ code: '<b>' }, { mode: '<img src=x onerror=alert(1)>' }, { track: 99 }, { track: '1' }, { members: 'x' }, { members: [{ id: '"><script>', name: 'x' }] }, { host: 'nobody' }]) assert.equal(bad(c), null)
  const m = bad({ members: [{ id: 'host', name: 'x'.repeat(99), role: '<b>', score: 1e9, votes: -4, mic: 'yes' }] }).members[0]
  assert.deepEqual(m, { id: 'host', name: 'x'.repeat(22), role: 'Audience', score: 100, votes: 0, mic: true })
  assert.equal(cleanName('\u202eevil\n'), 'evil'); assert.equal(cleanName('  '), 'Guest')
})
