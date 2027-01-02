import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const cache = {}
function load(name) {
  if (cache[name]) return cache[name]
  const source = readFileSync(new URL(`../src/utils/${name}.ts`, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
  const exports = cache[name] = {}
  new Function('exports', 'require', compiled)(exports, (path) => path.endsWith('.css') ? {} : load(path.replace('@/utils/', '')))
  return exports
}
const { blockedBrowser, wayOut } = load('blockedBrowser')
const { libraryIn, linkWithLibrary } = load('carriedLibrary')

const android = (rest, webView = '') => `Mozilla/5.0 (Linux; Android 13; PGEM10${webView}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 ${rest}`
const ios = (rest) => `Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`

test('app browsers and the browsers with many reports are turned away, the others are let in', () => {
  const name = (ua, home = false) => blockedBrowser(ua, () => home)?.name ?? null
  assert.equal(name(android('V1_AND_SQ_9.3.65 QQ/9.3.65.41500', '; wv')), 'QQ 内置浏览器')
  assert.equal(name(android('V1_AND_SQ_8.3.9 TIM/3.5.6', '; wv')), 'QQ 内置浏览器')
  assert.equal(name(ios('Mobile/15E148 MicroMessenger/8.0.42')), '微信内置浏览器')
  assert.equal(name(ios('Mobile/15E148 wxwork/4.1 MicroMessenger/7.0.1')), '微信内置浏览器')
  assert.equal(name(ios('Mobile/15E148 Kwai/11.0')), '快手内置浏览器')
  assert.equal(name(android('MQQBrowser/13.7')), 'QQ 浏览器')
  assert.equal(name(android('Quark/6.6.0.360')), '夸克浏览器')
  assert.equal(name(android('HonorBrowser/5.1.0.302')), '荣耀浏览器')
  assert.equal(name(android('HeyTapBrowser/40.8.32.1')), 'OPPO / 一加 / realme 浏览器')
  assert.equal(name(android('', '; wv')), 'App 内置浏览器')
  assert.equal(name(ios('Mobile/15E148')), 'App 内置浏览器')
  assert.equal(name(ios('Mobile/15E148'), true), null, 'installed on the home screen')
  for (const ua of [android(''), android('EdgA/130.0'), android('HuaweiBrowser/14.0'), android('VivoBrowser/17.6'), android('XiaoMi/MiuiBrowser/17.4'),
    ios('Version/17.0 Mobile/15E148 Safari/604.1'), ios('CriOS/130.0 Mobile/15E148 Safari/604.1'),
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0']) assert.equal(name(ua), null, ua)
  assert.equal(wayOut(android('QQ/9.3'), 'Linux armv8l', 5).name, 'Chrome')
  assert.equal(wayOut(ios('QQ/9.0'), 'iPhone', 5).name, 'Safari')
})

test('the copied link takes along what was saved, and only what can be read back', () => {
  const stored = { 'playlist:a': { at: 5, data: { name: '夜に駆ける 🎵' } }, 'playlist:b': { at: 6, data: null }, 'BAD KEY': { at: 1, data: 1 } }
  const link = linkWithLibrary('https://viewer.example/musics?page=2#old', stored)
  assert.ok(link.startsWith('https://viewer.example/musics?page=2#library='))
  assert.match(link, /^[\x21-\x7e]+$/)
  assert.deepEqual(libraryIn(new URL(link).hash), { 'playlist:a': stored['playlist:a'] })
  assert.equal(linkWithLibrary('https://viewer.example/', null), undefined)
  assert.equal(linkWithLibrary('https://viewer.example/', { a: { at: 1, data: null } }), undefined)
  for (const hash of ['', '#top', '#library=', '#library=%%%', '#library=bm8']) assert.equal(libraryIn(hash), null, hash)
})

test('a link stays short enough to paste, with the latest edits in it', () => {
  const stored = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`item:${i}`, { at: i + 1, data: '歌'.repeat(3000) }]))
  const link = linkWithLibrary('https://viewer.example/', stored)
  assert.ok(link.length <= 60_000, String(link.length))
  const kept = Object.keys(libraryIn(new URL(link).hash))
  assert.ok(kept.length >= 3 && kept.includes('item:19') && !kept.includes('item:0'), kept.join())
})
