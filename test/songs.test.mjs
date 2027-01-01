import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { CATALOGUE, songs } from '../src/js/songs.js'
import { parseLyrics, toLrc } from '../src/js/lyrics.js'
import { pitch, noteName } from '../src/js/pitch.js'

test('every song has a cover, a video, timings and a store link of its own', () => {
  assert.equal(CATALOGUE, 18)
  for (const key of ['slug', 'yt', 'lrc', 'apple']) assert.equal(new Set(songs.map(s => s[key])).size, 18, key)
  for (const s of songs) {
    assert.ok(existsSync(`public/art/${s.slug}.webp`), s.slug)
    assert.match(s.yt, /^[\w-]{11}$/)
    assert.match(s.apple, /^https:\/\/music\.apple\.com\/in\/album\/[^?]+\?i=\d+$/)
    assert.ok(s.cue + 60 < s.duration, `${s.title}: a round fits`)
  }
  assert.equal(songs[0].title, 'Lucid Dreams')
  assert.equal(songs.filter(s => s.lang === 'Hindi').length, 7)
})
test('timed lyrics: order, repeated lines, offsets, rests and word tags', () => {
  assert.deepEqual(parseLyrics('[ar:Someone]\n[00:03.55] B\n[00:01][01:00.3] A', 100), [[1, 'A'], [3.55, 'B'], [60.3, 'A']])
  assert.deepEqual(parseLyrics('[offset:+500]\n[00:02.00] A\n[00:04.00]', 100), [[1.5, 'A'], [3.5, '']])
  assert.deepEqual(parseLyrics('[00:01.00] <00:01.00> one <00:01.50> two', 9)[0][1], 'one two')
})
test('plain lyrics are spread over the song and survive a round trip', () => {
  assert.deepEqual(parseLyrics('A\n\nB', 100), [[0, 'A'], [50, 'B']])
  const lines = [[1.25, 'A'], [63.5, 'B']]
  assert.deepEqual(parseLyrics(toLrc(lines), 100), lines)
})
test('pitch hears notes at both common sample rates and ignores silence', () => {
  const tone = (hz, rate) => Float32Array.from({ length: 2048 }, (_, i) => .4 * Math.sin(i * 2 * Math.PI * hz / rate))
  assert.equal(pitch(new Float32Array(2048), 48000), null)
  for (const rate of [44100, 48000]) for (const [hz, midi] of [[82.41, 40], [110, 45], [220, 57], [440, 69], [880, 81]]) assert.ok(Math.abs(pitch(tone(hz, rate), rate) - midi) < .08, `${hz} Hz at ${rate}`)
  assert.equal(noteName(69), 'A4'); assert.equal(noteName(60), 'C4')
})
test('the page allows what it needs and nothing of the old trap', () => {
  const headers = Object.fromEntries(JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers.map(h => [h.key, h.value]))
  assert.match(headers['Referrer-Policy'], /origin/) // YouTube refuses pages that hide where they are
  assert.doesNotMatch(headers['Content-Security-Policy'].match(/script-src[^;]*/)[0], /unsafe/)
  for (const f of ['index.html', 'js/library.js', 'js/room.js', 'js/stage.js', 'js/apple.js']) assert.doesNotMatch(readFileSync('src/' + f, 'utf8'), /\son[a-z]+="/, `${f} has an inline handler`)
})
