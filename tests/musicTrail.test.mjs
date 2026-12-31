import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import ts from 'typescript'

const src=readFileSync(new URL('../src/utils/musicTrail.ts',import.meta.url),'utf8')
const mod=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
const api={}
new Function('exports',mod.outputText)(api)
const ctx={owner:'demo',revision:1,spoilers:false}
const songs=[3,5,1,3].map(id=>({id}))
const origin={levels:[26,27],id:5,count:60,path:'/musics?page=2',top:201}

test('use the original display order and stop at both ends',()=>{
  const key=api.musicTrailKey()
  assert.ok(api.saveMusicTrail(key,songs,ctx,origin))
  const n=id=>api.neighbors(key,ctx,origin.path,id)
  assert.equal(n(3).prev,undefined)
  assert.deepEqual(n(5),{prev:3,next:1,at:2,total:3})
  assert.equal(n(1).next,undefined)
  assert.equal(n(2),null)
  assert.deepEqual(api.musicTrail(key,ctx,origin.path).origin,origin)
})
test('do not expose old filters after context change, page reuse or a stale history key',()=>{
  const k=api.musicTrailKey()
  api.saveMusicTrail(k,songs,ctx,origin)
  for(const change of [{owner:'other'},{revision:2},{spoilers:true}])
    assert.equal(api.neighbors(k,{...ctx,...change},origin.path,5),null)
  assert.equal(api.neighbors(k,ctx,'/musics',5),null)
  for(let i=0;i<5;i++) api.saveMusicTrail(api.musicTrailKey(),songs,ctx,origin)
  assert.equal(api.neighbors(k,ctx,origin.path,5),null)
})
test('one song or an unrelated origin does not create a trail',()=>{
  assert.equal(api.saveMusicTrail('one',[{id:5}],ctx,origin),false)
  assert.equal(api.saveMusicTrail('empty',songs,ctx,{...origin,id:42}),false)
})
