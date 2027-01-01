// The stage: one song, from the press on its cover to the recap.
import { $, act, cover, db, dialog, esc, fmt, notice, on, pop, reduced, save, stage } from './core.js'
import { icon } from './icons.js'
import { StageClock, VideoClock } from './clocks.js'
import { fetchLyrics, parseLyrics, toLrc } from './lyrics.js'
import { noteName, pitch } from './pitch.js'
import { burst, paint } from './scenes.js'
import { driveFrame, startDrive, wideStage } from './drive.js'

export const ROUND = 60
export let session = null
let ctx, theme = 0, recording

/** Set by main.js: what happens around the stage. */
export const hooks = { setup() {}, refresh() {}, roundScore() {}, reactions: () => '', backToRoom() {}, turn: () => '' }

export function audio() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
export const askMic = () =>
  navigator.mediaDevices?.getUserMedia({ audio: { echoCancellation: true, autoGainControl: false, noiseSuppression: true } })
  ?? Promise.reject(new Error('no microphone here'))

/** Subtracts one side from the other, which removes what sits in the middle: most lead vocals. */
function reduceCentre(src) {
  const split = ctx.createChannelSplitter(2), left = ctx.createGain(), right = ctx.createGain(), sum = ctx.createGain()
  left.gain.value = .95; right.gain.value = -.85
  src.connect(split); split.connect(left, 0); split.connect(right, 1); left.connect(sum); right.connect(sum)
  return sum
}

/** In a round the video starts a second early and creeps in. Who comes late starts where the others will be by then. */
const videoStart = (from, group) => !group ? from : Date.now() > group.at + 2000 ? from + (Date.now() - group.at) / 1000 + 2 : Math.max(0, from - 1)

/**
 * Opens the stage. options: mic, rec, silent (music plays elsewhere), clock (Apple Music),
 * group ({ at: local time of the start, stream: room voice or null }).
 */
export async function begin(song, { mic = false, rec = false, silent = false, clock = null, group = null } = {}) {
  if (session) return
  const from = group ? song.cue ?? 0 : 0
  let a = clock
  if (!a && song.url) { a = new Audio(song.url); a.currentTime = from }
  if (!a && song.yt && !silent) a = new VideoClock(song.yt, song.duration, videoStart(from, group))
  if (!a) { a = new StageClock(group ? from + ROUND : song.duration); a.currentTime = from }
  const u = session = {
    song, a, group, from, kind: clock ? 'apple' : song.url ? 'file' : a instanceof VideoClock ? 'video' : 'silent',
    start: group ? group.at : Date.now(), offset: db.timing?.[song.slug] ?? 0,
    frames: [], values: [], points: 0, total: 0, heard: 0, last: 0, hit: -9, opened: performance.now(),
  }
  audio()
  if (dialog.open) dialog.close()
  draw(u)
  if (!history.state?.stage) history.pushState({ stage: true }, '')
  navigator.wakeLock?.request('screen').then(l => { session === u ? u.wake = l : l.release() }).catch(() => {})
  if (song.lrc) fetchLyrics(song).then(lines => {
    if (session === u && !lines.length) notice('Synced lyrics did not load. You can add your own under Lyrics.')
  })

  if (u.kind === 'file') {
    const src = ctx.createMediaElementSource(a), music = song.reduce ? reduceCentre(src) : src
    u.gain = ctx.createGain(); u.gain.gain.value = .8
    u.meter = ctx.createAnalyser(); u.meter.fftSize = 256; u.levels = new Uint8Array(128)
    music.connect(u.gain); u.gain.connect(ctx.destination); u.gain.connect(u.meter)
  }
  if (u.kind === 'video') {
    a.onstate = () => { if (session === u) playState(u) }
    a.onerror = () => videoFailed(u)
    a.mount($('#screen')).then(() => { if (group && group.at - Date.now() > 1500) a.creep() }).catch(() => videoFailed(u))
  }
  a.onended = () => { if (session === u) finish() }
  requestAnimationFrame(() => frame(u))

  if (group?.stream) attachMic(u, group.stream)
  else if (mic) await micOn(u)
  if (session !== u) return
  if (rec && u.input) startRecorder(u)
  const wait = u.start - Date.now()
  if (group && wait > 0) await new Promise(r => { u.timer = setTimeout(r, wait) })
  if (session !== u) return
  try {
    if (group && u.kind !== 'video' && Date.now() - u.start > 500) a.currentTime = from + (Date.now() - u.start) / 1000
    await a.play()
    if (session === u) { u.rec?.start(); playState(u) }
  } catch {
    if (session === u && u.kind !== 'video') { exitStage(); notice('The browser blocked playback. Press the song again.') }
  }
}

