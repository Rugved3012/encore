import { $, dialog, save, stage } from './core.js'
import { songs } from './songs.js'
import { isCode } from './roomcore.js'
import { hooks } from './stage.js'
import { go, page, render, setup, sing } from './library.js'
import { roomBox, view } from './room.js'
import { youtube } from './clocks.js'

Object.assign(hooks, { setup, sing, refresh: () => { if (page !== 'Discover') render() } })
Object.assign(view, { go, refresh: () => { if (page === 'Rooms' && !document.activeElement?.matches('#roomSong')) render() }, onRooms: () => page === 'Rooms' })

save()
render()

addEventListener('keydown', e => {
  if (e.key === '/' && !dialog.open && stage.hidden && !e.target.matches('input, textarea, select')) { e.preventDefault(); $('#search').focus() }
})

// Links: /?room=CODE opens the door of a room, /#lucid-dreams opens a song.
const invited = new URLSearchParams(location.search).get('room')?.toUpperCase()
const fromHash = () => { const s = songs.find(x => x.slug && `#${x.slug}` === location.hash); if (s) { history.replaceState(null, '', '/'); setup(s) } }
if (invited) { history.replaceState(null, '', '/'); if (isCode(invited)) roomBox(true, { code: invited }) } else fromHash()
addEventListener('hashchange', fromHash)

// Have the player ready by the time somebody presses a song.
addEventListener('pointerdown', () => youtube().catch(() => {}), { once: true, passive: true })
