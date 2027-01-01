// Rooms: making one, joining one, and the page that shows it.
import { $, act, cover, db, dialog, esc, notice, on, pop, save } from './core.js'
import { icon } from './icons.js'
import { CATALOGUE, songs } from './songs.js'
import { EMOJI, MODES, ROUND_MS, cleanName, cleanRoom, isCode } from './roomcore.js'
import { GuestLink, HostLink, reason } from './link.js'
import { Voice } from './voice.js'
import { askMic, audio, begin, exitStage, hooks, session } from './stage.js'
import { burst } from './scenes.js'

export let room = null
let link, me, voice, lastRound = 0, clock = { skew: 0, rtt: Infinity }, after, waiting = false
/** Set by main.js. */
export const view = { go() {}, refresh() {}, onRooms: () => false }

const MODE_TEXT = { 'Open mic': 'Everybody sings', Duet: 'Take turns, line by line', Battle: 'The best score wins' }
const send = m => link?.send(m)
const hostNow = () => Date.now() + clock.skew
const others = () => room.members.filter(x => x.id !== me).map(x => x.id)
const self = () => room.members.find(x => x.id === me)
const inRound = () => room.time > 0 && hostNow() < room.time + ROUND_MS
export const inviteLink = () => `${location.origin}/?room=${room.code}`

export function roomBox(join, { mode = MODES[0], code = '' } = {}) {
  if (room) return view.go('Rooms')
  pop(join ? 'Join a room' : 'Create a room', `<label class="field" for="nick">Your name</label><input id="nick" maxlength="22" autocomplete="nickname" value="${esc(db.name === 'Guest' ? '' : db.name)}" placeholder="What friends call you">
    ${join ? `<label class="field" for="code">Room code</label><input id="code" class="code" value="${esc(code)}" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="A1B2C3"><label class="row check"><input type="checkbox" id="watch"> Just watch and cheer</label>`
      : `<fieldset class="modes"><legend class="field">What kind of room?</legend>${MODES.map(n => `<label><input type="radio" name="mode" value="${n}" ${n === mode ? 'checked' : ''}><span><b>${n}</b><small>${MODE_TEXT[n]}</small></span></label>`).join('')}</fieldset>`}
    <button class="primary" id="enter" ${act(join ? 'joinRoom' : 'createRoom')}>${join ? 'Join room' : 'Create room'}</button><small class="muted">Up to eight people. Keep the host's page open: the room lives there.</small>`)
}

async function enter(next, details) {
  const name = cleanName($('#nick').value), button = $('#enter'), label = button.textContent
  db.name = name; save(); audio()
  button.disabled = true; button.textContent = 'Connecting…'
  link?.close()
  link = next
  next.onmessage = m => { if (link === next) message(m) }
  next.onclose = text => { if (link === next) { link = null; leave(); notice(text, 6000) } }
  next.onwait = () => { waiting = true; notice('Connection lost. Getting back in…', 9000) }
  const given_up = () => { if (link === next && !room) { link = null; next.close() } }
  dialog.addEventListener('close', given_up, { once: true })
  try { await next.open({ ...details, name, tracks: CATALOGUE }) } catch (e) {
    if (link !== next) return
    link = null; next.close()
    notice(reason(e), 7000)
    if (button.isConnected) { button.disabled = false; button.textContent = label }
  }
}

function message(m) {
  if (!m || typeof m !== 'object') return
  if (m.type === 'id' && typeof m.id === 'string') {
    me = m.id; clock = { skew: 0, rtt: Infinity }
    for (let i = 0; i < 5; i++) setTimeout(() => send({ type: 'ping', at: Date.now() }), i * 250)
  } else if (m.type === 'pong') { // the quickest answer gives the best clock
    const now = Date.now(), rtt = now - m.at
    if (rtt >= 0 && rtt < clock.rtt && Number.isFinite(m.now)) clock = { rtt, skew: m.now - (m.at + now) / 2 }
  } else if (m.type === 'error') {
    link?.close(); link = null; notice(String(m.text).slice(0, 80))
    const b = $('#enter'); if (b) { b.disabled = false; b.textContent = 'Join room' }
  } else if (m.type === 'react' && EMOJI.includes(m.value)) cheer(cleanName(m.name), m.value)
  else if (m.type === 'signal' && room?.members.some(x => x.id === m.from)) voice?.signal(m.from, m.data).catch(() => {})
  else if (m.type === 'room') {
    const next = cleanRoom(m, CATALOGUE)
    if (next && me && next.members.some(x => x.id === me)) changed(next)
  }
}

