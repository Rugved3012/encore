// Opens the site in the installed Chrome and photographs it. node test/look.mjs <shot> [width] [height]
import { chromium } from 'playwright-core'
export const SITE = process.env.SITE ?? 'http://localhost:4317'
export const open = (args = []) => chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=document-user-activation-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--mute-audio', '--enable-gpu', ...args] })
export async function page(browser, width = 1440, height = 900, extra = {}) {
  const c = await browser.newContext({ viewport: { width, height }, permissions: ['microphone'], ...extra }), p = await c.newPage()
  p.errors = []
  p.on('pageerror', e => p.errors.push('page: ' + e.message))
  p.on('console', m => { if (m.type() === 'error' && !/youtube|doubleclick|googleads|ERR_BLOCKED/i.test(m.text() + m.location().url)) p.errors.push(m.text().slice(0, 300)) })
  return p
}