function videoFailed(u) {
  if (session !== u) return
  if (u.group) { // the round goes on without the video
    u.a.destroy()
    u.kind = 'silent'; u.a = new StageClock(u.from + ROUND); u.a.onended = () => { if (session === u) finish() }
    u.a.currentTime = u.from + Math.max(0, (Date.now() - u.start) / 1000)
    u.a.play(); $('#screen').remove()
    return notice('YouTube could not play here. The lyrics keep going.')
  }
  exitStage()
  hooks.setup(u.song)
  notice('YouTube could not play this song here. Use your own file, or play it elsewhere and sing along.', 7000)
}

/* ---- microphone and recording ---- */
function attachMic(u, stream) {
  u.input = ctx.createMediaStreamSource(stream)
  u.an = ctx.createAnalyser(); u.an.fftSize = 2048
  u.buf = new Float32Array(2048)
  u.input.connect(u.an)
  micButton(u)
}
async function micOn(u) {
  try {
    const stream = await askMic()
    if (session !== u) return stream.getTracks().forEach(t => t.stop())
    u.stream = stream
    attachMic(u, stream)
  } catch { if (session === u) notice('No microphone. Allow it in the browser to get a score.') }
}
function micOff(u) {
  u.input?.disconnect()
  u.stream?.getTracks().forEach(t => t.stop())
  u.input = u.an = u.buf = u.stream = null
  micButton(u)
}
function micButton(u) {
  const b = $('#mic')
  if (!b) return
  b.classList.toggle('live', !!u.an)
  b.setAttribute('aria-pressed', !!u.an)
  b.innerHTML = `${icon('mic')}<span id="grade">${u.an ? 'Listening' : 'Turn on mic'}</span>`
}
function startRecorder(u) {
  if (!window.MediaRecorder) return notice('This browser cannot record.')
  const dest = ctx.createMediaStreamDestination(), data = []
  u.input.connect(dest); u.gain?.connect(dest)
  u.rec = new MediaRecorder(dest.stream)
  u.rec.ondataavailable = e => data.push(e.data)
  u.rec.onstop = () => {
    if (!u.keep) return
    if (recording) URL.revokeObjectURL(recording)
    recording = URL.createObjectURL(new Blob(data, { type: u.rec.mimeType }))
    const box = $('#replay')
    if (box) box.innerHTML = `<audio controls src="${recording}"></audio><a class="secondary full" href="${recording}" download="Encore.${u.rec.mimeType.includes('mp4') ? 'm4a' : 'webm'}">${icon('download')} Save recording</a>`
  }
}

