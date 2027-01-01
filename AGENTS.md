# Notes for whoever continues this project (Claude, Codex or a person)

Owner: Rugved. He gives short, sometimes dictated messages and prefers plain words and finished, checked results.
Codex made the first version on 29 December 2026 (a local server). This is the published rebuild with the same look and features.

## Rules
- Only famous English and Hindi songs by mainstream artists. No Marathi songs, no filler.
- Lucid Dreams on a computer is the 3D sunset drive with big translucent lyrics rolling over it. Phones get the normal stage.
- Neon, moving colours and party poppers are part of the brief.
- This is Project 14/60. Credits read "Nikita Kaner & Rugved Korhale", with links to both GitHub profiles.
- It is listed on his GitHub profile and on the combined site nikita-rugved.vercel.app. Change a fact here, change it there.
- Commits: as `Rugved3012` with the GitHub no-reply address, no "Co-Authored-By" lines. Never write his private email address anywhere.
- Never put lyrics or recordings into the repository, tests or screenshots.

## Facts that save time
- YouTube answers 150 on every music video when the page is on a bare address such as 127.0.0.1, and refuses pages with `Referrer-Policy: no-referrer`.
- `yt` and `lrc` in `songs.js` were matched by length (all within a second). If a song is swapped, match both again.
- A far jump makes YouTube wait 8 to 30 seconds. Rooms therefore never seek: they creep in at quarter speed and then adjust the speed (`VideoClock.steer`).
- YouTube stalls two windows of the same Chrome. Tests with several people need one browser each (`test/rooms.mjs`).
- Nothing may cover the YouTube player and it must stay at least 200 pixels high: that is in YouTube's terms.
- The content policy in `vercel.json` allows no inline scripts. Clicks go through `data-do` (see `core.js`).
- `scripts/serve.mjs` sends the headers from `vercel.json`, so a blocked address shows up here first.

- GitHub `Rugved3012/encore` (public). Vercel project `sing-encore`, team ROXX, publishes `main` at https://sing-encore.vercel.app
- Not tested on real phones yet, only in Chrome at phone sizes. iPhone Safari is the one to try first.

## Ideas, not promised
A relay server for strict mobile networks, real melodies for scoring, instrumental versions.
