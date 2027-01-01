// Packs src into dist: hashed scripts and styles, the page, and everything from public as it is.
import { build as pack } from 'esbuild'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { icon } from '../src/js/icons.js'

const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4317'

export async function build({ dev = false } = {}) {
  await rm('dist', { recursive: true, force: true })
  await mkdir('dist', { recursive: true })
  await cp('public', 'dist', { recursive: true })
  const { metafile } = await pack({
    entryPoints: { app: 'src/js/main.js', style: 'src/style.css' }, outdir: 'dist/assets', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
    bundle: true, format: 'esm', splitting: true, minify: !dev, sourcemap: dev, target: ['es2023', 'chrome120', 'safari17', 'firefox121'], external: ['/art/*', '/manrope.woff2'],
    metafile: true, logLevel: 'warning', legalComments: 'none',
  })
  const made = Object.entries(metafile.outputs), find = entry => '/' + made.find(([, o]) => o.entryPoint === entry)[0].replace('dist/', '')
  const page = (await readFile('src/index.html', 'utf8')).replaceAll('%SITE%', SITE).replace('%CSS%', find('src/style.css')).replace('%JS%', find('src/js/main.js'))
    .replace('%SEARCH%', icon('search')).replace('%UPLOAD%', icon('upload'))
  await writeFile('dist/index.html', page)
  return made.filter(([f]) => !f.endsWith('.map')).map(([f, o]) => `${(o.bytes / 1024).toFixed(0).padStart(5)} kB  ${f}`)
}
if (process.argv[1]?.endsWith('build.mjs')) console.log((await build()).join('\n'))