/* ---- the picture ---- */
function draw(u) {
  const { song, group, kind } = u, length = group ? ROUND : u.a.duration || song.duration
  u.drive = song.scene === 'drive' && wideStage()
  document.body.classList.add('onstage')
  behind(true)
  stage.className = `${u.drive ? 'driving' : ''} ${kind === 'video' ? 'withvideo' : ''}`
  stage.hidden = false
  const art = song.slug ? `<img class="backdrop" src="art/${song.slug}.webp" alt="">` : ''
  stage.innerHTML = `${u.drive ? '' : art}<canvas id="fx"></canvas>
  <div class="stagein">
    <div class="stagetop"><div class="who">${cover(song)}<div><b class="truncate">${esc(song.title)}</b><small class="truncate">${esc(song.artist)}</small></div></div>
      <div class="row"><span id="note"></span><button id="mic" class="bubble" ${group ? 'disabled' : act('stageMic')}></button><button class="circle" aria-label="Leave the stage" ${act('exitStage')}>${icon('x')}</button></div></div>
    <div class="show">${kind === 'video' ? '<div id="screen"></div>' : ''}<div id="lane" aria-hidden="true"></div>
      <div id="info" role="status"></div><div class="lyric"><span id="now"></span></div><div class="next" id="next"></div></div>
    <div class="transport">
      <div class="seekline"><small id="elapsed">0:00</small><input aria-label="Position in the song" id="seek" type="range" step=".1" value="0" min="0" max="${length}" ${group || kind === 'apple' ? 'disabled' : ''}><small id="length">${fmt(length)}</small></div>
      <div class="controls">
        <div class="row left"><button class="bubble" aria-label="Lyrics" ${act('lyrics')}>${icon('captions')}<span>Lyrics</span></button>
          <span class="timing"><button class="bubble" ${act('timing', -.25)}>Earlier</button><output id="delay">${delay(u)}</output><button class="bubble" ${act('timing', .25)}>Later</button></span>
          ${u.drive ? '' : `<button class="circle" aria-label="Change the lights" ${act('lights')}>${icon('light')}</button>`}</div>
        ${group ? '<span class="pill">Live round</span>' : `<button class="circle big" id="pause" aria-label="Pause" ${act('pause')}>${icon('pause')}</button>`}
        <div class="row right">${group ? `<span class="reactions">${hooks.reactions()}</span>` : ''}<button class="circle" aria-label="Party popper" ${act('popper')}>${icon('party')}</button>
          ${kind === 'video' || kind === 'file' ? `<label class="volume">${icon('volume')}<input id="volume" aria-label="Volume of the song" type="range" min="0" max="1" step=".01" value=".8"></label>` : ''}
          <button class="circle wide" aria-label="Full screen" ${act('full')}>${icon('maximize')}</button><button class="secondary" ${act('finish')}>${group ? 'Back<span class="more"> to room</span>' : 'Finish'}</button></div>
      </div></div></div>`
  micButton(u)
  u.canvas = $('#fx'); u.g = u.canvas.getContext('2d')
  $('#seek').oninput = e => { u.a.currentTime = +e.target.value; u.frames = [] }
  const vol = $('#volume')
  if (vol) vol.oninput = () => { if (u.gain) u.gain.gain.value = +vol.value; else u.a.volume = +vol.value }
  if (u.drive) startDrive(u, () => session === u)
}
/** While the stage is up, the page behind it is out of reach for keys and screen readers. */
const behind = off => { for (const el of document.querySelectorAll('header, main, footer')) el.inert = off }
const delay = u => `${u.offset > 0 ? '+' : ''}${u.offset}s`

function playState(u) {
  const b = $('#pause')
  if (!b) return
  b.innerHTML = icon(u.a.paused ? 'play' : 'pause')
  b.setAttribute('aria-label', u.a.paused ? 'Play' : 'Pause')
  if (u.rec) { if (u.a.paused && u.rec.state === 'recording') u.rec.pause(); else if (!u.a.paused && u.rec.state === 'paused') u.rec.resume() }
}
export function togglePause() {
  const u = session
  if (!u || u.group) return
  if (u.a.paused) u.a.play().catch(() => notice('The song could not go on.')); else u.a.pause()
  if (u.kind !== 'video') playState(u)
}

const score = u => Math.round(u.points / Math.max(1, u.heard) * 100)

