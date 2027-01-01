// What moves behind the lyrics: neon beams, a crowd, one kind of weather per song, and party poppers.
import { dialog, reduced, stage } from './core.js'

const HUES = [319, 16, 238, 161]
const TAU = Math.PI * 2
const wrap = (v, n) => ((v % n) + n) % n
/** A fixed random number from 0 to 1 for particle i. */
const chance = (i, k) => wrap(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453, 1)

/** Each scene draws from the song's time alone, so seeking and pausing just work. */
const weather = {
  petals: (g, w, h, t) => leaves(g, w, h, t, 46, i => `hsla(${342 + i % 5 * 5},88%,${58 + i % 4 * 6}%,.8)`),
  marigolds: (g, w, h, t) => leaves(g, w, h, t, 52, i => `hsla(${24 + i % 6 * 5},100%,${52 + i % 3 * 6}%,.85)`),
  rain(g, w, h, t) {
    g.lineWidth = 1.4; g.lineCap = 'round'
    for (let i = 0; i < 150; i++) {
      const d = .4 + i % 7 / 10, x = wrap(chance(i, 1) * (w + 80) - t * 60 * d, w + 80) - 40, y = wrap(chance(i, 2) * (h + 90) + t * 950 * d, h + 90) - 60
      g.strokeStyle = `rgba(190,225,255,${.12 + d * .28})`
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3 * d, y + 38 * d); g.stroke()
    }
  },
  stars(g, w, h, t) {
    for (let i = 0; i < 170; i++) {
      const x = (i * 139.4) % w, y = (i * 83.1) % (h * .85), a = .25 + .75 * Math.abs(Math.sin(t * (.5 + i % 5 * .22) + i))
      g.fillStyle = `hsla(${200 + i % 9 * 16},90%,88%,${a * .9})`
      g.beginPath(); g.arc(x, y, .6 + i % 4 * .55, 0, TAU); g.fill()
    }
    const k = t % 7 // a shooting star every seven seconds
    if (k < .8) {
      const n = Math.floor(t / 7), x = w * (.2 + (n * .37) % .6) + k * 420, y = h * (.08 + (n * .23) % .25) + k * 170
      const s = g.createLinearGradient(x, y, x - 130, y - 53)
      s.addColorStop(0, `rgba(255,255,255,${1 - k})`); s.addColorStop(1, 'transparent')
      g.strokeStyle = s; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 130, y - 53); g.stroke()
    }
  },
  mirrors(g, w, h, t) {
    for (let ring = 0; ring < 7; ring++) for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + t * (.16 + ring * .012) * (ring % 2 ? 1 : -1), r = (.16 + ring * .15) * Math.max(w, h)
      const x = w / 2 + Math.cos(a) * r, y = h * .3 + Math.sin(a) * r * .62, s = 5 + ring * 3.4
      g.fillStyle = `hsla(${262 + (i * 23 + ring * 40) % 110},100%,78%,${.16 + .28 * Math.abs(Math.sin(t * 1.3 + i + ring))})`
      g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-s, -s * .6, s * 2, s * 1.2); g.restore()
    }
  },
  fireflies(g, w, h, t) {
    for (let i = 0; i < 54; i++) {
      const x = wrap(i * 173.7 + Math.sin(t * .4 + i) * 60, w), y = h * (.18 + (i * .137) % .75) + Math.cos(t * .5 + i * 2) * 34
      const a = Math.max(0, Math.sin(t * .9 + i * 1.7)), s = 7 + i % 5 * 3
      const glow = g.createRadialGradient(x, y, 0, x, y, s)
      glow.addColorStop(0, `rgba(240,255,170,${a})`); glow.addColorStop(.3, `rgba(190,255,120,${a * .5})`); glow.addColorStop(1, 'transparent')
      g.fillStyle = glow; g.fillRect(x - s, y - s, s * 2, s * 2)
    }
  },
  embers(g, w, h, t) {
    for (let i = 0; i < 110; i++) {
      const d = .35 + i % 8 / 9, y = h - wrap(i * 53.9 + t * 95 * d, h + 40), x = wrap(i * 139.4 + Math.sin(t * 1.4 + i) * 22, w)
      g.fillStyle = `hsla(${14 + i % 5 * 8},100%,${56 + i % 3 * 9}%,${Math.min(1, y / h + .15) * .85})`
      g.beginPath(); g.arc(x, y, d * 2.6, 0, TAU); g.fill()
    }
  },
  dust(g, w, h, t, hue) {
    for (let i = 0; i < 90; i++) {
      const d = (i % 11 + 1) / 11, x = wrap(i * 139.4 + Math.sin(t * .6 + i) * 13, w), y = h - wrap(i * 73 + t * d * 34, h)
      g.fillStyle = i % 3 ? `hsla(${hue + i * 13},100%,70%,${.2 + d * .4})` : 'rgba(255,255,255,.4)'
      g.beginPath(); g.arc(x, y, d * 3.4, 0, TAU); g.fill()
    }
  },
}
function leaves(g, w, h, t, count, colour) {
  for (let i = 0; i < count; i++) {
    const d = .45 + i % 6 / 8, y = wrap(i * 71.3 + t * 62 * d, h + 60) - 30, x = wrap(i * 149.1 + Math.sin(t * .8 + i) * 46 + t * 14, w + 60) - 30
    g.save(); g.translate(x, y); g.rotate(t * .9 + i); g.scale(1, .45 + .4 * Math.sin(t * 2 + i * 2))
    g.fillStyle = colour(i); g.beginPath(); g.ellipse(0, 0, 11 * d, 7 * d, 0, 0, TAU); g.fill(); g.restore()
  }
}

