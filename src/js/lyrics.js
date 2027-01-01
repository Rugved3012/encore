// Lyrics: reading LRC or plain text, and fetching timed lines when a song starts. No words are stored in the project.

/** Returns [[second, words], ...] in order. Plain lines are spread evenly over the track. */
export function parseLyrics(text, duration) {
  const rows = String(text).split(/\r?\n/).map(x => x.trim()).filter(Boolean)
  const shift = Number(rows.join('\n').match(/^\[offset:\s*([+-]?\d+)\]/mi)?.[1] ?? 0) / 1000
  const timed = rows.flatMap(row => {
    const words = row.replace(/\[[^\]]*\]/g, '').replace(/<\d+:\d+(?:\.\d+)?>/g, '').replace(/\s+/g, ' ').trim()
    return [...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)].map(m => [Math.max(0, m[1] * 60 + Number(m[2].replace(':', '.')) - shift), words])
  })
  if (timed.some(x => x[1])) return timed.sort((a, b) => a[0] - b[0])
  const plain = rows.filter(x => !/^\[[a-z]+:.*\]$/i.test(x))
  return plain.map((words, k) => [k * duration / plain.length, words])
}

export const toLrc = lines => lines.map(([t, words]) =>
  `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}] ${words}`).join('\n')

const API = 'https://lrclib.net/api/'
async function ask(path) {
  const r = await fetch(API + path, { signal: AbortSignal.timeout(9000) })
  return r.ok ? r.json() : null
}

/** Timed lines for a catalogue song. Asks for the chosen entry first and searches for a twin if it has gone. */
export function fetchLyrics(song) {
  if (song.lines.length || !song.lrc) return Promise.resolve(song.lines)
  song.pending ??= (async () => {
    const fits = x => x?.syncedLyrics && Math.abs(x.duration - song.duration) < 3
    let hit = await ask('get/' + song.lrc).catch(() => null)
    if (!fits(hit)) {
      const found = await ask('search?' + new URLSearchParams({ track_name: song.title, artist_name: song.artist })).catch(() => null)
      hit = Array.isArray(found) ? found.find(fits) : null
    }
    if (hit && !song.lines.length) song.lines = parseLyrics(hit.syncedLyrics, song.duration)
    return song.lines
  })().finally(() => { song.pending = null })
  return song.pending
}
