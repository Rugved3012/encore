# Encore

**Press a song and sing.** It plays, the words light up in time, the room around you moves, and your microphone gives you a score. Alone, or with up to eight friends in a room.

**[sing-encore.vercel.app](https://sing-encore.vercel.app)**

![The Lucid Dreams stage: a live 3D drive into the sunset](docs/drive.jpg)

Made by [Nikita Kaner](https://github.com/nikitaa679) and [Rugved Korhale](https://github.com/Rugved3012).

## What it does

- **One press.** 18 songs by Arijit Singh, Juice WRLD, J. Cole, Eminem, Rihanna and Taylor Swift play from their official YouTube uploads, with synced lyrics on top of the stage.
- **A stage for every song.** Lucid Dreams is a live 3D drive on a computer. The others get neon beams, a crowd and their own weather: marigolds, rain, stars, mirror-ball light, fireflies, embers.
- **A score.** Turn on the mic and Encore measures how close you are to the nearest note, shows your range and makes a scorecard. Recording is optional and stays on your device.
- **Rooms.** Open mic, duet or battle. Everybody hears the same second of the song, talks over live voice, cheers and votes.
- **Your own songs.** Add an audio file and lyrics from your device. They are never uploaded.

| | |
| --- | --- |
| ![Home](docs/home.jpg) | ![A stage in the rain](docs/stage.jpg) |

## Run it here

Node.js 22 or newer.

```
npm ci
npm run dev
```

Then open http://localhost:4317 (on Windows, `Start Encore.cmd` does all of this). Use the name `localhost`, not `127.0.0.1`: record labels refuse to play on bare addresses.

| Command | What it does |
| --- | --- |
| `npm test` | Songbook, lyrics, pitch and room rules |
| `node test/rooms.mjs` | Three real browsers make a room, sing a round, vote and leave. Set `SITE` to test a published site |
| `npm run build` | Packs everything into `dist` |
| `python scripts/art.py` | Cuts the covers from the paintings in `art-src` |
| `node scripts/share.mjs` | Draws the icons and the link preview |

## How it works

No framework and no server of its own. The site is static files; the browser does the rest.

- `src/js/stage.js` runs one performance. It follows a *clock*: the YouTube player, a local file, Apple Music, or silence (`clocks.js`).
- `src/js/scenes.js` paints every scene from the song's time alone, so pausing and seeking need no extra work. `highway.js` is the 3D drive in three.js, loaded only when it is needed.
- `src/js/pitch.js` finds the sung note by autocorrelation, about 20 times a second.
- `src/js/roomcore.js` holds the rules of a room. It runs in the host's browser; guests reach it over [PeerJS](https://peerjs.com) data channels (`link.js`), and voice goes straight from person to person (`voice.js`). Everything a stranger's browser sends is checked before it is shown.
- Lyrics come from [LRCLIB](https://lrclib.net) while a song opens. None are stored in this project.

## Good to know

- The score does not know the original melody. It rewards clean, steady notes.
- Jumping far ahead in a song can take YouTube several seconds. Ads are YouTube's too.
- A room lives in the host's page and ends when that page closes. On some mobile networks browsers cannot meet directly; then everybody on the same Wi-Fi works.
- Playing from your own Apple Music library is possible with a MusicKit developer token (profile, then Apple Music).
- Songs, videos and lyrics belong to their owners. The covers here are original pictures, not album art.

Third-party licences are in `licenses`.
