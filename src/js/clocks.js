// What the stage follows. Every clock has: currentTime, paused, duration, play(), pause(), onended.

/** A silent clock, for singing along to music that plays somewhere else. */
export class StageClock {
  constructor(duration) { this.duration = duration; this.at = 0; this.paused = true }
  get currentTime() { return Math.min(this.duration, this.at + (this.paused ? 0 : (performance.now() - this.from) / 1000)) }
  set currentTime(t) { this.at = t; this.from = performance.now(); if (!this.paused) this.#arm() }
  #arm() {
    clearTimeout(this.alarm)
    this.alarm = setTimeout(() => { this.pause(); this.onended?.() }, Math.max(0, this.duration - this.currentTime) * 1000)
  }
  async play() { this.from = performance.now(); this.paused = false; this.#arm() }
  pause() { this.at = this.currentTime; this.paused = true; clearTimeout(this.alarm) }
}

let api
export function youtube() {
  return api ??= new Promise((ok, fail) => {
    if (window.YT?.Player) return ok(window.YT)
    window.onYouTubeIframeAPIReady = () => ok(window.YT)
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => { api = null; fail(new Error('YouTube is not reachable')) }
    document.head.append(s)
  })
}

/** The official video, playing in its own visible player. */
export class VideoClock {
  #player; #raw = 0; #seen = 0; #shown = 0; #wish = .8
  constructor(id, duration, from = 0) {
    Object.assign(this, { id, duration, from, state: -1, pace: 0 })
    this.ready = new Promise((ok, fail) => { this.ok = ok; this.fail = fail })
    this.ready.catch(() => {})
  }
  async mount(el) {
    const YT = await youtube().catch(e => { this.fail(e); throw e })
    if (this.gone) return
    const box = el.appendChild(document.createElement('div'))
    this.#player = new YT.Player(box, {
      host: 'https://www.youtube-nocookie.com', videoId: this.id, width: '100%', height: '100%',
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0, iv_load_policy: 3, cc_load_policy: 0, start: Math.floor(this.from), origin: location.origin },
      events: {
        onReady: () => {
          const p = this.#player
          p.getIframe().title = 'YouTube player'
          this.duration = p.getDuration() || this.duration
          p.setVolume(this.#wish * 100)
          this.ok()
        },
        onStateChange: e => {
          this.state = e.data
          this.duration = this.#player.getDuration() || this.duration
          this.onstate?.(e.data)
          if (e.data === 0) this.onended?.()
        },
        onError: e => { const err = new Error('YouTube error ' + e.data); this.fail(err); this.onerror?.(err) },
      },
    })
  }
  get paused() { return this.state !== 1 && this.state !== 3 }
  /**
   * For a start at a set moment: creeps along at quarter speed without a sound until steer() says it is time.
   * By then the song is loaded and running, so everybody is in step from the first word.
   */
  async creep() {
    await this.ready.catch(() => {})
    if (this.gone || this.playing || !this.#player?.mute) return
    this.creeping = true
    this.#player.setVolume(0); this.#player.setPlaybackRate(.25); this.#player.playVideo()
  }
  /**
   * Keeps this player with the others, who are at second `want`. Call it a few times a second while the video plays.
   * It never jumps: YouTube can hold a jump back for many seconds. The song runs a little faster or slower instead.
   */
  steer(want) {
    const p = this.#player, off = want - this.currentTime
    if (this.state !== 1 || !p?.setPlaybackRate) return
    if (this.creeping) {
      if (off < -.05) return
      this.creeping = false; p.setPlaybackRate(1); p.setVolume(this.#wish * 100)
      return
    }
    if (this.pace ? (this.pace > 1 ? off < .1 : off > -.1) : false) { this.pace = 0; p.setPlaybackRate(1) }
    else if (Math.abs(off) > .4) { const pace = off > 4 ? 2 : off > 0 ? 1.25 : .75; if (pace !== this.pace) p.setPlaybackRate(this.pace = pace) }
  }
  get started() { return !!this.playing && (this.state === 1 || this.#raw > this.from + .2) }
  // The player reports its time a few times a second. In between, count on from the last report.
  get currentTime() {
    const raw = this.#player?.getCurrentTime?.() ?? this.from, now = performance.now()
    if (raw !== this.#raw) { this.#raw = raw; this.#seen = now }
    let t = this.state === 1 ? raw + Math.min(.6, (now - this.#seen) / 1000) * (this.creeping ? .25 : 1) : raw
    if (t < this.#shown && this.#shown - t < .5) t = this.#shown
    return this.#shown = t
  }
  set currentTime(t) { this.#shown = 0; this.#player?.seekTo?.(t, true) }
  set volume(v) { this.#wish = v; if (!this.creeping) this.#player?.setVolume?.(v * 100) }
  async play() {
    await this.ready
    if (this.gone) return
    this.playing = true
    if (!this.creeping) { this.#player.unMute(); this.#player.playVideo() }
  }
  pause() { this.#player?.pauseVideo?.() }
  destroy() { this.gone = true; try { this.#player?.destroy() } catch { /* already gone */ } this.#player = null }
}
