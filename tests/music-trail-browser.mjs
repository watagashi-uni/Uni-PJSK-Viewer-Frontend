import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
await server.listen()
const url='http://127.0.0.1:'+server.httpServer.address().port
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try {
  const page=await browser.newPage({viewport:{width:375,height:820}, serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error('Failed',e.message.slice(0,120))})
  const silence=Buffer.alloc(44+8000*60*2)
  silence.write('RIFF');silence.writeUInt32LE(silence.length-8,4);silence.write('WAVEfmt ',8)
  silence.writeUInt32LE(16,16);silence.writeUInt16LE(1,20);silence.writeUInt16LE(1,22)
  silence.writeUInt32LE(8000,24);silence.writeUInt32LE(16000,28);silence.writeUInt16LE(2,32)
  silence.writeUInt16LE(16,34);silence.write('data',36);silence.writeUInt32LE(silence.length-44,40)
  let audio=0
  await page.route('**/*', r=>{
    const request=r.request()
    if(request.resourceType()==='media'){
      audio++
      return r.fulfill({contentType:'audio/wav',headers:{'Access-Control-Allow-Origin':'*'},body:silence})
    }
    if(request.url().startsWith(url+'/api/')) return r.fulfill({json:{isChina:false}})
    if(request.url().startsWith(url+'/'))return r.continue()
    if(request.url().endsWith('/songs/index.json'))return r.fulfill({json:{}})
    if(request.resourceType()==='image')return r.fulfill({contentType:'image/svg+xml',
      body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="#284761"/><path d="M0 90L160 60V160H0Z" fill="#60b1ad"/><circle cx="112" cy="54" r="27" fill="#ffc263"/></svg>'})
    return r.abort()
  })
  const run=mode=>page.goto(url+'/tests/fixtures/music-trail.html?'+mode)
  const nav=page.getByRole('navigation',{name:'浏览筛选歌曲'})
  const item=id=>page.locator('a[data-song-id="'+id+'"]:visible').first()
  const state=()=>page.evaluate(()=>window.trial.snapshot())
  await run('grid')
  await item(30).waitFor()
  await page.evaluate(()=>window.trial.play())
  await page.waitForFunction(()=>window.trial.snapshot().playing&&window.trial.snapshot().time>0.1)
  const before=await state(), audioBefore=audio
  assert.equal(before.current,30)
  await item(30).click()
  await nav.waitFor()
  assert.match(await nav.innerText(),/30\s*\/\s*65/)
  const count=await page.evaluate(()=>history.length)
  await nav.getByLabel('下一首详情').click()
  await page.waitForURL('**/musics/31')
  await nav.waitFor()
  assert.equal(await page.evaluate(()=>history.length),count)
  const after=await state()
  assert.equal(after.current,30)
  assert.deepEqual(before.queue,after.queue)
  assert.ok(after.playing && after.time>before.time)
  assert.equal(audioBefore,audio)
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/music.png',animations:'disabled'})
  await nav.getByLabel('下一首详情').focus()
  const accepted = await page.evaluate(() => ['altKey','ctrlKey','shiftKey','metaKey'].every(modifier =>
    ['ArrowLeft','ArrowRight'].every(key => document.activeElement.dispatchEvent(
      new KeyboardEvent('keydown',{key, [modifier]:true, bubbles:true, cancelable:true})
    ))
  ))
  assert.ok(accepted, 'modified arrows remain available to browser navigation')
  assert.equal(new URL(page.url()).pathname,'/musics/31')
  await page.keyboard.press('ArrowRight')
  await page.waitForURL('**/musics/32')
  await nav.waitFor()
  await page.setViewportSize({width:860,height:485})
  await page.getByRole('button',{name:'返回列表',exact:true}).click()
  await page.waitForURL('**/musics?page=1')
  await page.waitForFunction(()=>document.activeElement?.dataset.songId==='30')
  assert.equal((await state()).current,30)
  await page.waitForFunction(()=>{
    const rect=document.activeElement?.getBoundingClientRect()
    return rect&&rect.y>=-1&&rect.y<485
  })
  const box=await item(30).boundingBox()
  assert.ok(box.y>=-1&&box.y<485)
  await run('list')
  await item(30).scrollIntoViewIfNeeded()
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
  await item(40).click()
  await nav.waitFor()
  await page.goBack()
  await page.waitForFunction(()=>document.activeElement?.dataset.songId==='40')
  await item(1).click()
  await nav.waitFor()
  assert.ok(await nav.getByLabel('上一首详情').isDisabled())
  await page.evaluate(()=>window.trial.change())
  assert.equal(await nav.count(),0)
  await run('level')
  await page.locator('[data-musics-loaded]').waitFor()
  await page.locator('button[aria-expanded="false"]').filter({hasText:'27'}).first().click()
  const visible=page.locator('a[data-song-id]:visible')
  const ids=await visible.evaluateAll(els=>els.slice(0,2).map(el=>el.dataset.songId))
  assert.equal(ids.length,2)
  await visible.first().click()
  await nav.getByLabel('下一首详情').click()
  await page.waitForURL('**/musics/'+ids[1])
  await page.goBack()
  await page.waitForFunction(id=>document.activeElement?.dataset.songId===id,ids[0])
  assert.ok(await visible.count()>=2)
  await run('direct')
  await page.locator('.music-page').waitFor()
  assert.equal(await nav.count(),0)
  assert.deepEqual(errors,[])
  console.log('Grid, list, grouped levels, account change, direct URL and uninterrupted silent playback passed')
} catch (e) {
  for(const p of browser.contexts().flatMap(c=>c.pages())){
    console.error(await p.evaluate(()=>({scrollY,docHeight:document.body.scrollHeight,anchor:document.activeElement?.dataset.songId,y:document.activeElement?.getBoundingClientRect().top,shown:document.querySelectorAll('a[data-song-id]').length})))
    console.error((await p.innerText('body')).slice(0,110))
  }
  throw e
} finally {await browser.close();await server.close()}