function changed(next) {
  const first = !room, moved = room && room.time !== next.time
  room = next
  if (first) {
    voice = new Voice(send, notice)
    dialog.close(); history.replaceState(history.state, '', '/'); view.go('Rooms')
  }
  if (waiting) { waiting = false; notice('You are back in the room.'); if (voice.live) send({ type: 'mic', value: true }) }
  voice.sync(me, others())
  if (room.time && room.time !== lastRound && inRound()) {
    lastRound = room.time
    if (session && !session.group) notice('The round is starting in your room.', 6000)
    else setTimeout(() => round(), 0)
  }
  if (moved || first) { clearTimeout(after); if (inRound()) after = setTimeout(view.refresh, room.time + ROUND_MS + 200 - hostNow()) }
  if (view.onRooms()) view.refresh()
}

function round() {
  if (!room || session || !inRound()) return
  if (dialog.open) dialog.close()
  if (!view.onRooms()) view.go('Rooms')
  begin(songs[room.track], { group: { at: room.time - clock.skew, stream: !self()?.role && voice.live ? voice.stream : null } })
}

function cheer(name, emoji) {
  burst()
  const b = document.createElement('div')
  b.textContent = `${emoji} ${name}`
  $('#bubbles').append(b)
  setTimeout(() => b.remove(), 2900)
}

function leave() {
  if (session?.group) exitStage()
  link?.close(); link = null
  voice?.stop(); voice = null
  room = null; me = null; lastRound = 0; waiting = false
  clearTimeout(after)
  view.go('Rooms')
}
addEventListener('pagehide', () => { if (link instanceof HostLink) link.close() })

async function shareMic() {
  if (!voice) return
  const v = voice
  if (v.on) v.set(!v.live)
  else {
    try {
      const stream = await askMic()
      if (voice !== v) return stream.getTracks().forEach(t => t.stop())
      await v.share(stream, others())
    } catch { return notice('No microphone. Allow it in the browser to talk and to score.') }
  }
  send({ type: 'mic', value: v.live })
}
/** Leaving the page a friend expects you on must never keep an open microphone. */
export function muteAway() {
  if (!voice?.live) return
  voice.set(false); send({ type: 'mic', value: false }); notice('Your room microphone is muted.')
}

const reactions = () => EMOJI.map(e => `<button class="circle" aria-label="Send ${e}" ${act('react', e)}>${e}</button>`).join('')
Object.assign(hooks, {
  reactions,
  roundScore: value => setTimeout(() => send({ type: 'score', value }), 0),
  backToRoom: () => view.go('Rooms'),
  turn: k => room?.mode === 'Duet' ? `${room.members.filter(x => !x.role)[Math.max(0, k) % 2]?.name ?? 'Both'} sings` : '',
})

