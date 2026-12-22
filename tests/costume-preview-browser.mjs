import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium } from 'playwright'

// Run against a dev server. VITE_COSTUME_3D_BASE_URL of that server picks the asset origin
// (the production one when unset); everything after the page's master metadata is real.
const base = process.env.BASE_URL ?? 'http://127.0.0.1:5178'
const shots = process.env.SCREENSHOT_DIR ?? '/tmp'
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 960 }, serviceWorkers: 'block' })
const errors = []
const requests = []
page.on('pageerror', error => errors.push(error.message))
page.on('request', request => requests.push(request.url()))
const bundles = () => requests.filter(url => url.includes('/bundles/'))

async function loaded() {
  await page.locator('progress').waitFor({ state: 'hidden', timeout: 120000 })
  assert.deepEqual(await page.locator('.text-error').allTextContents(), [], 'preview reports no error')
}

// Opaque share of the canvas and the bounding box of what is drawn (fractions, from the top left).
async function drawn() {
  return page.locator('canvas').evaluate(canvas => new Promise(resolve => requestAnimationFrame(() => {
    const gl = canvas.getContext('webgl2')
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    let opaque = 0, left = width, right = 0, top = height, bottom = 0
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (!pixels[((height - 1 - y) * width + x) * 4 + 3]) continue
      opaque++
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    resolve({ width, height, coverage: opaque / (width * height), left: left / width, right: right / width, top: top / height, bottom: bottom / height })
  })))
}
const setProps = async props => {
  await page.evaluate(next => Object.assign(window.costumePreviewFixture.props, next), props)
  await page.waitForTimeout(100)
  await loaded()
}
const shot = name => page.locator('canvas').screenshot({ path: path.join(shots, `uni-viewer-3d-${name}.png`) })

try {
  await page.goto(`${base}/tests/fixtures/costume-preview.html`)
  const start = page.getByRole('button', { name: '加载 3D 预览', exact: true })
  await start.waitFor()
  assert.equal(requests.some(url => /\/raw\/jp\/|alone-3d-engine/.test(url)), false, 'engine and assets stay lazy')
  await start.click()
  await loaded()
  const full = await drawn()
  assert.ok(full.width >= 500 && full.height >= 300)
  assert.ok(full.coverage > 0.01 && full.coverage < 0.8, `character has visible pixels with transparent surroundings: ${full.coverage}`)
  assert.ok(full.top > 0 && full.bottom < 1, `the whole character is in view: ${JSON.stringify(full)}`)
  await shot('full')
  const firstLoad = bundles().length

  // View controls: wheel zooms in, a vertical drag moves the picture, a horizontal one turns the view.
  const bounds = await page.locator('canvas').boundingBox()
  const at = (x, y) => [bounds.x + bounds.width * x, bounds.y + bounds.height * y]
  await page.mouse.move(...at(0.5, 0.5))
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100)
  const zoomed = await drawn()
  assert.ok(zoomed.coverage > full.coverage * 1.3, `wheel zooms in: ${full.coverage} -> ${zoomed.coverage}`)
  await shot('zoomed')
  await page.mouse.down()
  await page.mouse.move(...at(0.5, 0.2), { steps: 5 })
  await page.mouse.up()
  const moved = await drawn()
  assert.notEqual(moved.coverage, zoomed.coverage)
  await shot('moved')
  await page.mouse.move(...at(0.3, 0.5))
  await page.mouse.down()
  await page.mouse.move(...at(0.8, 0.5), { steps: 8 })
  await page.mouse.up()
  await shot('turned')
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 200)
  assert.equal(bundles().length, firstLoad, 'moving the view downloads nothing')

  await page.getByRole('button', { name: '显示原版背景', exact: true }).click()
  await page.getByRole('button', { name: '隐藏原版背景', exact: true }).waitFor({ timeout: 60000 })
  assert.ok((await drawn()).coverage > 0.99, 'archive background covers the canvas')
  await shot('archive')
  await page.getByRole('button', { name: '隐藏原版背景', exact: true }).click()
  await page.getByRole('button', { name: '显示原版背景', exact: true }).waitFor()

  await page.getByLabel('展示动作来源').selectOption('1:light_sound')
  await loaded()
  assert.equal(await page.evaluate(() => window.costumePreviewFixture.props.characterId), 21, 'other motion keeps Miku selected')
  await page.getByRole('button', { name: '全屏', exact: true }).click()
  assert.equal(await page.evaluate(() => document.body.style.overflow), 'hidden')
  await page.keyboard.press('Escape')
  assert.equal(await page.evaluate(() => document.body.style.overflow), '')

  // A costume released after the old exported assets stopped, then the same on another character's body.
  const variant = costume3dId => ({ costume3dId, colorId: 1 })
  await setProps({ characterId: 1, unit: 'light_sound', motionRole: null, selection: { body: variant(2098002), head: variant(2098001), hair: null } })
  await shot('new-costume')
  await setProps({ bodyRole: { characterId: 11, unit: 'street' }, selection: { body: variant(2099002), head: null, hair: null } })
  await shot('cross-body')
  await setProps({ motionRole: { characterId: 21, unit: 'piapro' } })
  await shot('cross-motion')

  await page.evaluate(() => Object.assign(window.costumePreviewFixture.props, { characterId: 999, unit: 'piapro', bodyRole: null, selection: undefined }))
  await page.locator('.text-error').waitFor({ timeout: 60000 })
  await setProps({ characterId: 21 })
  assert.ok((await drawn()).coverage > 0.01, 'supported role recovers after an unavailable role')
  await page.evaluate(() => window.costumePreviewFixture.unmount())
  assert.equal(await page.locator('canvas').count(), 0)
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ result: 'PASS', full, firstLoad, bundles: bundles().length, basis: requests.some(url => url.includes('basis')) }))
} finally { await browser.close() }
