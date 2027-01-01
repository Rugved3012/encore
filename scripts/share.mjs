// Makes the app icons and the picture that link previews show. Needs Chrome: node scripts/share.mjs
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const data = (f, type) => `data:${type};base64,${readFileSync(f).toString('base64')}`
const mark = readFileSync('public/mark.svg', 'utf8'), font = `@font-face{font-family:M;src:url(${data('public/manrope.woff2', 'font/woff2')});font-weight:200 800}`
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage()
for (const size of [180, 192, 512]) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 70% 10%,#4a1650,#100f15 70%)}svg{width:58%}</style>${mark}`)
  await p.screenshot({ path: `public/icon-${size}.png` })
}
await p.setViewportSize({ width: 1200, height: 630 })
await p.setContent(`<style>${font}body{margin:0;height:630px;position:relative;font-family:M;color:#fff;background:linear-gradient(90deg,#120b1ee8,#120b1e00 72%),url(${data('public/art/hero.webp', 'image/webp')}) 74% 40%/auto 118%}
div{position:absolute;left:76px;top:92px}.b{display:flex;align-items:center;gap:12px;font-size:44px;font-weight:800;letter-spacing:-.06em}.b svg{width:58px}h1{font-size:108px;line-height:.98;letter-spacing:-.065em;margin:64px 0 0}em{font:400 1.1em Georgia,serif;letter-spacing:-.06em;font-style:italic;color:#ff71ae}</style><div><span class="b">${mark}encore</span><h1>Sing your<br><em>heart out.</em></h1></div>`)
await p.evaluate(() => document.fonts.ready)
await p.screenshot({ path: 'public/share.jpg', type: 'jpeg', quality: 84 })
await b.close()
