import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const mod = {}
new Function('exports', ts.transpileModule(readFileSync('src/utils/practiceLink.ts', 'utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod)
const source = {musicId:1, difficulty:'master', title:'模拟 & 测试 / 1', start:7, end:9, assetsHost:'https://assets.unipjsk.com'}
test('chart timestamps and audio trim are independent',()=>{
  const url=new URL(mod.chartPracticeLink({...source, vocalBundle:'0001_01', trim:2.38}))
  const p=url.searchParams
  assert.equal(p.get('practice'),'5000-11000')
  assert.equal(p.get('offset'),'2380')
  assert.equal(p.get('mode'),'play')
  assert.equal(p.get('difficulty'),'4')
  assert.equal(p.get('title'),source.title)
  assert.equal(p.get('sus'),'https://assets.unipjsk.com/startapp/music/music_score/0001_01/master')
  assert.match(p.get('bgm'),/0001_01\.mp3$/)
})
test('intro, custom charts, invalid inputs and unknown hosts',()=>{
  for(const patch of [{musicId:null},{start:NaN},{end:Infinity},{difficulty:'other'},{start:10}]){
    assert.equal(mod.chartPracticeLink({...source,...patch}),null)
  }
  const url=new URL(mod.chartPracticeLink({...source,start:0,end:2,assetsHost:'https://other.example',vocalBundle:'../local'}))
  assert.equal(url.searchParams.get('practice'),'0-4000')
  assert.ok(!url.href.includes('other.example'))
  assert.ok(!url.searchParams.has('bgm'))
})

test('curve selection, leading and trailing clamp and explicit inputs', () => {
  assert.deepEqual(mod.curveSection(74.86, 100), {from: 75, to: 77})
  assert.deepEqual(mod.curveSection(100, 100), {from: 98, to: 100})
  assert.equal(mod.curveSection(100, NaN), null)
  assert.equal(mod.practiceTime(60125), '1:00.125')
  assert.deepEqual(mod.practiceRange(98, 100, 100), {from:98000,to:100000,a:96000,b:100000})
  assert.equal(mod.practiceRange(101, 110, 99),null)
  const p = new URL(mod.chartPracticeLink({...source,input:'keyboard',start:75,end:77})).searchParams
  assert.equal(p.get('mode'),'keyboard')
  assert.equal(p.get('practice'),'73000-79000')
  assert.equal(p.get('practiceFocus'),'75000-77000')
  assert.equal(new URL(mod.chartPracticeLink({...source,input:'touch'})).searchParams.get('practiceInput'),'touch')
})
