import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const server = await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
await server.listen()
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
const origin = 'http://127.0.0.1:'+server.httpServer.address().port
try {
  const page=await browser.newPage({viewport:{width:360,height:770}})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/tests/fixtures/practice-link.html')
  const a=page.getByRole('link',{name:'去练这段'})
  const url=new URL(await a.getAttribute('href'))
  assert.equal(url.searchParams.get('practice'),'5000-11000')
  assert.equal(url.searchParams.get('offset'),'1700')
  if(process.env.PRACTICE_OUTPUT)writeFileSync(process.env.PRACTICE_OUTPUT,url.href)
  await page.evaluate(()=>Object.assign(window.practice,{from:55,to:57}))
  await page.waitForFunction(()=>document.querySelector('a').href.includes('53000-59000'))
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  if(process.env.SHOTS)await page.locator('main').screenshot({path:process.env.SHOTS+'/rating-button.png'})
  await page.evaluate(()=>Object.assign(window.practice,{musicId:3}))
  const muted=new URL(await page.getByText('静音练习').getAttribute('href'))
  assert.equal(muted.searchParams.has('bgm'),false)
  for (const id of [4,5,7,8]) {
    await page.evaluate(id=>{window.practice.musicId=id},id)
    await page.waitForFunction(id=>document.querySelector('a')?.href.includes('musicId='+id),id)
    const quiet = new URL(await page.getByText('静音练习').getAttribute('href'))
    assert.equal(quiet.searchParams.has('bgm'),false)
    assert.equal(quiet.searchParams.has('offset'),false)
  }
  await page.evaluate(()=>{window.practice.musicId=6})
  const other = new URL(await page.getByText('去练这段').getAttribute('href'))
  assert.ok(other.searchParams.get('bgm').endsWith('/alternate/alternate.mp3'))
  assert.equal(other.searchParams.get('offset'),'1700')
  await page.goto(origin+'/tests/fixtures/rating-curve.html')
  const seek = page.locator('.curve')
  const box = await seek.boundingBox()
  await seek.click({position:{x:box.width*.75,y:35}})
  const practice = page.getByRole('region',{name:'分段练习'})
  const href = async () => new URL(await practice.locator('a').getAttribute('href'))
  await practice.getByText(/1:15–1:17/).waitFor()
  assert.equal((await href()).searchParams.get('practice'),'73000-79000')
  await page.getByLabel('练习操作方式').selectOption('keyboard')
  assert.equal((await href()).searchParams.get('mode'),'keyboard')
  if(process.env.HANDOFF)writeFileSync(process.env.HANDOFF,(await href()).href)
  if(process.env.SHOTS) await page.locator('.analysis > section').nth(1).screenshot({path:process.env.SHOTS+'/curve.png'})
  await page.locator('.jump').nth(1).click()
  assert.equal((await href()).searchParams.get('practice'),'53000-59000')
  await page.getByLabel('按秒选择难段').press('End')
  assert.equal((await href()).searchParams.get('practice'),'96000-100000')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  // Losing focus on the slider must not move the link between down and up.
  await page.context().route('https://chartview.unipjsk.com/**',r=>r.fulfill({
    contentType:'text/html',body:'<!doctype html><title>Offline preview</title>',
  }))
  for (const width of [360,1160]) {
    await page.setViewportSize({width,height:820})
    const selector = page.getByLabel('按秒选择难段')
    await selector.press('End')
    const link = practice.locator('a')
    await link.evaluate(a=>{
      window.linkPositions=[]
      for (const type of ['pointerdown','pointerup','click']) {
        a.addEventListener(type,()=>window.linkPositions.push(a.getBoundingClientRect().y),{once:true})
      }
    })
    const [tab] = await Promise.all([page.waitForEvent('popup'),link.click()])
    await tab.waitForLoadState()
    const target = new URL(tab.url())
    assert.equal(target.searchParams.get('practice'),'96000-100000')
    assert.equal(target.searchParams.get('mode'),'keyboard')
    const positions=await page.evaluate(()=>window.linkPositions)
    assert.equal(positions.length,3)
    assert.ok(Math.max(...positions)-Math.min(...positions)<1, JSON.stringify(positions))
    await tab.close()
  }
  await page.evaluate(()=>{window.analysis.source.musicId=null})
  await practice.waitFor({state:'detached'})
  assert.deepEqual(errors,[])
  console.log('Viewer section link, change of selection, unavailable audio and phone layout passed')
}finally{await browser.close();await server.close()}