export function roomsPage() {
  if (!room) {
    return `<section class="hero"><div class="eyebrow">${icon('users')} Karaoke rooms</div><h1>Pass the<br><em>mic.</em></h1><p class="lead">Same song, same second, on everybody's phone.</p><div class="actions"><button class="primary" ${act('roomBox', 'create')}>${icon('users')} Create room</button><button class="secondary" ${act('roomBox', 'join')}>Join with code</button></div></section>${modeCards()}`
  }
  const active = inRound(), host = room.host === me, mine = self(), song = songs[room.track], ranked = room.members.toSorted((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.votes - a.votes)
  return `<div class="line page"><h2>${room.mode}</h2><button class="secondary" ${act('leaveRoom')}>Leave room</button></div>
  <div class="split"><section class="panel"><div class="eyebrow">Room code</div><div class="line"><div class="code stat">${room.code}</div><button class="bubble" ${act('invite')}>${icon('link')} Invite friends</button></div>
    <div class="pickline">${cover(song)}<div><b class="truncate">${esc(song.title)}</b><small>${esc(song.artist)}</small></div></div>
    ${host ? `<label class="field" for="roomSong">Song for this round</label><select id="roomSong" ${active ? 'disabled' : ''}>${songs.slice(0, CATALOGUE).map(s => `<option value="${s.id}" ${s.id === song.id ? 'selected' : ''}>${esc(s.title)} · ${esc(s.artist)}</option>`).join('')}</select>` : ''}
    <p>${active ? 'The round is on.' : host ? 'A round is one minute of the song, starting just before the singing. It opens on every screen at once.' : 'The host starts the round. It opens here by itself.'}</p>
    <div class="actions">${active ? `<button class="primary" ${act('watchRound')}>${mine.role ? 'Watch live' : 'Join the round'}</button>` : host ? `<button class="primary" ${act('startRound')}>${icon('play')} Start the round</button>` : ''}
    ${active ? '' : `<button class="secondary" ${act('role')}>${mine.role ? 'I want to sing' : 'I will just watch'}</button>`}</div><div class="row reactions">${reactions()}</div></section>
  <section class="panel"><div class="line"><h3>In the room</h3><small>${room.members.length} of 8</small></div>${ranked.map((x, i) => `<div class="line member"><span class="avatar" style="--n:${i}">${esc([...x.name][0].toUpperCase())}</span><span class="grow"><b class="truncate">${esc(x.name)}${x.id === me ? ' (you)' : ''}</b><small>${[x.role || 'Singer', x.id === room.host && 'Host', x.mic && 'Mic on'].filter(Boolean).join(' · ')}</small></span>${x.score === null ? '' : `<b class="score">${x.score}%</b>`}${x.role || !room.time ? '' : `<button class="bubble" aria-label="Vote for ${esc(x.name)}" ${x.id === me ? 'disabled' : ''} ${act('vote', x.id)}>${icon('heart')} ${x.votes}</button>`}</div>`).join('')}
    <p>Share your mic to talk, to be heard and to get a score. Your voice goes straight to the people here and is not stored. Headphones stop the echo.</p>
    <div class="actions"><button class="${mine.mic ? 'secondary' : 'primary'}" ${act('shareMic')}>${icon(mine.mic ? 'mic-off' : 'mic')} ${mine.mic ? 'Mute mic' : 'Share mic'}</button><button class="secondary" ${act('hear')}>${icon('volume')} Hear the room</button></div></section></div>`
}
export const modeCards = () => `<section class="quick">${[['mic-vocal', 'Open mic', '#4a2050'], ['swords', 'Battle', '#54202f'], ['audio-lines', 'Duet', '#242c68']].map(([i, n, c]) => `<button style="--tone:${c}" ${act('roomMode', n)}>${icon(i)}<span>${n}<small>${MODE_TEXT[n]}</small></span>${icon('arrow-up-right')}</button>`).join('')}</section>`

async function invite() {
  const url = inviteLink()
  if (matchMedia('(pointer: coarse)').matches && navigator.share) return navigator.share({ title: 'Encore', text: `Sing with me. Room ${room.code}`, url }).catch(() => {})
  try { await navigator.clipboard.writeText(url); notice('Invite link copied') } catch { pop('Invite friends', `<p>Send them this link.</p><input readonly value="${esc(url)}" aria-label="Invite link">`) }
}

on({
  roomBox: kind => roomBox(kind === 'join'),
  roomMode: mode => roomBox(false, { mode }),
  createRoom: () => enter(new HostLink(), { mode: $('input[name=mode]:checked').value }),
  joinRoom: () => {
    const code = $('#code').value.trim().toUpperCase()
    if (!isCode(code)) return notice('The code has six characters: 0 to 9 and A to F.')
    enter(new GuestLink(), { code, watch: $('#watch').checked })
  },
  leaveRoom: leave, invite, shareMic,
  startRound: () => send({ type: 'start' }),
  watchRound: round,
  role: () => send({ type: 'role' }),
  vote: id => send({ type: 'vote', value: id }),
  react: e => send({ type: 'react', value: e }),
  hear: () => { audio(); voice?.unlock() },
})
document.addEventListener('change', e => { if (e.target.id === 'roomSong') send({ type: 'pick', value: Number(e.target.value) }) })
dialog.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#nick, #code')) { e.preventDefault(); $('#enter').click() } })
