// The rules of a room, without any network: who sings, when a round runs, scores and votes.
// The host's browser owns one RoomCore. Guests send messages and get the whole room back after every change.

export const MODES = ['Open mic', 'Duet', 'Battle']
export const EMOJI = ['🔥', '💜', '👏', '🎤']
export const SEATS = 8, ROUND_MS = 60_000, LEAD_MS = 7_000
const ID = /^[\w-]{1,64}$/, CODE = /^[A-F0-9]{6}$/

export const isCode = s => CODE.test(s)
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 22) || 'Guest'
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(3))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()

export class RoomCore {
  /** post(id, message) delivers to one member. */
  constructor({ code, mode, tracks, post, now = Date.now }) {
    Object.assign(this, { code, tracks, post, now, mode: MODES.includes(mode) ? mode : MODES[0], track: 0, time: 0, members: [], votes: new Map() })
  }
  get active() { return this.time > 0 && this.now() < this.time + ROUND_MS }
  #singers() { return this.members.filter(m => !m.role) }

  join(id, { name, watch } = {}) {
    if (!ID.test(id) || this.members.some(m => m.id === id)) return false
    if (this.members.length >= SEATS) { this.post(id, { type: 'error', text: 'This room is full.' }); return false }
    const first = !this.members.length
    const full = this.mode === 'Duet' && this.#singers().length >= 2
    this.members.push({ id, name: cleanName(name), role: !first && (watch || full || this.active) ? 'Audience' : '', score: null, mic: false, count: 0, since: 0 })
    this.post(id, { type: 'id', id })
    this.update()
    return true
  }
  leave(id) {
    const before = this.members.length
    this.members = this.members.filter(m => m.id !== id)
    this.votes.delete(id)
    for (const [voter, who] of this.votes) if (who === id) this.votes.delete(voter)
    if (this.members.length && this.members.length < before) this.update()
  }
  handle(id, m) {
    const me = this.members.find(x => x.id === id)
    if (!me || !m || typeof m !== 'object') return
    const now = this.now()
    if (now - me.since > 1000) { me.since = now; me.count = 0 }
    if (++me.count > 60) return
    const host = this.members[0] === me
    switch (m.type) {
      case 'ping': return this.post(id, { type: 'pong', at: Number(m.at) || 0, now })
      case 'signal': {
        if (m.to === id || !this.members.some(x => x.id === m.to) || JSON.stringify(m.data ?? null).length > 20_000) return
        return this.post(m.to, { type: 'signal', from: id, data: m.data })
      }
      case 'react': if (EMOJI.includes(m.value)) this.#all({ type: 'react', name: me.name, value: m.value }); return
      case 'mic': me.mic = !!m.value; break
      case 'pick':
        if (!host || this.active || !Number.isInteger(m.value) || m.value < 0 || m.value >= this.tracks) return
        this.track = m.value; this.#clear(); this.time = 0; break
      case 'start':
        if (!host || this.active || !this.#singers().length) return
        this.#clear(); this.time = now + LEAD_MS; break
      case 'score':
        if (me.role || me.score !== null || !this.time || now < this.time + ROUND_MS - 2500 || !Number.isFinite(m.value)) return
        me.score = Math.round(Math.max(0, Math.min(100, m.value))); break
      case 'vote':
        if (!this.time || m.value === id || !this.members.some(x => x.id === m.value && !x.role)) return
        this.votes.set(id, m.value); break
      case 'role':
        if (this.active || (me.role && this.mode === 'Duet' && this.#singers().length >= 2)) return
        me.role = me.role ? '' : 'Audience'; break
      default: return
    }
    this.update()
  }
  #clear() { this.votes.clear(); for (const m of this.members) m.score = null }
  #all(msg) { for (const m of this.members) this.post(m.id, msg) }
  view() {
    const votes = [...this.votes.values()]
    return {
      type: 'room', code: this.code, mode: this.mode, host: this.members[0]?.id, track: this.track, time: this.time,
      members: this.members.map(({ id, name, role, score, mic }) => ({ id, name, role, score, mic, votes: votes.filter(v => v === id).length })),
    }
  }
  update() { this.#all(this.view()) }
}

/** A room as a guest may show it. The host is somebody else's browser, so nothing it says is taken on trust. */
export function cleanRoom(m, tracks) {
  if (!m || !CODE.test(m.code) || !MODES.includes(m.mode) || !Array.isArray(m.members) || !Number.isInteger(m.track) || m.track < 0 || m.track >= tracks) return null
  const members = m.members.slice(0, SEATS).filter(x => x && ID.test(x.id)).map(x => ({
    id: x.id, name: cleanName(x.name), role: x.role ? 'Audience' : '', mic: !!x.mic,
    score: Number.isFinite(x.score) ? Math.round(Math.max(0, Math.min(100, x.score))) : null,
    votes: Number.isInteger(x.votes) ? Math.max(0, Math.min(SEATS, x.votes)) : 0,
  }))
  if (!members.some(x => x.id === m.host)) return null
  return { code: m.code, mode: m.mode, track: m.track, time: Number.isFinite(m.time) ? m.time : 0, host: m.host, members }
}