// Beams and pools of light are drawn very small and stretched: that is what makes their edges soft.
const soft = document.createElement('canvas'), sg = soft.getContext('2d')
function lights(W, H, t, hue, pulse) {
  const w = soft.width = Math.ceil(W / 16), h = soft.height = Math.ceil(H / 16)
  sg.globalCompositeOperation = 'lighter'
  for (let j = 0; j < 9; j++) {
    const x = w * (j + .5) / 9, z = x + Math.sin(j + t * .63) * w * .45, k = hue + (j % 3 - 1) * 69 + 18 * Math.sin(t)
    const beam = sg.createLinearGradient(x, 0, z, h * .8)
    beam.addColorStop(0, `hsla(${k},100%,62%,${.42 + pulse * .4})`); beam.addColorStop(.45, `hsla(${k},100%,55%,${.1 + pulse * .12})`); beam.addColorStop(1, 'transparent')
    sg.fillStyle = beam
    sg.beginPath(); sg.moveTo(x - w * .004, -1); sg.lineTo(z - w * .1, h * .9); sg.lineTo(z + w * .1, h * .9); sg.lineTo(x + w * .004, -1); sg.fill()
  }
  for (let j = 0; j < 2; j++) {
    const x = w * j, y = h * (.73 + .12 * Math.sin(t + j)), pool = sg.createRadialGradient(x, y, 0, x, y, w * .46)
    pool.addColorStop(0, `hsla(${hue + j * 102},98%,56%,${.28 + pulse * .2})`); pool.addColorStop(1, 'transparent')
    sg.fillStyle = pool; sg.fillRect(0, 0, w, h)
  }
}

export function paint(u, t, theme) {
  const { canvas: c, g } = u, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5)
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  // A new line of lyrics lights the room up, and so does a loud voice or a loud file.
  let voice = 0
  if (u.buf) for (let i = 0; i < 1024; i += 16) voice += Math.abs(u.buf[i]) / 16
  const pulse = Math.min(1, .5 * Math.exp(-Math.max(0, t - u.hit) * 2.2) + voice * .8 + (u.level ?? 0) * .6)
  const hue = HUES[theme] + 26 * Math.sin(t * .75)
  lights(w, h, t, hue, pulse)
  g.globalCompositeOperation = 'screen'
  g.imageSmoothingQuality = 'high'
  g.drawImage(soft, 0, 0, w, h)
  g.globalCompositeOperation = 'source-over'
  ;(weather[u.song.scene] ?? weather.dust)(g, w, h, t, hue)
  crowd(g, w, h, t, pulse)
  trace(u, t)
  if (!reduced.matches && u.an && u.heard > 0 && t > (u.party ?? 8)) { u.party = t + 25; burst() }
}

