import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import ts from "typescript"

const src = readFileSync(new URL('../src/utils/mv3dTiming.ts', import.meta.url), 'utf8')
const obj = {}
new Function('exports', ts.transpileModule(src, {compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(obj)
const {readMvTiming} = obj
const normal = {stage:'ready',elapsed:100,prepare:25,scene:52,shaders:19,firstFrame:4,download:31,decode:30}

test('overlap is allowed, missing fields and invalid stages never appear',()=>{
  assert.equal(readMvTiming(normal).firstFrame,4)
  assert.equal(readMvTiming({...normal,stage:'firstFrame',firstFrame:null}).firstFrame,null)
  assert.equal(readMvTiming({...normal,stage:'constructor'}),null)
  assert.equal(readMvTiming(undefined),null)
  assert.equal(readMvTiming({...normal,firstFrame:null}),null)
})
test('do not show unrelated fields or invalid timing',()=>{
  assert.equal(readMvTiming({...normal,download:145}),null)
  assert.equal(readMvTiming({...normal,decode:Infinity}),null)
  assert.equal(readMvTiming({...normal,shaders:-1}),null)
  assert.equal(readMvTiming({...normal,elapsed:45}),null)
  assert(!('ignored' in readMvTiming({...normal,ignored:'not for display'})))
})
