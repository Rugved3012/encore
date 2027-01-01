// Discover, My library, the song options and adding your own files.
import { $, act, cover, db, dialog, esc, fmt, notice, on, pop, save } from './core.js'
import { icon } from './icons.js'
import { CATALOGUE, songs } from './songs.js'
import { parseLyrics, toLrc } from './lyrics.js'
import { begin } from './stage.js'
import { modeCards, muteAway, room, roomsPage } from './room.js'
import { appleReady, playLibrary } from './apple.js'

const main = $('main'), search = $('#search')
const PAGES = [['Discover', 'compass'], ['Rooms', 'users'], ['My library', 'library']]
export let page = 'Discover'
let tab = 'Saved', genre = '', language = '', filters = false, order = 0

export function go(next) {
  if (next !== 'Rooms') muteAway()
  page = next; search.value = ''; genre = language = ''; filters = false
  render(); scrollTo(0, 0)
}

export function render() {
  $('nav').innerHTML = PAGES.map(([n, i]) => `<button ${page === n ? 'class="on" aria-current="page"' : ''} ${act('go', n)}>${icon(i)}${n}${n === 'Rooms' && room ? '<i class="dot" title="You are in a room"></i>' : ''}</button>`).join('')
  if (page === 'Rooms') { main.innerHTML = roomsPage(); return }
  const head = page === 'Discover'
    ? `<section class="hero"><div class="eyebrow">${icon('audio-lines')} Encore karaoke</div><h1>Sing your<br><em>heart out.</em></h1><p class="lead">Press a song. It plays, the words light up, you sing.</p><div class="actions"><button class="primary" ${act('pickSong')}>${icon('mic-vocal')} Start singing</button><button class="secondary" ${act('roomBox', 'create')}>${icon('users')} Sing with friends</button></div></section>`
    : `<section class="page"><h2>My library</h2><div class="filters" role="group" aria-label="Show">${['Saved', 'Added', 'Performances'].map(t => `<button class="bubble ${tab === t ? 'on' : ''}" aria-pressed="${tab === t}" ${act('tab', t)}>${t}</button>`).join('')}</div></section>`
  main.innerHTML = `${head}<div class="line section"><h2 id="heading"></h2><div class="row" id="tools"><button class="bubble ${filters ? 'on' : ''}" aria-expanded="${filters}" ${act('filters')}>${icon('sliders')}<span>Filters</span></button><button class="bubble" ${act('shuffle')}>${icon('shuffle')}<span>Shuffle</span></button></div></div><div id="filter"></div><div id="results"></div>${page === 'Discover' ? modeCards() : ''}`
  results()
}

const card = s => `<article class="card">${cover(s, '', `<button class="open" aria-label="Sing ${esc(s.title)}" ${act('sing', s.id)}></button><span class="time">${fmt(s.duration)}</span><span class="circle play" aria-hidden="true">${icon('play')}</span><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`)}
  <div class="line caption"><button class="truncate" ${act('sing', s.id)}>${esc(s.title)}</button>${s.id < CATALOGUE ? `<button aria-label="Save ${esc(s.title)}" aria-pressed="${db.likes.includes(s.id)}" class="mini ${db.likes.includes(s.id) ? 'liked' : ''}" ${act('like', s.id)}>${icon('heart')}</button>` : ''}<button aria-label="Options for ${esc(s.title)}" class="mini" ${act('setup', s.id)}>${icon('more')}</button></div>
  <p class="truncate">${esc(s.artist)} · ${s.lang}</p></article>`

