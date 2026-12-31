import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host:'127.0.0.1', port:0, hmr:false, watch:null } })
await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const page = await browser.newPage({viewport:{width:390,height:844}, serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror',e => { errors.push(e.message); console.error(e.message.slice(0,120)) })
  let mode = '', indexLoads = 0
  await page.route('**/*', route => {
    const request = route.request()
    if (request.url().startsWith(url+'/api/')) return route.fulfill({json:{isChina:false}})
    if (request.url().startsWith(url+'/')) return route.continue()
    if (request.url().endsWith('/songs/index.json')) {
      indexLoads++
      if (mode === 'index' && indexLoads <= 3) return route.fulfill({status:503,body:''})
      return route.fulfill({json: mode === 'missing' && indexLoads === 1 ? {} : {'7':1234567}})
    }
    if (request.resourceType() === 'image') return route.fulfill({contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150"><rect width="150" height="150" fill="#304664"/><path d="M0 130L90 40L150 100V150H0" fill="#89cdca"/><circle cx="39" cy="41" r="19" fill="#ffbd53"/></svg>'})
    return route.abort()
  })
  const run = async value => {
    mode = value; indexLoads = 0
    await page.goto(url+'/tests/fixtures/mv-return.html?'+mode)
  }
  const notice = page.locator('[data-return]')
  const terms = page.locator('dialog[open]').filter({has:page.locator('input[type=checkbox]')})
  const stored = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('mv3dReturn')))
  for (const step of ['bind','login','account','missing','vocal','index']) {
    await run(({account:'offline',vocal:'live'})[step] || step)
    await page.locator('[data-return="'+step+'"]').waitFor()
    assert.equal((await stored()).musicId,7)
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.equal(await page.locator('section[aria-label="3D MV"]').count(),0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (step === 'bind' && process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/mv.png', animations:'disabled'})
    if (step === 'login') {
      await notice.getByText('去登录').click()
      assert.equal(await page.locator('body').getAttribute('data-login'),'1')
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
      await terms.waitFor()
      assert.equal(await stored(), null)
      continue
    }
    await notice.getByText(step === 'missing' || step === 'index' ? '刷新列表' : step === 'vocal' ? '切换演唱版本' : '刷新状态', {exact:true}).click()
    await terms.waitFor()
    assert.equal(await stored(),null)
    await page.keyboard.press('Escape')
    await terms.waitFor({state:'hidden'})
    assert.equal(await notice.count(),0)
    console.log('resume after',step,'ok')
  }
  for (const state of ['gone','early','expired']) {
    await run(state)
    await page.locator('[data-return=song]').waitFor()
    assert.equal(await page.locator('dialog[open]').count(),0)
    assert.equal(await page.locator('section[aria-label="3D MV"]').count(),0)
    if (state === 'early') assert.ok(!(await page.innerText('body')).includes('雨后航线'))
    await page.getByLabel('取消继续观看').click()
    assert.equal(await stored(),null)
  }
  await run('different')
  await page.locator('.music-page').waitFor()
  assert.equal(await notice.count(),0)
  assert.equal((await stored()).musicId,8)
  await run('plain')
  await page.locator('.music-page').waitFor()
  assert.equal(await notice.count(),0)
  assert.equal(await page.locator('dialog[open]').count(),0)
  await run('ok')
  await terms.waitFor()
  assert.equal(await stored(),null)
  assert.equal(await page.locator('section[aria-label="3D MV"]').count(),0)
  await terms.locator('input[type=checkbox]').check()
  await terms.locator('button.btn-primary').click()
  await page.locator('section[aria-label="3D MV"]').waitFor()
  assert.deepEqual(errors,[])
  console.log('MV return: original consent, no unintended opens and no hidden track exposure passed')
} finally { await browser.close(); await server.close() }
