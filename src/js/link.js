// How browsers in a room reach each other: PeerJS data channels, straight from browser to browser.
// Both kinds of link look the same to room.js: send(message), close(), onmessage, onclose(reason).
import { RoomCore, newCode } from './roomcore.js'

const PREFIX = 'encore-karaoke-2-'
const load = () => import('peerjs').then(m => m.Peer ?? m.default?.Peer ?? m.default)
const SILENT = 25_000

// Finds the way between two home networks. Strict mobile networks would need a relay (TURN) server of our own:
// PeerJS's public ones did not answer when tested in January 2027.
export const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]
const options = { debug: 0, config: { iceServers } }

export class HostLink {
  async open({ mode, name, tracks }, tries = 4) {
    const Peer = await load(), code = newCode()
    await new Promise((ok, fail) => {
      const peer = this.peer = new Peer(PREFIX + code, options)
      const timer = setTimeout(() => { peer.destroy(); fail(new Error('timeout')) }, 15_000)
      peer.on('open', () => { clearTimeout(timer); ok() })
      peer.on('error', e => { if (!this.core) { clearTimeout(timer); peer.destroy(); fail(e) } })
      peer.on('disconnected', () => this.#again())
      peer.on('connection', c => this.#guest(c))
    }).catch(e => {
      if (e.type === 'unavailable-id' && tries) return this.open({ mode, name, tracks }, tries - 1)
      throw e
    })
    if (this.core) return
    this.guests = new Map()
    this.core = new RoomCore({ code, mode, tracks, post: (id, m) => this.#post(id, m) })
    this.core.join('host', { name })
    this.watch = setInterval(() => { for (const [id, g] of this.guests) if (Date.now() - g.seen > SILENT) this.#drop(id) }, 5000)
  }
  #post(id, m) {
    if (id === 'host') return queueMicrotask(() => this.onmessage?.(m))
    const c = this.guests.get(id)?.conn
    if (c?.open) c.send(m)
  }
  #guest(conn) {
    if (!this.core) return conn.close()
    const id = conn.peer
    conn.on('data', m => {
      const g = this.guests.get(id)
      if (g?.conn === conn) { g.seen = Date.now(); return this.core.handle(id, m) }
      if (m?.type !== 'join') return
      if (g) this.#drop(id)
      this.guests.set(id, { conn, seen: Date.now() })
      if (!this.core.join(id, m)) { this.guests.delete(id); setTimeout(() => conn.close(), 400) }
    })
    conn.on('close', () => { if (this.guests.get(id)?.conn === conn) this.#drop(id) })
  }
  #drop(id) { const g = this.guests.get(id); this.guests.delete(id); g?.conn.close(); this.core.leave(id) }
  /** The meeting point was lost, not the guests: get back to it so that new guests can find the room. */
  #again(wait = 1000) {
    if (this.closed || this.peer.destroyed || !this.peer.disconnected) return
    try { this.peer.reconnect() } catch { /* next time */ }
    setTimeout(() => this.#again(Math.min(wait * 2, 30_000)), wait)
  }
  send(m) { this.core.handle('host', m) }
  close() {
    this.closed = true
    clearInterval(this.watch)
    for (const g of this.guests?.values() ?? []) if (g.conn.open) g.conn.send({ type: 'bye' })
    setTimeout(() => this.peer?.destroy(), 300)
  }
}

export class GuestLink {
  async open({ code, name, watch }) {
    Object.assign(this, { code, hello: { type: 'join', name, watch: !!watch } })
    await this.#connect()
    this.beat = setInterval(() => {
      if (this.conn?.open) this.send({ type: 'ping', at: Date.now() })
      if (Date.now() - this.seen > SILENT) this.#lost()
    }, 5000)
  }
  async #connect() {
    const Peer = await load()
    await new Promise((ok, fail) => {
      const peer = this.peer = new Peer(options)
      const stop = e => { clearTimeout(timer); peer.destroy(); fail(e) }
      const timer = setTimeout(() => stop(new Error('timeout')), 15_000)
      peer.on('error', e => { if (!this.conn?.open) stop(e) })
      peer.on('open', () => {
        const conn = this.conn = peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' })
        conn.on('open', () => { clearTimeout(timer); this.seen = Date.now(); conn.send(this.hello); ok() })
        conn.on('data', m => {
          this.seen = Date.now()
          if (m?.type === 'bye') { this.close(); return this.onclose?.('The host closed the room.') }
          this.onmessage?.(m)
        })
        conn.on('close', () => { if (this.conn === conn) this.#lost() })
      })
    })
    if (this.closed) this.peer.destroy()
  }
  async #lost() {
    if (this.closed || this.busy) return
    this.busy = true
    this.onwait?.()
    for (const wait of [300, 1500, 4000, 8000]) {
      await new Promise(r => setTimeout(r, wait))
      if (this.closed) return
      this.peer?.destroy()
      try { await this.#connect(); this.busy = false; return } catch { /* try again */ }
    }
    if (this.closed) return
    this.close()
    this.onclose?.('The connection to the room was lost.')
  }
  send(m) { if (this.conn?.open) this.conn.send(m) }
  close() { this.closed = true; clearInterval(this.beat); this.peer?.destroy() }
}

/** Why opening a link failed, in words for the person in front of it. */
export const reason = e => e?.type === 'peer-unavailable' ? 'No room with that code. Check it with your host.'
  : e?.message === 'timeout' ? 'The room did not answer. If a strict network is in the way, try the same Wi-Fi.'
  : 'Rooms cannot be reached right now. Check your connection and try again.'