function results() {
  const library = page === 'My library', q = search.value.trim().toLowerCase(), past = library && tab === 'Performances'
  const plain = !q && !library && !filters && !order
  $('#heading').textContent = q ? 'Search results' : library ? tab : 'In the spotlight'
  $('#tools').hidden = past
  const hero = $('.hero'); if (hero) hero.hidden = !!q
  const pick = (key, label, value) => `<select id="${key}" aria-label="${label}"><option value="">${label}</option>${[...new Set(songs.map(s => s[key]))].map(x => `<option ${x === value ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`
  $('#filter').innerHTML = filters && !past ? `<div class="filters">${pick('lang', 'All languages', language)}${pick('genre', 'All genres', genre)}</div>` : ''
  const list = songs.filter(s => (!library || (tab === 'Added' ? s.id >= CATALOGUE : db.likes.includes(s.id))) && (!genre || s.genre === genre) && (!language || s.lang === language)
    && `${s.title} ${s.artist} ${s.genre} ${s.lang}`.toLowerCase().includes(q))
  if (order) list.sort((a, b) => Math.sin(order * 100 + a.id) - Math.sin(order * 100 + b.id))
  const shelf = i => plain && i === 6 ? '<h2 class="shelf">Arijit Singh essentials</h2>' : plain && i === 12 ? '<h2 class="shelf">English hits</h2>' : plain && i === CATALOGUE ? '<h2 class="shelf">Added by you</h2>' : ''
  const done = db.history.filter(x => x.title.toLowerCase().includes(q))
  const empty = (title, text) => `<div class="empty"><h3>${title}</h3><p>${text}</p><div class="actions"><button class="secondary" ${act('go', 'Discover')}>Browse songs</button><button class="primary" ${act('upload')}>${icon('upload')} Add your own</button></div></div>`
  $('#results').innerHTML = past
    ? done.length ? `<div class="panel">${done.map(x => `<div class="line member"><span class="grow"><b class="truncate">${esc(x.title)}</b><small>${esc(x.date)}</small></span><b class="score">${esc(x.grade)}</b></div>`).join('')}</div>` : empty('No performances yet', 'Sing with the mic on and your scores show up here.')
    : list.length ? `<div class="grid">${list.map((s, i) => shelf(i) + card(s)).join('')}</div>`
    : q || genre || language ? empty('Nothing found', 'Try another name, or add the song from your own files.')
    : tab === 'Saved' ? empty('Nothing saved yet', 'Tap the heart on a song to keep it here.') : empty('Nothing added yet', 'Add an audio file from this device. It never leaves it.')
}

/* ---- starting a song ---- */
export function sing(id, options) {
  const s = songs[id]
  if (!s) return
  if (appleReady() && s.apple && !s.url && !options) return playLibrary(s)
  begin(s, options)
}

function pickSong() {
  pop('What do you want to sing?', `<input id="find" type="search" placeholder="Song or artist" aria-label="Song or artist"><div id="picks"></div><button class="secondary full" ${act('upload')}>${icon('upload')} Add a song from this device</button>`)
  const show = () => {
    const q = $('#find').value.trim().toLowerCase()
    $('#picks').innerHTML = songs.filter(s => `${s.artist} ${s.title}`.toLowerCase().includes(q)).map(s => `<button class="row" ${act('sing', s.id)}>${cover(s)}<span class="grow"><b class="truncate">${esc(s.title)}</b><small>${esc(s.artist)}</small></span>${icon('play')}</button>`).join('') || '<p>Nothing found</p>'
  }
  $('#find').oninput = show
  show()
}

export function setup(s) {
  pop(esc(s.title), `<div class="recap">${cover(s)}<div><b>${esc(s.credits || s.artist)}</b><small>${esc(s.lang)} · ${esc(s.genre)} · ${fmt(s.duration)}</small></div></div>
    <label class="row check"><input type="checkbox" id="usemic" checked> Score my singing with the microphone</label>
    <label class="row check"><input type="checkbox" id="record"> Record me, only on this device</label>
    <button class="primary" ${act('launch', s.id)}>${icon('mic-vocal')} Take the stage</button>
    <details><summary>Other ways to play it</summary>
      <button class="secondary full" ${act('upload', s.id)}>${icon('upload')} ${s.url ? 'Choose another file' : 'Use my own audio file'}</button>
      <button class="secondary full" ${act('silent', s.id)}>${icon('volume')} I play it myself, just show the words</button>
      ${s.apple ? `<a class="secondary full" href="${s.apple}" target="_blank" rel="noopener">${icon('music')} Open in Apple Music ${icon('arrow-up-right')}</a>` : ''}</details>
    <details><summary>Use my own lyrics</summary><textarea id="words" aria-label="Lyrics" placeholder="[00:12.00] Timed lines or plain text"></textarea></details>
    ${s.slug ? `<button class="secondary full" ${act('copySong', s.id)}>${icon('link')} Copy a link to this song</button>` : ''}`)
  const mic = $('#usemic'), rec = $('#record')
  mic.onchange = () => { rec.disabled = !mic.checked; if (!mic.checked) rec.checked = false }
  if (s.own || s.id >= CATALOGUE) $('#words').value = toLrc(s.lines)
}
function takeWords(s) {
  const text = $('#words')?.value.trim()
  if (text) { s.lines = parseLyrics(text, s.duration); s.own = true }
}

/* ---- your own files ---- */
function upload(id) {
  const s = id === undefined ? null : songs[id]
  pop(s ? esc(s.title) : 'Add a song', `<p>The file is played from this device and is never uploaded. It stays until you close or reload the page.</p>
    <label class="field" for="file">Song or backing track</label><input type="file" id="file" accept="audio/*">
    ${s ? '' : '<label class="field" for="words">Lyrics, if you have them</label><textarea id="words" placeholder="One line at a time, or timed: [00:12.50] First line"></textarea><label class="field" for="lrc">Or a lyrics file</label><input type="file" id="lrc" accept=".lrc,.txt">'}
    <label class="row check"><input type="checkbox" id="reduce"> Turn the lead singer down <small>(works on many stereo songs)</small></label>
    <button class="primary" ${act('importFile', s ? s.id : '')}>${s ? 'Use this file' : 'Add song'}</button>`)
  if (!s) $('#lrc').onchange = async e => { if (e.target.files[0]) $('#words').value = await e.target.files[0].text() }
}
function importFile(id) {
  const f = $('#file').files[0]
  if (!f) return notice('Choose an audio file first.')
  const url = URL.createObjectURL(f), probe = new Audio(url), reduce = $('#reduce').checked, words = $('#words')?.value ?? ''
  const bad = () => { URL.revokeObjectURL(url); notice('This file will not play here. MP3, M4A and WAV usually do.') }
  probe.onerror = bad
  probe.onloadedmetadata = () => {
    const { duration } = probe
    if (!Number.isFinite(duration) || duration < 1) return bad()
    if (id !== '') {
      const s = songs[id]
      if (s.url) URL.revokeObjectURL(s.url)
      Object.assign(s, { url, reduce, duration })
      return setup(s)
    }
    const s = { id: songs.length, title: f.name.replace(/\.[^.]+$/, ''), artist: 'From this device', credits: '', lang: 'Yours', genre: 'Added', url, reduce, duration, local: true, lines: words.trim() ? parseLyrics(words, duration) : [] }
    songs.push(s)
    dialog.close(); tab = 'Added'; go('My library'); setup(s)
  }
}

on({
  go, pickSong, importFile,
  tab: t => { tab = t; render() },
  filters: () => { filters = !filters; if (!filters) genre = language = ''; render() },
  shuffle: () => { order = Math.random(); results() },
  sing: id => sing(Number(id)),
  setup: id => setup(songs[id]),
  upload: id => upload(id === undefined ? undefined : Number(id)),
  like: id => {
    id = Number(id)
    const at = db.likes.indexOf(id)
    if (at < 0) db.likes.push(id); else db.likes.splice(at, 1)
    save()
    const keep = document.activeElement?.dataset.a === String(id)
    results()
    if (keep) $(`[data-do="like"][data-a="${id}"]`)?.focus({ preventScroll: true })
  },
  launch: id => { const s = songs[id], mic = $('#usemic').checked, rec = $('#record').checked; takeWords(s); sing(s.id, { mic, rec }) },
  silent: id => { const s = songs[id]; takeWords(s); begin(s, { silent: true, mic: $('#usemic').checked, rec: $('#record').checked }) },
  copySong: async id => {
    const url = `${location.origin}/#${songs[id].slug}`
    try { await navigator.clipboard.writeText(url); notice('Link copied') } catch { notice(url, 9000) }
  },
  profile: () => pop('You', `<label class="field" for="name">Your name</label><input id="name" maxlength="22" value="${esc(db.name)}"><button class="primary" ${act('rename')}>Save</button>
    <p>Friends see this name in rooms. Your saved songs and scores stay in this browser.</p><button class="secondary full" ${act('applePanel')}>${icon('music')} Apple Music ${appleReady() ? '· connected' : ''}</button>`),
  rename: () => { db.name = $('#name').value.trim().slice(0, 22) || 'Guest'; save(); dialog.close(); if (room) notice('Friends see the new name when you next join a room.') },
})
search.addEventListener('input', () => { if (page !== 'Discover') { const q = search.value; go('Discover'); search.value = q; search.focus() } results() })
document.addEventListener('change', e => {
  if (e.target.id === 'lang') language = e.target.value; else if (e.target.id === 'genre') genre = e.target.value; else return
  results()
})