function status(u, t) {
  const left = Math.ceil((u.start - Date.now()) / 1000)
  if (u.group && left > 0) return `Starting in ${left}`
  if (u.kind === 'video' && !u.a.started) {
    return performance.now() - u.opened > 7000 + Math.max(0, left) * 1000 ? 'If nothing plays, press play on the video' : 'Loading the song…'
  }
  if (u.kind === 'video' && u.a.state === 3) return 'YouTube is loading this part…'
  const who = u.group ? hooks.turn(u.index ?? 0) : ''
  const parts = [u.rec?.state === 'recording' && '● Recording', who, u.kind === 'silent' && !u.group && 'Play the song on your side', u.kind === 'apple' && 'Apple Music']
  return parts.filter(Boolean).join('   ·   ')
}

/** What to show at time t: the line, how much of it is sung, and what follows. */
export function cueAt(lines, t, duration) {
  const index = lines.findLastIndex(l => l[0] <= t), line = lines[index], next = lines[index + 1]
  const end = next?.[0] ?? duration, gap = Math.max(.1, end - (line?.[0] ?? 0))
  // Long rests must not stretch the sweep: a line is sung in about a second plus a little for each letter.
  const length = line ? Math.min(gap, 1 + line[1].length * .1) : gap
  let text = line?.[1] ?? '', fill = line ? Math.min(1, (t - line[0]) / length) : 0
  const rest = end - t
  if (!text && next) { // nothing to sing: a note, then three dots that count you in
    text = rest < 3 ? '●'.repeat(Math.ceil(rest)) : '♪'
    fill = 0
  }
  return { index, text, fill, next: lines.slice(index + 1).find(l => l[1])?.[1] ?? '' }
}

function frame(u) {
  if (u !== session) return
  const { a, song } = u, t = a.currentTime, now = performance.now()
  if (u.group) {
    const passed = (Date.now() - u.start) / 1000, want = u.from + passed
    if (passed >= ROUND) return finish()
    if (passed > 0 && now - (u.steered ?? 0) > (a.creeping ? 0 : 200)) {
      u.steered = now
      if (u.kind === 'video') a.steer(want); else if (!a.paused && Math.abs(t - want) > .45) a.currentTime = want
    }
  }
  const running = !a.paused && (u.kind !== 'video' || a.state === 1)
  if (now - u.last > 50) {
    u.last = now
    const words = cueAt(song.lines, t - u.offset, a.duration || song.duration)
    if (words.index !== u.index) { u.index = words.index; u.hit = t; u.fresh = true }
    u.words = words
    if (!u.drive) {
      const el = $('#now'), text = song.lines.length ? words.text : song.title
      if (el.textContent !== text) { el.textContent = text; el.parentElement.classList.toggle('long', text.length > 38) }
      el.style.setProperty('--pct', song.lines.length ? `${words.fill * 100}%` : '0%')
      $('#next').textContent = song.lines.length ? words.next : song.artist
    }
    const at = u.group ? Math.max(0, t - u.from) : t, seek = $('#seek')
    $('#elapsed').textContent = fmt(at)
    if (!seek.matches(':active')) seek.value = at
    if (!u.group && a.duration && Math.abs(seek.max - a.duration) > .5) { seek.max = a.duration; $('#length').textContent = fmt(a.duration) }
    $('#info').textContent = status(u, t)
    listen(u, t, running)
    if (u.meter) { u.meter.getByteFrequencyData(u.levels); u.level = u.levels.slice(0, 10).reduce((s, v) => s + v, 0) / 2550 }
  }
  if (u.drive) driveFrame(u, t); else paint(u, reduced.matches ? 0 : t, theme)
  requestAnimationFrame(() => frame(u))
}

function listen(u, t, running) {
  let note = null
  if (u.an && running) {
    u.an.getFloatTimeDomainData(u.buf)
    note = pitch(u.buf, ctx.sampleRate)
    u.total++
    if (note !== null) {
      const off = Math.abs(note - Math.round(note))
      u.values.push(note); u.points += Math.max(0, 1 - off * 1.6); u.heard++; u.frames.push([t, note])
      if (u.frames.length > 400) u.frames.splice(0, 200)
      $('#note').textContent = `${noteName(note)} ${off < .18 ? 'in tune' : note > Math.round(note) ? 'sharp' : 'flat'}`
    }
  }
  if (note === null) $('#note').textContent = ''
  if (u.an) $('#grade').textContent = u.heard > 5 ? `${score(u)}%` : 'Listening'
}

