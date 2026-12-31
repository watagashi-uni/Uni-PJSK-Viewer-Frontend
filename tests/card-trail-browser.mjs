import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server:{host:'127.0.0.1',port:0,hmr:false,watch:null} })
await server.listen()
const url = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const page = await browser.newPage({ viewport:{width:375,height:820}, serviceWorkers:'block' })
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*', route => {
    const request=route.request()
    if(request.url().startsWith(url+'/api/')) return route.fulfill({json:{isChina:false}})
    if(request.resourceType()==='image' && request.url().includes('example')) return route.fulfill({
      contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="#9ddcd7"/><circle cx="108" cy="52" r="26" fill="#fff7bd"/><path fill="#407681" d="M0 130 58 69 123 142 160 100V160H0Z"/><path fill="#298689" d="M0 134 98 88 160 130V160H0Z"/></svg>',
    })
    if(request.url().startsWith(url+'/')) return route.continue()
    return route.abort()
  })
  await page.goto(url+'/tests/fixtures/card-trail.html')
  const links=page.locator('a[href^="/cards/"]')
  await links.first().waitFor()
  assert.equal(await links.count(),30)
  await links.nth(29).click()
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  const nav=page.getByRole('navigation',{name:'浏览筛选结果'})
  await nav.waitFor()
  assert.match(await nav.innerText(),/30\s*\/\s*31/)
  const count = await page.evaluate(()=>history.length)
  await nav.getByLabel('下一张').click()
  await page.waitForURL('**/cards/2')
  await nav.waitFor()
  assert.ok(await nav.getByLabel('下一张').isDisabled())
  assert.equal(await focused(), '上一张')
  assert.equal(await page.evaluate(()=>history.length),count)
  await page.locator('input[type=range]').first().focus()
  await page.keyboard.press('ArrowLeft')
  assert.equal(page.url(),url+'/cards/2')
  await page.locator('input[type=range]').first().blur()
  await page.keyboard.press('ArrowLeft')
  await page.waitForURL('**/cards/4')
  await nav.waitFor()
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/cards.png',animations:'disabled'})
  assert.equal(await focused(), '上一张')
  await page.setViewportSize({width:840,height:480})
  await page.getByRole('button',{name:'返回卡片列表'}).click()
  await page.waitForURL('**/cards?attrs=cute&page=1')
  await links.nth(29).waitFor()
  await page.waitForFunction(() => document.activeElement?.getAttribute('href') === '/cards/4')
  await page.waitForFunction(() => {
    const rect = document.activeElement?.getBoundingClientRect()
    return rect && rect.top >= -2 && rect.bottom <= innerHeight + 2
  })
  const box = await links.nth(29).boundingBox()
  assert.ok(box.y >= -2 && box.y < 480)
  await links.first().click()
  await nav.waitFor()
  assert.ok(await nav.getByLabel('上一张').isDisabled())
  // The queue lives outside the card route. Its keys must never navigate the cards.
  await page.setViewportSize({width:1150,height:820})
  await page.goto(url+'/tests/fixtures/card-trail.html?queue')
  await links.nth(3).click()
  await nav.waitFor()
  const detail = page.url()
  const opener = page.getByRole('button',{name:'播放队列',exact:true})
  await opener.click()
  const dialog = page.getByRole('dialog',{name:'播放队列'})
  await dialog.waitFor()
  for (const target of [opener,dialog.locator('.queue-grip').first()]) {
    await target.focus()
    await page.keyboard.press('ArrowRight')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.equal(page.url(),detail)
    assert.ok(await dialog.isVisible())
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'hidden'})
  await nav.getByLabel('下一张').focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForURL('**/cards/54')
  assert.deepEqual(errors,[])
  console.log('Card trail navigation passed')
} finally { await browser.close(); await server.close() }
