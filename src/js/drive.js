// Lucid Dreams on a computer: a live 3D drive into the sunset with the lyrics rolling over the sky.
import { $, reduced, stage } from './core.js'

export const wideStage = () => matchMedia('(min-width: 960px) and (pointer: fine)').matches

export async function startDrive(u, alive) {
  stage.insertAdjacentHTML('afterbegin', '<canvas id="road"></canvas><div class="driveShade"></div><div id="roll" aria-live="off"></div>')
  poster(u)
  try {
    const { highway } = await import('./highway.js')
    if (!alive()) return
    u.road = highway($('#road'))
    u.road.render(0)
  } catch { stage.classList.add('static') } // no WebGL: the painted cover takes over
}

function poster(u) {
  const box = document.createElement('div')
  box.className = 'posterTitle'
  box.append(Object.assign(document.createElement('span'), { textContent: u.song.artist }), Object.assign(document.createElement('strong'), { textContent: u.song.title }))
  $('#roll').replaceChildren(box)
  u.rolled = null
}

export function driveFrame(u, t) {
  if (!reduced.matches && u.drawn !== t) { u.road?.render(t); u.drawn = t }
  const { lines } = u.song, { index, fill } = u.words ?? {}
  if (!lines.length || index === undefined) return
  const roll = $('#roll')
  if (u.fresh || u.rolled === null) {
    const before = u.rolled
    u.fresh = false; u.rolled = index
    const rows = []
    for (let j = index - 2; j <= index + 2; j++) {
      const row = document.createElement('div')
      row.textContent = j === -1 ? u.song.title : lines[j]?.[1] || (lines[j] ? '♪' : '')
      row.className = `verse v${Math.abs(j - index)}`
      rows.push(row)
    }
    roll.replaceChildren(...rows)
    for (const row of rows) { // shrink what does not fit its line
      let size = parseFloat(getComputedStyle(row).fontSize)
      while ((row.scrollHeight > row.clientHeight + 1 || row.scrollWidth > row.clientWidth + 2) && size > 14) row.style.fontSize = `${size -= 2}px`
    }
    if (!reduced.matches && index === before + 1) roll.animate([{ transform: 'translateY(8.7vh)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.16,.8,.22,1)' })
  }
  roll.style.setProperty('--fill', `${fill * 100}%`)
}