/* ---- leaving ---- */
function cleanup(u) {
  session = null
  clearTimeout(u.timer)
  u.a.onended = null
  u.a.pause()
  u.a.destroy?.()
  if (u.rec && u.rec.state !== 'inactive') u.rec.stop()
  u.input?.disconnect(); u.gain?.disconnect()
  u.stream?.getTracks().forEach(t => t.stop())
  u.road?.dispose()
  u.wake?.release().catch(() => {})
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  stage.hidden = true; stage.innerHTML = ''; stage.className = ''
  document.body.classList.remove('onstage')
  behind(false)
  if (history.state?.stage) history.back()
}
export function exitStage() {
  if (!session) return
  cleanup(session)
  hooks.refresh()
}
addEventListener('popstate', () => { if (session) { if (dialog.open) dialog.close(); exitStage() } })

export function finish() {
  const u = session
  if (!u) return
  const graded = u.heard > 5, grade = graded ? `${score(u)}%` : 'Just for fun', vals = u.values.toSorted((a, b) => a - b)
  const at = p => noteName(vals[Math.floor(vals.length * p)]), range = vals.length > 10 ? `${at(.04)} – ${at(.96)}` : ''
  const sung = u.group ? Math.max(0, u.a.currentTime - u.from) : u.a.currentTime
  if (u.group && graded) hooks.roundScore(score(u))
  u.keep = true
  cleanup(u)
  if (graded) {
    db.history.unshift({ title: u.song.title, slug: u.song.slug, grade, date: new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) })
    db.history.length = Math.min(db.history.length, 60)
    save()
  }
  hooks.refresh()
  const voiced = u.heard / Math.max(1, u.total)
  const advice = !graded ? 'Turn on the mic next time and Encore scores how steadily you hit the notes.'
    : voiced < .35 ? 'You were quiet for most of it. Sing through to the ends of the lines.'
    : score(u) > 78 ? 'Strong control. Now try softer starts without losing the note.'
    : 'Hold the long vowels and listen for the note to settle before you move on.'
  pop(graded ? 'What a show' : 'Nice one', `<div class="recap">${cover(u.song)}<div><b>${esc(u.song.title)}</b><small>${esc(u.song.artist)} · ${fmt(sung)}</small></div></div>
    <div class="result"><div class="stat">${grade}</div>${range ? `<small>Your range today<br><b>${range}</b></small>` : ''}</div>
    <p>${advice}</p>${graded ? `<small class="muted">Scores how close you are to the nearest note, not to the original melody. Voice heard ${Math.round(voiced * 100)}% of the time.</small>` : ''}
    <div id="replay"></div>
    <div class="actions stack">${u.group ? `<button class="primary" ${act('backToRoom')}>Back to the room</button>` : `<button class="primary" ${act('again', u.song.id)}>${icon('mic-vocal')} Sing it again</button>`}
    ${graded ? `<button class="secondary" ${act('scorecard')}>${icon('download')} Save scorecard</button>` : ''}</div>`)
  card = { song: u.song, grade, range }
  setTimeout(() => burst(true), 60)
}

