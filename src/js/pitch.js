// Finds the sung note in a slice of sound.
export const noteName = m =>
  ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1)

/** MIDI note as a fraction, or null for silence and noise. Autocorrelation between 70 and 1000 Hz. */
export function pitch(x, rate) {
  let power = 0
  for (const v of x) power += v * v
  if (power / x.length < .000055) return null
  // Every wave resembles itself after a tiny shift. Only a likeness that returns after a clear dip is a note;
  // without this, deep voices were taken for very high ones.
  let last = 1, before = 1, dipped = false
  for (let d = Math.floor(rate / 2000); d <= rate / 70 && d + 1024 < x.length; d++) {
    let ab = 0, aa = 0, bb = 0
    for (let i = 0; i < 1024; i += 2) { const a = x[i], b = x[i + d]; ab += a * b; aa += a * a; bb += b * b }
    const c = 2 * ab / (aa + bb || 1)
    if (c < .4) dipped = true
    if (dipped && last > before && last >= c && last > .72) {
      const tau = d - 1 + .5 * (before - c) / (before - 2 * last + c)
      if (rate / tau > 1000) return null
      return 69 + 12 * Math.log2(rate / tau / 440)
    }
    before = last; last = c
  }
  return null
}
