// Copies the costume part of a built ALONE checkout into src/vendor/alone-3d-engine:
//   bun install --frozen-lockfile && bun run build:lib && bun run build:types   (in the ALONE checkout)
//   node scripts/vendor-3d-engine.mjs <ALONE checkout>
// Only what the costume_shop entry reaches is taken (the MV player and lyrics entries are left out).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const checkout = path.resolve(process.argv[2] ?? '')
const dist = path.join(checkout, 'dist')
const target = path.resolve(import.meta.dirname, '../src/vendor/alone-3d-engine')
const entries = ['haruki-3d-engine-costume-shop.js', 'types/costume_shop/index.d.ts']
if (!process.argv[2] || !fs.existsSync(path.join(dist, entries[0]))) {
  throw new Error('usage: node scripts/vendor-3d-engine.mjs <built ALONE checkout>')
}

const files = new Set()
function visit(file) {
  if (files.has(file)) return
  const source = path.join(dist, file)
  if (!fs.existsSync(source)) throw new Error(`missing build output: ${file}`)
  files.add(file)
  if (!/\.(?:js|d\.ts)$/.test(file)) return
  const text = fs.readFileSync(source, 'utf8')
  const relative = [
    ...text.matchAll(/(?:from|import)\s*\(?\s*["'`](\.[^"'`]+)["'`]/g),
    ...text.matchAll(/new URL\(\s*(?:\/\*.*?\*\/\s*)?["'`]([^"'`]+)["'`]\s*,\s*(?:["'`]{2}\s*\+\s*)?import\.meta\.url/g),
  ]
  for (const [, specifier] of relative) {
    const next = path.posix.join(path.posix.dirname(file), specifier)
    visit(file.endsWith('.d.ts') && !/\.d\.m?ts$/.test(next)
      ? [`${next}.d.ts`, `${next}/index.d.ts`, `${next.replace(/\.m?js$/, '')}.d.ts`].find(name => fs.existsSync(path.join(dist, name))) ?? next
      : next)
  }
}
entries.forEach(visit)

for (const name of fs.readdirSync(target)) {
  if (!['README.md', 'licenses'].includes(name)) fs.rmSync(path.join(target, name), { recursive: true })
}
const manifest = []
for (const file of [...files].sort()) {
  const data = fs.readFileSync(path.join(dist, file))
  fs.mkdirSync(path.dirname(path.join(target, file)), { recursive: true })
  fs.writeFileSync(path.join(target, file), data)
  manifest.push({ path: file, bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') })
}
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trim()
fs.writeFileSync(path.join(target, 'SOURCE_MANIFEST.json'), `${JSON.stringify({
  upstream: 'https://github.com/storyxy3/ALONE',
  revision: git('rev-parse', 'HEAD'),
  modified: git('status', '--porcelain', '--untracked-files=no') !== '',
  entry: entries[0],
  files: manifest,
}, null, 2)}\n`)
console.log(`${files.size} files, ${manifest.reduce((sum, { bytes }) => sum + bytes, 0)} bytes`)
