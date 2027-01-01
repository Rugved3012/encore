// Live voice in a room: one direct connection to every other member, arranged through the host.
import { iceServers } from './link.js'

export class Voice {
  constructor(send, say) { this.peers = new Map(); this.send = send; this.say = say }
  get on() { return !!this.stream }
  get live() { return !!this.stream?.getAudioTracks()[0]?.enabled }

  /** Call after every change in the room, with the ids of the others. */
  sync(me, others) {
    this.me = me
    for (const id of this.peers.keys()) if (!others.includes(id)) this.#drop(id)
    if (this.stream) for (const id of others) this.#track(this.#peer(id))
  }
  async share(stream, others) { this.stream = stream; for (const id of others) this.#track(this.#peer(id)) }
  set(live) { const t = this.stream?.getAudioTracks()[0]; if (t) t.enabled = live }
  unlock() { for (const p of this.peers.values()) p.audio.play().catch(() => {}) }
  #track(p) { if (!p.pc.getSenders().some(s => s.track)) p.pc.addTrack(this.stream.getAudioTracks()[0], this.stream) }

  #peer(id) {
    let p = this.peers.get(id)
    if (p) return p
    const pc = new RTCPeerConnection({ iceServers })
    p = { id, pc, audio: new Audio(), queue: [], polite: this.me < id }
    this.peers.set(id, p)
    const tell = data => this.send({ type: 'signal', to: id, data })
    pc.onicecandidate = e => { if (e.candidate) tell({ ice: e.candidate.toJSON() }) }
    pc.ontrack = e => { p.audio.srcObject = e.streams[0]; p.audio.play().catch(() => this.say('Press Hear the room to listen.')) }
    pc.onnegotiationneeded = async () => {
      try { p.making = true; await pc.setLocalDescription(); tell({ desc: pc.localDescription.toJSON() }) } catch { /* closed meanwhile */ } finally { p.making = false }
    }
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { if (p.retried) this.say('Voice could not get through to one member. Try the same Wi-Fi.'); else { p.retried = true; pc.restartIce() } } }
    return p
  }
  async signal(from, data) {
    if (!data || typeof data !== 'object') return
    const p = this.#peer(from), { pc } = p
    if (data.desc) {
      const clash = data.desc.type === 'offer' && (p.making || pc.signalingState !== 'stable')
      p.ignore = clash && !p.polite
      if (p.ignore) return
      await pc.setRemoteDescription(data.desc)
      if (data.desc.type === 'offer') { await pc.setLocalDescription(); this.send({ type: 'signal', to: from, data: { desc: pc.localDescription.toJSON() } }) }
      for (const ice of p.queue.splice(0)) await pc.addIceCandidate(ice).catch(() => {})
    } else if (data.ice && !p.ignore) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.ice).catch(() => {}); else if (p.queue.length < 60) p.queue.push(data.ice)
    }
  }
  #drop(id) { const p = this.peers.get(id); this.peers.delete(id); p?.pc.close(); if (p) p.audio.srcObject = null }
  stop() { for (const id of [...this.peers.keys()]) this.#drop(id); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null }
}
