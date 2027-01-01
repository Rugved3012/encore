// Small things every part of the page needs.
import { icon } from './icons.js'

export const $ = s => document.querySelector(s)
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
export const fmt = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export const dialog = $('dialog')
export const stage = $('#stage')

/* ---- what this browser remembers ---- */
const KEY = 'encoreV2'
export const db = { name: 'Guest', likes: [], history: [] }
try {
  const old = JSON.parse(localStorage[KEY] ?? '{}')
  if (typeof old.name === 'string' && old.name) db.name = old.name.slice(0, 22)
  if (Array.isArray(old.likes)) db.likes = old.likes.filter(Number.isInteger)
  if (Array.isArray(old.history)) db.history = old.history.filter(x => x && typeof x.title === 'string').slice(0, 60)
} catch { /* storage is blocked or damaged: start fresh */ }

export function save() {
  try { localStorage[KEY] = JSON.stringify(db) } catch { /* private window */ }
  $('#profile').textContent = db.name.trim().split(/\s+/).slice(0, 2).map(x => [...x][0]).join('').toUpperCase()
}

/* ---- clicks: markup says data-do="name" and data-a="argument", modules register the names ---- */
const actions = {}
export const on = map => Object.assign(actions, map)
document.addEventListener('click', e => {
  const el = e.target.closest?.('[data-do]')
  if (!el || el.disabled) return
  actions[el.dataset.do]?.(el.dataset.a, el)
  if (e.detail && !stage.hidden) el.blur() // so that the space bar pauses the song and does not press this again
})
/** data-do plus an optional argument, safely quoted. */
export const act = (name, arg) => `data-do="${name}"${arg === undefined ? '' : ` data-a="${esc(arg)}"`}`

/* ---- messages and dialogs ---- */
let toastTimer
export function notice(text, ms = 3800) {
  clearTimeout(toastTimer)
  const inDialog = dialog.open && $('#err')
  const el = inDialog || $('#toast')
  el.textContent = text
  el.hidden = false
  toastTimer = setTimeout(() => { el.hidden = true }, ms)
}

export function pop(title, html, cls = '') {
  dialog.className = cls
  dialog.innerHTML = `<div class="line"><h2 id="dialogTitle">${title}</h2><button class="circle" aria-label="Close" ${act('closeDialog')}>${icon('x')}</button></div>${html}<div id="err" class="error" role="alert" hidden></div>`
  if (!dialog.open) dialog.showModal()
}
on({ closeDialog: () => dialog.close() })
// A press on the dark area around a dialog closes it.
dialog.addEventListener('pointerdown', e => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
})

export const cover = (song, cls = 'tiny', inner = '') =>
  `<div class="cover ${cls}"><img src="${song.local && !song.slug ? 'mark.svg' : `art/${song.slug}.webp`}" alt="" width="560" height="560" ${cls === 'tiny' ? 'decoding="sync"' : 'decoding="async" loading="lazy"'}>${inner}</div>`