function crowd(g, w, h, t, pulse) {
  g.fillStyle = '#080416d0'; g.strokeStyle = '#080416d8'; g.lineCap = 'round'; g.lineWidth = 9
  for (let i = 0; i < w / 14; i++) {
    const x = i * 14, y = h - 13 - (i * 31) % 33 + Math.sin(t * 3 + i) * (3 + pulse * 6)
    g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill()
    g.beginPath(); g.ellipse(x, y + 38, 23, 32, 0, 0, TAU); g.fill()
    if (i % 4 === 1) { g.beginPath(); g.moveTo(x, y + 18); g.lineTo(x - 13, y - 8); g.lineTo(x + Math.sin(t * 2 + i) * 14, y - 38); g.stroke() }
  }
}

/** The voice as bars and a line, in the strip between the video and the words. */
function trace(u, t) {
  const box = document.getElementById('lane')
  if (!u.an || !box?.clientHeight) return
  const r = box.getBoundingClientRect(), { g } = u, mid = r.top + r.height / 2
  for (let i = 0; i < 64; i++) {
    const v = Math.min(1, Math.abs(u.buf[i * 15]) * 7), len = 3 + v * r.height * .8
    g.fillStyle = `hsla(${t * 34 + i * 4},95%,70%,.4)`
    g.fillRect(r.left + r.width * i / 64, mid - len / 2, Math.max(2, r.width / 200), len)
  }
  g.beginPath()
  let last = -9
  for (const [at, note] of u.frames.slice(-90)) {
    const x = r.right - (t - at) * r.width * .22, y = mid - Math.max(-20, Math.min(20, note - 62)) * r.height / 44
    if (x < r.left) continue
    if (at - last > .2) g.moveTo(x, y); else g.lineTo(x, y)
    last = at
  }
  g.strokeStyle = '#aafffd'; g.shadowColor = '#56ebff'; g.shadowBlur = 12; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(); g.shadowBlur = 0
}

/** Fireworks that end as confetti. On stage they stay behind the video and the words. */
export function burst(big = false) {
  if (reduced.matches) return
  const c = Object.assign(document.createElement('canvas'), { className: 'burst', width: innerWidth, height: innerHeight })
  ;(dialog.open ? dialog : stage.hidden ? document.body : stage).append(c)
  const g = c.getContext('2d'), start = performance.now(), { width: w, height: h } = c, rand = Math.random
  const colours = ['#ff3676', '#fff37b', '#52ffff', '#bc62ff', '#74ffbb']
  const sparks = Array.from({ length: big ? 350 : 104 }, (_, i) => {
    const n = i % 4, a = rand() * TAU, r = rand() * 220 + 50
    return { x: w * [.16, .78, .34, .64][n], y: h * [.25, .36, .16, .23][n], dx: r * Math.cos(a), dy: r * Math.sin(a), colour: colours[i % 5], delay: n * .21, life: rand() * .66 + .7 }
  })
  const step = now => {
    const t = (now - start) / 1000
    g.clearRect(0, 0, w, h)
    for (const p of sparks) {
      const a = t - p.delay
      if (a < 0 || a > p.life) continue
      const x = p.x + p.dx * a, y = p.y + p.dy * a + 125 * a * a
      g.globalAlpha = 1 - a / p.life; g.fillStyle = g.strokeStyle = p.colour
      if (a < .42) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.dx * .055, y - (p.dy + 250 * a) * .055); g.lineWidth = 2.6; g.stroke() }
      else { g.save(); g.translate(x, y); g.rotate(a * 8 + p.dx); g.fillRect(0, 0, 4, 8); g.restore() }
    }
    if (t < 2.2 && c.isConnected) requestAnimationFrame(step); else c.remove()
  }
  requestAnimationFrame(step)
}
