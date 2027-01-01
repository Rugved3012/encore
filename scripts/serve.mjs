// Encore on this computer. Open it as localhost: labels refuse to play on bare addresses such as 127.0.0.1.
// It sends the same headers as the published site and builds again when something in src or public changes.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import { extname, join, normalize, sep } from 'node:path'
import { build } from './build.mjs'

const PORT = Number(process.env.PORT) || 4317
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json', map: 'application/json', txt: 'text/plain; charset=utf-8' }
const headers = Object.fromEntries(JSON.parse(await readFile('vercel.json', 'utf8')).headers[0].headers.map(h => [h.key, h.value]))
delete headers['Strict-Transport-Security']

await build({ dev: true })
let timer
for (const dir of ['src', 'public']) watch(dir, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(() => build({ dev: true }).then(() => console.log('built'), e => console.error(e.message)), 150) })

createServer(async (req, res) => {
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400); return res.end() }
  const file = normalize(join('dist', path === '/' ? 'index.html' : path))
  if (!file.startsWith('dist' + sep)) { res.writeHead(404); return res.end() }
  try {
    const body = await readFile(file)
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file).slice(1)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(body)
  } catch { res.writeHead(404, headers); res.end('Not found') }
}).listen(PORT, '127.0.0.1', () => console.log(`Encore is on http://localhost:${PORT}`))
