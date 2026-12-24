import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse, compileScript } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import ts from 'typescript'

// Execute the real SFC and its template with Vue's renderer. GPU/network boundaries
// are replaced so role selection and retry behavior run without a browser or CDN.
const filename = new URL('../src/components/Costume3DPreview.vue', import.meta.url)
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename: filename.pathname })
const script = compileScript(descriptor, { id: 'costume-preview-test', inlineTemplate: true })
const code = ts.transpileModule(script.content, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText

// The registry helpers are plain functions: use the real ones, without their network side.
const registryModule = {}
new Function('require', 'exports', ts.transpileModule(readFileSync(new URL('../src/utils/haruki3dRegistry.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText)(() => ({}), registryModule)

const makeNode = type => ({
  type, props: {}, children: [], parent: null, text: '', style: {},
  getBoundingClientRect: () => ({ width: 700, height: 500 }),
  setPointerCapture() {}, hasPointerCapture: () => true, releasePointerCapture() {},
})
const textOf = node => node.text + node.children.map(textOf).join('')
function find(node, predicate) {
  if (predicate(node)) return node
  for (const child of node.children) { const match = find(child, predicate); if (match) return match }
}
// Nodes link to their parents: hand assertions a boolean, never a node, or a failure prints the whole tree.
const has = (node, predicate) => Boolean(find(node, predicate))
const isMotionSelect = node => node.props['aria-label'] === '展示动作来源'
const isUnitSelect = node => node.type === 'select' && !isMotionSelect(node)
const flush = async () => { for (let i = 0; i < 12; i++) await Vue.nextTick() }

function mountPreview(props, options = {}) {
  const body = makeNode('body')
  const root = makeNode('root')
  const recipes = []
  const roles = []
  const modulesLoaded = []
  const originalOptions = []
  const backgrounds = []
  const yaws = []
  const zooms = []
  const heights = []
  const downloads = []
  let engines = 0
  let destroyed = 0
  let masterFailed = false
  let initFailed = false
  let recipeFailed = false
  let backgroundFailed = false
  const globals = new Map(['window', 'document', 'ResizeObserver', 'IntersectionObserver', 'requestAnimationFrame'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  const previousError = console.error
  const errors = []
  console.error = (...args) => errors.push(args)
  globalThis.window = { fetch: async () => new Response(), setTimeout, clearTimeout, location: new URL('http://localhost/') }
  globalThis.document = {
    hidden: false, body,
    head: { appendChild() {} },
    createElement: makeNode,
    addEventListener() {}, removeEventListener() {},
  }
  globalThis.requestAnimationFrame = callback => { queueMicrotask(callback) }
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }
  globalThis.IntersectionObserver = class { observe() {} disconnect() {} }
  const content = { name: 'mirror' }
  const fakeMaster = {
    async getMaster(name) {
      if (options.waitForMaster) await options.waitForMaster
      if (options.failMaster && !masterFailed) { masterFailed = true; throw new Error('temporary master failure') }
      return name === 'gameCharacters'
        ? [{ id: 21, unit: 'piapro' }]
        : [{ id: 1, characterId: 21, unit: 'piapro' }, { id: 2, characterId: 21, unit: 'light_music_club' }]
    },
  }
  const modules = {
    vue: { ...Vue, vModelSelect: {} },
    'lucide-vue-next': Object.fromEntries(['Box', 'Check', 'RotateCcw', 'Maximize2', 'Minimize2', 'Save'].map(name => [name, { render: () => Vue.h('i') }])),
    '@/stores/master': { useMasterStore: () => fakeMaster },
    '@/utils/haruki3d': {
      COSTUME_3D_BASE_URL: 'https://assets.example/raw/jp/', isWebGL2Supported: () => true,
      loadCostumeContent: async () => content,
      onCostumeDownload(listener) { downloads.push(listener); return () => downloads.splice(downloads.indexOf(listener), 1) },
    },
    '@/utils/haruki3dRegistry': {
      ...registryModule,
      async loadRuntimeRoleData(characterId, unit) {
        roles.push(`${characterId}:${unit}`)
        if (options.missingRole) throw new Error('该角色暂无完整的 3D role catalog')
        return { defaults: { bodyCostume3dId: 1, headCostume3dId: 2, hairCostume3dId: 3 }, registry: options.registry ?? [] }
      },
    },
    'alone-3d-engine': {
      studioViewFrameHeight: () => 2,
      createHaruki3DKernel(settings) {
        engines++
        originalOptions.push(settings)
        if (options.failInit && !initFailed) { initFailed = true; throw new Error('temporary engine failure') }
        return {
          async load(recipe) {
            if (options.failRecipe && !recipeFailed) { recipeFailed = true; throw new Error('temporary package failure') }
            options.onLoad?.(downloads)
            recipes.push(recipe)
          },
          play() {}, pause() {}, resize() {}, async destroy() { destroyed++ },
          setViewYawDegrees: degrees => yaws.push(degrees),
          setViewZoom(zoom) { zooms.push(zoom); return { zoom, heightOffset: 0 } },
          setViewHeightOffset(metres) { heights.push(metres); return { zoom: 1, heightOffset: metres } },
          async setBackground(background) {
            if (options.failBackground && !backgroundFailed) { backgroundFailed = true; throw new Error('temporary background failure') }
            backgrounds.push(background)
          },
        }
      },
    },
    '@/utils/analytics': { trackEvent() {} },
    '@/composables/useSavedOutfits': { useSavedOutfits: () => ({ save: () => null, find: () => undefined }) },
    '@/composables/useWornOutfits': { useWornOutfits: () => ({ wear() {} }) },
    '@/utils/completeOutfit': { completeOutfit: async choice => ({ ...choice }) },
    '@/composables/useCharacterName': { useCharacterName: () => ({ characterName: character => `${character?.id ?? ''}` }) },
    '@/components/ZhText.vue': { default: { props: ['text'], render() { return Vue.h('span', this.text) } } },
  }
  const output = { exports: {} }
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, `unexpected dependency ${name}`)
    modulesLoaded.push(name)
    return modules[name]
  }, output, output.exports)
  const renderer = Vue.createRenderer({
    createElement: makeNode, createText: text => ({ ...makeNode('text'), text }),
    createComment: () => ({ ...makeNode('comment'), text: '' }),
    setText: (node, text) => { node.text = text },
    setElementText: (node, text) => { node.text = text; node.children = [] },
    parentNode: node => node.parent,
    nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
    insert(node, parent, anchor = null) {
      if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
      const index = anchor ? parent.children.indexOf(anchor) : -1
      if (index < 0) parent.children.push(node); else parent.children.splice(index, 0, node)
      node.parent = parent
    },
    remove(node) { node.parent?.children.splice(node.parent.children.indexOf(node), 1); node.parent = null },
    patchProp: (node, key, _previous, next) => { node.props[key] = next },
    querySelector: selector => selector === 'body' ? body : null,
  })
  const state = Vue.reactive(props)
  const app = renderer.createApp({ render: () => Vue.h(output.exports.default, state) })
  app.mount(root)
  let mounted = true
  return {
    state, recipes, roles, root, errors, modulesLoaded, originalOptions, backgrounds, yaws, zooms, heights, downloads, content,
    engines: () => engines, destroyed: () => destroyed,
    async click(label) {
      const button = find(root, node => node.type === 'button' && textOf(node).includes(label))
      assert.ok(Boolean(button), `button ${label} is rendered`)
      await button.props.onClick()
      await flush()
    },
    unmount() { if (mounted) { app.unmount(); mounted = false } },
    close() {
      this.unmount()
      console.error = previousError
      for (const [key, descriptor] of globals) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]
      }
    },
  }
}

test('parent unit drives role and body defaults, including later VS unit changes', async () => {
  const preview = mountPreview({ characterId: 21, unit: 'light_music_club' })
  try {
    await preview.click('加载 3D 预览')
    assert.equal(preview.recipes.at(-1).roleId, '21:light_music_club')
    assert.equal(preview.recipes.at(-1).bodyFromCharacterId, undefined)
    assert.equal(has(preview.root, isUnitSelect), false, 'controlled preview has no second unit selector')
    preview.state.unit = 'piapro'
    await flush()
    assert.equal(preview.recipes.at(-1).roleId, '21:piapro')
    assert.equal(preview.recipes.at(-1).bodyFromCharacterId, undefined)
    preview.state.bodyRole = { characterId: 1, unit: 'light_music_club' }
    await flush()
    assert.equal(preview.recipes.at(-1).roleId, '21:piapro')
    assert.equal(preview.recipes.at(-1).bodyFromCharacterId, 1, 'cross-body role remains independent')
    assert.equal(preview.recipes.at(-1).bodyFromUnit, 'light_music_club')
    assert.equal(preview.recipes.at(-1).bodyFromCostume3dId, 1, 'nothing chosen: the default body of the other character')
    preview.state.bodyRole = { characterId: 21, unit: 'piapro' }
    await flush()
    assert.equal(preview.recipes.at(-1).bodyFromCharacterId, undefined, 'the same character is not a borrowed body')
  } finally { preview.close() }
})

test('costume details retain their own unit selector when no parent unit is supplied', async () => {
  const preview = mountPreview({ characterId: 21 })
  try {
    await preview.click('加载 3D 预览')
    assert.equal(preview.recipes.at(-1).roleId, '21:piapro')
    assert.ok(has(preview.root, isUnitSelect))
    const select = find(preview.root, isUnitSelect)
    select.props['onUpdate:modelValue']('light_music_club')
    await flush()
    assert.equal(preview.recipes.at(-1).roleId, '21:light_music_club')
  } finally { preview.close() }
})

test('a separate head accessory goes on the bare head, not on a default head with its own accessory', async () => {
  const part = (costume3dId, partType, status = 'ready') => ({ costume3dId, partType, status })
  const registry = [
    part(2, 'head'), part(4, 'head'), part(5, 'head_optional', 'empty'), part(6, 'head_optional'), part(3, 'hair'),
  ]
  const preview = mountPreview({ characterId: 21, unit: 'piapro', selection: { body: null, head: null, hair: null } }, { registry })
  const heads = () => [preview.recipes.at(-1).headCostume3dId, preview.recipes.at(-1).headOptionalCostume3dId]
  const choose = async id => { preview.state.selection = { body: null, head: { costume3dId: id }, hair: null }; await flush(); return heads() }
  try {
    await preview.click('加载 3D 预览')
    assert.deepEqual(heads(), [2, null], 'nothing chosen: the default head')
    assert.deepEqual(await choose(6), [5, 6], 'separate accessory')
    assert.deepEqual(await choose(5), [5, 5], '未設定')
    assert.deepEqual(await choose(4), [4, null], 'whole head')
  } finally { preview.close() }
})

for (const failure of ['failMaster', 'failInit', 'failRecipe']) {
  test(`retry recovers ${failure} without remounting the preview`, async () => {
    const preview = mountPreview({ characterId: 21, unit: 'piapro' }, { [failure]: true })
    try {
      await preview.click('加载 3D 预览')
      assert.equal(preview.recipes.length, 0)
      await preview.click('重试')
      assert.equal(preview.recipes.length, 1)
      assert.equal(preview.recipes[0].roleId, '21:piapro')
      assert.equal(preview.engines(), failure === 'failInit' ? 2 : 1)
    } finally { preview.close() }
  })
}

test('leaving during initialization never creates a detached engine', async () => {
  let finishMaster
  const waitForMaster = new Promise(resolve => { finishMaster = resolve })
  const preview = mountPreview({ characterId: 21, unit: 'piapro' }, { waitForMaster })
  try {
    const loading = preview.click('加载 3D 预览')
    await flush()
    preview.unmount()
    finishMaster()
    await loading
    assert.equal(preview.engines(), 0)
    assert.equal(preview.recipes.length, 0)
  } finally { preview.close() }
})

test('engine stays lazy and supports background, motion and view controls', async () => {
  const preview = mountPreview({ characterId: 21, unit: 'piapro' })
  try {
    assert.equal(preview.modulesLoaded.includes('alone-3d-engine'), false)
    await preview.click('加载 3D 预览')
    assert.equal(preview.originalOptions[0].content, preview.content)
    assert.equal(preview.originalOptions[0].background, 'transparent')
    assert.equal(preview.zooms.at(-1), 0.5, 'starts on the whole character')
    assert.equal(preview.recipes.at(-1).motionRoleId, null)
    await preview.click('显示原版背景')
    await preview.click('隐藏原版背景')
    assert.deepEqual(preview.backgrounds, ['archive', 'transparent'])
    assert.equal(preview.recipes.length, 1, 'background changes do not reload the costume')
    const motion = find(preview.root, isMotionSelect)
    motion.props['onUpdate:modelValue']('21:light_music_club')
    await flush()
    assert.equal(preview.recipes.at(-1).motionRoleId, '21:light_music_club')
    assert.equal(preview.recipes.at(-1).roleId, '21:piapro', 'motion does not replace the selected character')

    // The canvas is 700 x 500 and shows 2 metres.
    const { props } = find(preview.root, node => node.type === 'canvas')
    const pointer = (pointerId, clientX, clientY, extra) => ({ pointerId, clientX, clientY, button: 0, ...extra })
    props.onPointerdown(pointer(1, 0, 0))
    props.onPointermove(pointer(1, 350, 0))
    assert.equal(preview.yaws.at(-1), -90, 'the character follows a horizontal drag')
    props.onPointermove(pointer(1, 350, 250))
    assert.equal(preview.heights.at(-1), 1, 'a vertical drag moves the picture by the same distance')
    props.onPointerup(pointer(1))
    props.onPointermove(pointer(1, 700, 500))
    assert.equal(preview.yaws.at(-1), -90, 'drag ends on pointer release')
    props.onPointerdown(pointer(1, 100, 0, { pointerType: 'touch' }))
    props.onPointerdown(pointer(2, 200, 0, { pointerType: 'touch' }))
    props.onPointermove(pointer(2, 300, 0, { pointerType: 'touch' }))
    assert.equal(preview.zooms.at(-1), 1, 'pinching out to twice the distance doubles the zoom')
    assert.equal(preview.yaws.at(-1), -90, 'pinching does not turn the view')
    props.onPointermove(pointer(2, 9000, 0, { pointerType: 'touch' }))
    assert.equal(preview.zooms.at(-1), 3, 'zoom is limited')
  } finally { preview.close() }
})

test('a motion chosen by the parent page replaces the built-in selector', async () => {
  const preview = mountPreview({ characterId: 21, unit: 'piapro', motionRole: null })
  try {
    await preview.click('加载 3D 预览')
    assert.equal(has(preview.root, isMotionSelect), false)
    preview.state.motionRole = { characterId: 1, unit: 'light_sound' }
    await flush()
    assert.equal(preview.recipes.at(-1).motionRoleId, '1:light_sound')
  } finally { preview.close() }
})

test('download progress is followed only while loading', async () => {
  let shown
  const preview = mountPreview({ characterId: 21, unit: 'piapro' }, {
    onLoad: downloads => { shown = downloads.length; downloads[0].started(); downloads[0].finished(1048576) },
  })
  try {
    await preview.click('加载 3D 预览')
    assert.equal(shown, 1)
    assert.equal(preview.downloads.length, 0)
  } finally { preview.close() }
})

test('missing role is reported without substituting another character', async () => {
  const preview = mountPreview({ characterId: 1, unit: 'light_music_club' }, { missingRole: true })
  try {
    await preview.click('加载 3D 预览')
    assert.deepEqual(preview.roles, ['1:light_music_club'])
    assert.equal(preview.recipes.length, 0)
    assert.match(textOf(preview.root), /该角色暂无完整的 3D role catalog/)
  } finally { preview.close() }
})

test('background failure keeps the costume available and allows another attempt', async () => {
  const preview = mountPreview({ characterId: 21, unit: 'piapro' }, { failBackground: true })
  try {
    await preview.click('加载 3D 预览')
    await preview.click('显示原版背景')
    assert.match(textOf(preview.root), /背景加载失败/)
    await preview.click('显示原版背景')
    assert.deepEqual(preview.backgrounds, ['archive'])
    assert.equal(preview.recipes.length, 1)
    assert.equal(preview.engines(), 1)
  } finally { preview.close() }
})