let card
async function scorecard() {
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 675 }), g = c.getContext('2d')
  const bg = g.createLinearGradient(0, 0, 1200, 675)
  bg.addColorStop(0, '#170b20'); bg.addColorStop(.6, '#5a1250'); bg.addColorStop(1, '#d11a74')
  g.fillStyle = bg; g.fillRect(0, 0, 1200, 675)
  const art = new Image()
  art.src = card.song.slug ? `art/${card.song.slug}.webp` : 'mark.svg'
  await art.decode().catch(() => {})
  g.save(); g.beginPath(); g.roundRect(70, 150, 375, 375, 28); g.clip(); g.drawImage(art, 70, 150, 375, 375); g.restore()
  g.fillStyle = '#fff'
  const line = (text, size, y, alpha = 1) => { g.globalAlpha = alpha; g.font = `800 ${size}px Manrope, sans-serif`; g.fillText(text, 500, y, 640) }
  line(db.name, 34, 190, .8); line(card.song.title, 62, 262); line(card.song.artist, 32, 310, .7); line(card.grade, 150, 462)
  if (card.range) line(`Range ${card.range}`, 30, 518, .8)
  g.globalAlpha = .75; g.font = '800 30px Manrope, sans-serif'; g.fillText('encore', 70, 95)
  const l = document.createElement('a')
  l.download = 'Encore.png'; l.href = c.toDataURL(); l.click()
}

/* ---- lyrics while singing ---- */
function editLyrics() {
  const u = session
  if (!u) return
  if (!u.group && !u.a.paused) { u.a.pause(); u.resume = true }
  pop('Lyrics', `<p>Too early or too late? Move them a little.</p>
    <div class="row centre"><button class="bubble" ${act('timing', -.25)}>Earlier</button><output id="delay2">${delay(u)}</output><button class="bubble" ${act('timing', .25)}>Later</button></div>
    <details ${u.song.lines.length ? '' : 'open'}><summary>Use your own lyrics</summary><textarea id="linesText" aria-label="Lyrics" placeholder="[00:08.20] First line"></textarea>
    <label class="field" for="lyricsFile">Or open an .lrc file</label><input id="lyricsFile" type="file" accept=".lrc,.txt"><button class="secondary full" ${act('applyLyrics')}>Use these</button></details>`)
  $('#linesText').value = u.song.local || u.song.own ? toLrc(u.song.lines) : ''
  $('#lyricsFile').onchange = async e => { if (e.target.files[0]) $('#linesText').value = await e.target.files[0].text() }
}
dialog.addEventListener('close', () => {
  const u = session
  if (u?.resume) { u.resume = false; u.a.play().catch(() => {}); if (u.kind !== 'video') setTimeout(() => playState(u)) }
})
function timing(by) {
  const u = session
  if (!u) return
  u.offset = Math.round((u.offset + Number(by)) * 100) / 100
  if (u.song.slug) { db.timing = { ...db.timing, [u.song.slug]: u.offset }; save() }
  for (const id of ['#delay', '#delay2']) if ($(id)) $(id).textContent = delay(u)
}

on({
  exitStage, finish, pause: togglePause, timing, lyrics: editLyrics, scorecard,
  lights: () => { theme = (theme + 1) % 4 },
  popper: () => burst(true),
  full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(),
  stageMic: () => { const u = session; if (!u) return; if (u.an) micOff(u); else { audio(); micOn(u); notice('Headphones keep the song out of your score.') } },
  applyLyrics: () => {
    const u = session, lines = parseLyrics($('#linesText').value, u.a.duration || u.song.duration)
    if (!lines.length) return notice('Paste some lines first.')
    u.song.lines = lines; u.song.own = true; u.index = null
    dialog.close()
  },
  again: id => { dialog.close(); hooks.sing(Number(id)) },
  backToRoom: () => { dialog.close(); hooks.backToRoom() },
})
addEventListener('keydown', e => {
  if (!session || dialog.open || e.ctrlKey || e.metaKey || e.altKey) return
  const inField = e.target.matches?.('input, textarea, select'), onButton = e.target.matches?.('button, a')
  if (e.key === 'Escape') return exitStage()
  if (e.key === ' ' && !onButton) { e.preventDefault(); togglePause() }
  if (inField || session.group) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { session.a.currentTime = Math.max(0, session.a.currentTime + (e.key === 'ArrowLeft' ? -5 : 5)); session.frames = [] }
  if (e.key === 'm') $('#mic').click()
  if (e.key === 'f') $('[data-do="full"]').click()
})
