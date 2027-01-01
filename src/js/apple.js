// Optional: play the matching track from the person's own Apple Music library.
// Needs a MusicKit developer token, which only somebody with an Apple developer account can make.
import { $, act, dialog, esc, notice, on, pop } from './core.js'
import { audio, begin, session } from './stage.js'
import { setup } from './library.js'

let kit, script, busy = false
export const appleReady = () => !!kit?.isAuthorized

function applePanel() {
  pop('Apple Music', appleReady()
    ? `<p>Connected. Songs you press now play from your own library when the same version is in it.</p><button class="secondary full" ${act('appleOut')}>Disconnect</button>`
    : kit ? `<p>Sign in with Apple to play matching songs from your library.</p><button class="primary" ${act('appleIn')}>Sign in with Apple</button>`
    : `<p>For people with an Apple developer account. Songs play through YouTube without any of this.</p><a class="secondary full" href="https://developer.apple.com/documentation/applemusicapi/generating-developer-tokens" target="_blank" rel="noopener">How to make a token</a>
      <label class="field" for="appToken">MusicKit developer token</label><input id="appToken" autocomplete="off" spellcheck="false" type="password"><p>It is used in this tab only and never saved. Do not paste a password or a .p8 key.</p><button class="primary" id="configure" ${act('appleSetup')}>Continue</button>`)
}
async function prepare() {
  const token = $('#appToken').value.trim()
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return notice('That is not a signed developer token.')
  $('#appToken').value = ''; $('#configure').disabled = true
  try {
    script ??= new Promise((ok, fail) => {
      const s = document.createElement('script')
      s.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js'
      document.addEventListener('musickitloaded', ok, { once: true })
      s.onerror = () => { script = null; fail(new Error('MusicKit is not reachable')) }
      document.head.append(s)
    })
    await script
    await window.MusicKit.configure({ developerToken: token, app: { name: 'Encore', build: '2.0' } })
    kit = window.MusicKit.getInstance()
    if (dialog.open) applePanel()
  } catch {
    if ($('#configure')) $('#configure').disabled = false
    notice('Apple did not accept the token. Check that it has not expired and allows this site.')
  }
}
async function match(song) {
  const id = new URL(song.apple).searchParams.get('i')
  const r = await kit.api.music('/v1/me/library/search', { term: song.title, types: 'library-songs', limit: 25 })
  return (r.data?.results?.['library-songs']?.data ?? []).find(x => x.id && String(x.attributes?.playParams?.catalogId) === id)
}
export async function playLibrary(song) {
  if (busy || session) return
  busy = true; audio()
  pop('Apple Music', `<p>Looking for ${esc(song.title)} in your library…</p>`)
  try {
    const hit = await match(song)
    if (!dialog.open) return
    if (!hit) { dialog.close(); return begin(song) } // not in the library: YouTube plays it
    await kit.setQueue({ song: hit.id })
    if (dialog.open) await begin(song, { clock: new AppleClock(hit.attributes.durationInMillis / 1000 || song.duration) })
  } catch { if (dialog.open) { setup(song); notice('Apple Music could not play it. Check your sign-in and subscription.') } } finally { busy = false }
}
class AppleClock {
  constructor(duration) { this.duration = duration; this.last = 0 }
  get paused() { return !kit.isPlaying }
  get currentTime() { const t = kit.currentPlaybackTime; return Number.isFinite(t) ? t : this.last }
  set currentTime(t) { kit.seekToTime(t).catch(() => notice('Apple Music could not jump there.')) }
  async play() {
    await kit.play()
    if (session?.a !== this) return kit.pause()
    clearInterval(this.watch)
    this.watch = setInterval(() => {
      const t = this.currentTime
      if (this.last > this.duration - 1 && (this.paused || t < this.last - 1)) { this.pause(); return this.onended?.() }
      this.last = t
    }, 200)
  }
  pause() { clearInterval(this.watch); kit.pause() }
}

on({
  applePanel, appleSetup: prepare,
  appleIn: async () => {
    try { await kit.authorize(); if (!kit.isAuthorized) throw new Error(); dialog.close(); notice('Apple Music is connected for this visit.') } catch { notice('Sign-in did not finish. Allow Apple’s window and try again.') }
  },
  appleOut: async () => { try { await kit.unauthorize(); dialog.close(); notice('Apple Music is disconnected.') } catch { notice('Apple did not confirm. Check your account.') } },
})
