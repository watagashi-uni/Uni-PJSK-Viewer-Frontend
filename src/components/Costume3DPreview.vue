<script lang="ts">
// 只插入一次资源域名的 preconnect
let preconnectAdded = false
</script>

<script setup lang="ts">
/**
 * Costume3DPreview - 衣装 3D 预览
 *
 * 引擎（alone-3d-engine）按需加载，直接读取游戏原始资源包，用游戏衣装商店的相机、灯光和材质渲染。
 * 视角由宿主控制：左右拖动转身，上下拖动移动画面，滚轮 / 双指捏合缩放。
 *
 * recipe 组装规则（与游戏内 CostumeShop 一致）：
 * - 未选择的槽位用 role catalog 声明的角色默认部件补全；
 * - 单独的发饰戴在空头（未設定）上，不和默认头自带的饰品叠加；
 * - 已选择但 registry 中不可用的部件直接提示暂无，不静默回退；
 * - 具体槽位以 role registry 的 headCostume3dAssetbundleType 为准；
 * - registry 标记 missing 的早期部件同样视为不可用。
 */
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { Box, Check, RotateCcw, Maximize2, Minimize2, Save } from 'lucide-vue-next'
import type { Haruki3DKernel } from 'alone-3d-engine'
import { useMasterStore } from '@/stores/master'
import { COSTUME_3D_BASE_URL, isWebGL2Supported, loadCostumeContent, onCostumeDownload } from '@/utils/haruki3d'
import {
  bareHeadCostume3dId,
  findRuntimePart,
  loadRuntimeRoleData,
} from '@/utils/haruki3dRegistry'
import type { CostumePart, CostumeColorVariant } from '@/types/costume'
import { trackEvent } from '@/utils/analytics'
import { useCharacterName } from '@/composables/useCharacterName'
import { useSavedOutfits } from '@/composables/useSavedOutfits'
import { useWornOutfits } from '@/composables/useWornOutfits'
import { completeOutfit } from '@/utils/completeOutfit'
import type { OutfitChoice } from '@/utils/savedOutfits'
import ZhText from '@/components/ZhText.vue'

interface Character {
  id: number
  unit: string
  firstName?: string | null
  givenName?: string
}

interface Character3dRole {
  id: number
  characterId: number
  unit: string
}

const { characterName } = useCharacterName()
const props = defineProps<{
  characterId: number
  unit?: string
  parts?: CostumePart[]
  selection?: {
    body?: CostumeColorVariant | null
    head?: CostumeColorVariant | null
    hair?: CostumeColorVariant | null
  }
  bodyRole?: {
    characterId: number
    unit: string
  } | null
  /** 展示动作改用这个角色的（身体动作 + 表情）；不传就是当前角色自己的 */
  motionRole?: {
    characterId: number
    unit: string
  } | null
}>()

const masterStore = useMasterStore()

const started = ref(false)
const isBusy = ref(false)
const errorMsg = ref('')
const viewerHost = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const unitOptions = ref<string[]>([])
const selectedUnit = ref('')
// 自由搭配由父页面统一选择组合；详情页仍可使用内部的组合选择器。
const effectiveUnit = computed(() => props.unit ?? selectedUnit.value)
const selectedColorId = ref(1)
const motionOptions = ref<{ roleId: string; label: string }[]>([])
const selectedMotionRole = ref('')
const archiveBackground = ref(false)
const backgroundBusy = ref(false)
const backgroundError = ref('')
const unitNames: Record<string, string> = {
  piapro: 'VIRTUAL SINGER', light_sound: 'Leo/need', light_music_club: 'Leo/need', idol: 'MORE MORE JUMP!',
  street: 'Vivid BAD SQUAD', theme_park: 'Wonderlands×Showtime', school_refusal: '25时，在Nightcord。',
}

// 加载进度：需要哪些包是解析过程中逐步发现的，无法事先知道总数，
// 按"已完成 / 已发现"做收敛式进度条。
const progressStarted = ref(0)
const progressDone = ref(0)
const progressBytes = ref(0)
const progressText = computed(() => {
  if (!progressStarted.value) return '正在读取衣装数据…'
  const mb = progressBytes.value / 1048576
  return `已加载 ${progressDone.value} / ${progressStarted.value} 个文件${mb > 0.05 ? ` · ${mb.toFixed(1)} MB` : ''}`
})

let kernel: Haruki3DKernel | null = null
let resizeObserver: ResizeObserver | null = null
let intersectionObserver: IntersectionObserver | null = null
let viewerInView = true
let stopProgress: (() => void) | null = null
let recipeLoadGeneration = 0
let initializing = false
let disposed = false

// 视角：zoom 1 是游戏里最近的上半身视角，0.5 是最远的全身视角，超过 1 比游戏里更近
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3
let viewYaw = 0
let viewZoom = MIN_ZOOM
let viewHeight = 0
// 画面高度对应的米数，用来把拖动的像素换算成镜头移动距离（引擎加载后替换）
let studioFrameHeight: (zoom: number) => number = () => 1
const pointers = new Map<number, { x: number; y: number }>()

function beginProgress() {
  progressStarted.value = 0
  progressDone.value = 0
  progressBytes.value = 0
  stopProgress ??= onCostumeDownload({
    started: () => { progressStarted.value += 1 },
    finished: bytes => {
      progressDone.value += 1
      progressBytes.value += bytes
    },
  })
}

function endProgress() {
  stopProgress?.()
  stopProgress = null
}

function isSupersededSelectionError(error: unknown): boolean {
  return error instanceof Error
    && error.name === 'AbortError'
    && error.message === 'Custom part selection was superseded by a newer request.'
}

const colorOptions = computed(() => {
  const primary = props.parts?.[0]
  if (!primary) return []
  return primary.variants.map(v => ({ colorId: v.colorId, colorName: v.colorName }))
})

function pickVariant(partType: string): CostumeColorVariant | null {
  if (props.selection && partType in props.selection) {
    return props.selection[partType as keyof typeof props.selection] ?? null
  }
  const part = props.parts?.find(p => p.partType === partType)
  if (!part) return null
  return part.variants.find(v => v.colorId === selectedColorId.value) || part.variants[0] || null
}

async function buildRecipe() {
  const roleData = await loadRuntimeRoleData(props.characterId, effectiveUnit.value)
  const defaults = roleData.defaults
  // 同一个角色换身体不算跨角色，直接用当前组合的部件
  const bodyRole = props.bodyRole && props.bodyRole.characterId !== props.characterId ? props.bodyRole : null
  const bodyRoleData = bodyRole
    ? await loadRuntimeRoleData(bodyRole.characterId, bodyRole.unit)
    : roleData
  const body = pickVariant('body')
  const head = pickVariant('head')
  const hair = pickVariant('hair')

  const bodyEntry = body
    ? findRuntimePart(bodyRoleData, body.costume3dId, ['body'])
    : undefined
  const hairEntry = hair
    ? findRuntimePart(roleData, hair.costume3dId, ['hair'])
    : undefined
  if (body && !bodyEntry) {
    throw new Error('所选衣服暂无 3D 模型')
  }
  if (hair && !hairEntry) {
    throw new Error('所选发型暂无 3D 模型')
  }

  let headCostume3dId = defaults.headCostume3dId
  let headOptionalCostume3dId: number | null = null
  if (head) {
    const headEntry = findRuntimePart(roleData, head.costume3dId, ['head', 'head_optional'])
    if (!headEntry) {
      throw new Error('所选发饰暂无 3D 模型')
    }
    if (headEntry.partType === 'head') {
      headCostume3dId = head.costume3dId
    } else {
      headCostume3dId = bareHeadCostume3dId(roleData)
      headOptionalCostume3dId = head.costume3dId
    }
  }

  return {
    roleId: `${props.characterId}:${effectiveUnit.value}`,
    bodyCostume3dId: bodyRole ? defaults.bodyCostume3dId : body?.costume3dId ?? defaults.bodyCostume3dId,
    ...(bodyRole ? {
      bodyFromCharacterId: bodyRole.characterId,
      bodyFromUnit: bodyRole.unit,
      bodyFromCostume3dId: body?.costume3dId ?? bodyRoleData.defaults.bodyCostume3dId,
    } : {}),
    headCostume3dId,
    hairCostume3dId: hair?.costume3dId ?? defaults.hairCostume3dId,
    headOptionalCostume3dId,
    // 父页面指定了动作来源时以它为准，否则用这里的选择器
    motionRoleId: props.motionRole
      ? `${props.motionRole.characterId}:${props.motionRole.unit}`
      : selectedMotionRole.value || null,
  }
}

// 保存衣装：记下画面里实际穿着的部件（没选的部位是补上的默认部件），换台设备或在别的页面也能照样穿上。
// 自由搭配页的部件都是选好的，按当前选择保存，不用等画面
const { save, find } = useSavedOutfits()
const { wear } = useWornOutfits()
const worn = ref<OutfitChoice | null>(null)
const picked = ref<OutfitChoice | null>(null)
const saveable = computed(() => (props.selection ? picked.value : worn.value))
const isSaved = computed(() => saveable.value !== null && find(saveable.value) !== undefined)
const saveBusy = ref(false)
const saveMessage = ref('')
watch(saveable, () => { saveMessage.value = '' })
let pickGeneration = 0
watch(() => [props.characterId, props.unit, props.bodyRole, props.selection], async () => {
  if (!props.selection) return
  const generation = ++pickGeneration
  // 有部件没有 3D 模型时不能保存，画面那边会说明原因
  const recipe = await buildRecipe().catch(() => null)
  if (generation === pickGeneration) picked.value = recipe && choiceOf(recipe)
}, { immediate: true })

function choiceOf(recipe: Awaited<ReturnType<typeof buildRecipe>>): OutfitChoice {
  return {
    characterId: props.characterId,
    unit: effectiveUnit.value,
    body: recipe.bodyFromCostume3dId ?? recipe.bodyCostume3dId,
    head: recipe.headOptionalCostume3dId ?? recipe.headCostume3dId,
    hair: recipe.hairCostume3dId,
    ...(recipe.bodyFromCharacterId && recipe.bodyFromUnit ? { bodyFrom: { characterId: recipe.bodyFromCharacterId, unit: recipe.bodyFromUnit } } : {}),
  }
}

async function saveOutfit() {
  const choice = saveable.value
  if (!choice || saveBusy.value || isSaved.value) return
  saveBusy.value = true
  try {
    const outfit = await completeOutfit(choice)
    // 自由搭配页选什么就穿什么，这里保存时再给角色换上
    if (!props.selection) wear(outfit)
    saveMessage.value = save(outfit) ?? (props.selection ? '已保存，在下面的「保存的衣装」里' : '已保存并给角色换上，可以在「衣装自由搭配」页更换')
    trackEvent('costume-save', { from: previewSource })
  } catch (error) {
    saveMessage.value = error instanceof Error ? error.message : '保存失败，请重试'
  } finally {
    saveBusy.value = false
  }
}

async function loadContextData() {
  const [charactersData, characterRolesData] = await Promise.all([
    masterStore.getMaster<Character>('gameCharacters'),
    masterStore.getMaster<Character3dRole>('character3ds'),
  ])

  const units = [...new Set(
    characterRolesData
      .filter(role => role.characterId === props.characterId)
      .sort((a, b) => a.id - b.id)
      .map(role => role.unit)
  )]
  const chara = charactersData.find(c => c.id === props.characterId)
  const seen = new Set<string>()
  motionOptions.value = characterRolesData.flatMap(role => {
    const character = charactersData.find(entry => entry.id === role.characterId)
    const roleId = `${role.characterId}:${role.unit}`
    if (!character || !role.unit || seen.has(roleId)) return []
    seen.add(roleId)
    return [{ roleId, label: `${characterName(character) || role.characterId} · ${unitNames[role.unit] ?? role.unit}` }]
  })
  unitOptions.value = units.length > 0 ? units : (chara ? [chara.unit] : [])
  if (!unitOptions.value.includes(selectedUnit.value)) {
    selectedUnit.value = unitOptions.value[0] || ''
  }
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

async function applyRecipe() {
  const activeKernel = kernel
  if (!activeKernel) return
  const generation = ++recipeLoadGeneration
  isBusy.value = true
  errorMsg.value = ''
  worn.value = null
  beginProgress()
  try {
    const recipe = await buildRecipe()
    if (generation !== recipeLoadGeneration || kernel !== activeKernel) return
    await activeKernel.load(recipe)
    if (generation !== recipeLoadGeneration || kernel !== activeKernel) return
    worn.value = choiceOf(recipe)
    syncPlayState()
    // 刚加载完的头一两帧是初始姿势，等动作开始再揭开遮罩；没有在播放时不用等
    for (let i = 0; i < 3 && viewerInView && !document.hidden; i++) await nextFrame()
  } catch (error) {
    if (
      generation !== recipeLoadGeneration
      || kernel !== activeKernel
      || isSupersededSelectionError(error)
    ) {
      return
    }
    console.error('3D 预览加载失败:', error)
    errorMsg.value = error instanceof Error ? error.message : String(error)
    activeKernel.pause()
  } finally {
    if (generation === recipeLoadGeneration && kernel === activeKernel) {
      endProgress()
      isBusy.value = false
    }
  }
}

// 全屏：全平台统一用 CSS 覆盖层（Teleport 到 body）。
// 不用原生 Fullscreen API——各浏览器对 WebGL canvas 上层元素的渲染行为不一致，
// 退出按钮时隐时现；CSS 方案行为完全一致且已验证
const cssFullscreen = ref(false)
const isFullscreen = computed(() => cssFullscreen.value)

function handleFullscreenKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && cssFullscreen.value) {
    cssFullscreen.value = false
  }
}

function toggleFullscreen() {
  cssFullscreen.value = !cssFullscreen.value
}

// CSS 全屏时锁定背景滚动（iOS Safari 上尤其必要）
watch(cssFullscreen, (active) => {
  document.body.style.overflow = active ? 'hidden' : ''
})

// 页面隐藏或画布滚出视口时暂停渲染循环，省电省 GPU
function syncPlayState() {
  if (!kernel || errorMsg.value) return
  if (document.hidden || !viewerInView) kernel.pause()
  else kernel.play()
}

function handleVisibilityChange() {
  syncPlayState()
}

// 视角控制：左右拖动转身，上下拖动移动画面，双指捏合 / 滚轮缩放
function applyZoom(zoom: number) {
  if (!kernel) return
  viewZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
  // 能上下移动的范围随缩放变化，引擎会返回收紧后的高度
  viewHeight = kernel.setViewZoom(viewZoom).heightOffset
}

function beginViewDrag(event: PointerEvent) {
  if (!kernel || isBusy.value || (event.pointerType === 'mouse' && event.button !== 0) || pointers.size >= 2) return
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  canvasEl.value?.setPointerCapture(event.pointerId)
}

function updateViewDrag(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (!previous || !kernel) return
  const current = { x: event.clientX, y: event.clientY }
  pointers.set(event.pointerId, current)
  const bounds = canvasEl.value?.getBoundingClientRect()
  const width = Math.max(bounds?.width ?? 1, 1)
  const height = Math.max(bounds?.height ?? 1, 1)
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1]
  if (other) {
    const before = Math.hypot(previous.x - other.x, previous.y - other.y)
    const after = Math.hypot(current.x - other.x, current.y - other.y)
    if (before > 0) applyZoom(viewZoom * after / before)
  } else {
    // 和游戏一样，画面跟着手指转
    viewYaw -= (current.x - previous.x) / width * 180
    kernel.setViewYawDegrees(viewYaw)
  }
  // 双指时两根手指各算一半，移动的是中点
  const metres = (current.y - previous.y) / height * studioFrameHeight(viewZoom) / pointers.size
  if (metres) viewHeight = kernel.setViewHeightOffset(viewHeight + metres).heightOffset
}

function endViewDrag(event: PointerEvent) {
  if (!pointers.delete(event.pointerId)) return
  if (canvasEl.value?.hasPointerCapture(event.pointerId)) canvasEl.value.releasePointerCapture(event.pointerId)
}

function zoomWithWheel(event: WheelEvent) {
  if (!kernel || isBusy.value) return
  // 触控板捏合是 ctrl+wheel，步进小得多；行模式的滚轮换算成像素
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
  applyZoom(viewZoom * Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.0015)))
}

async function toggleArchiveBackground() {
  const activeKernel = kernel
  if (!activeKernel?.setBackground || backgroundBusy.value) return
  backgroundBusy.value = true
  backgroundError.value = ''
  const next = !archiveBackground.value
  try {
    await activeKernel.setBackground(next ? 'archive' : 'transparent')
    if (kernel === activeKernel && !disposed) archiveBackground.value = next
  } catch (error) {
    if (kernel === activeKernel && !disposed) backgroundError.value = `背景加载失败：${error instanceof Error ? error.message : String(error)}`
  } finally {
    if (kernel === activeKernel && !disposed) backgroundBusy.value = false
  }
}

async function releaseViewer() {
  recipeLoadGeneration += 1
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  document.removeEventListener('keydown', handleFullscreenKeydown)
  endProgress()
  resizeObserver?.disconnect()
  resizeObserver = null
  intersectionObserver?.disconnect()
  intersectionObserver = null
  const activeKernel = kernel
  kernel = null
  pointers.clear()
  backgroundBusy.value = false
  if (activeKernel) await activeKernel.destroy()
}

// Custom combinations pass a selection; costume detail pages pass fixed parts.
const previewSource = props.selection ? 'custom' : 'detail'

async function start() {
  if (initializing || kernel || disposed) return
  initializing = true
  started.value = true
  isBusy.value = true
  errorMsg.value = ''
  try {
    if (!isWebGL2Supported()) {
      throw new Error('当前浏览器不支持 WebGL 2，无法显示 3D 预览')
    }
    await nextTick()
    await loadContextData()
    if (disposed) return

    const [{ createHaruki3DKernel, studioViewFrameHeight }, content] = await Promise.all([
      import('alone-3d-engine'),
      loadCostumeContent(),
    ])
    if (disposed) return
    if (!canvasEl.value || !viewerHost.value) throw new Error('预览画布初始化失败')
    studioFrameHeight = studioViewFrameHeight
    kernel = createHaruki3DKernel({
      canvas: canvasEl.value,
      content,
      background: archiveBackground.value ? 'archive' : 'transparent',
    })
    kernel.setViewYawDegrees(viewYaw)
    applyZoom(viewZoom)

    const host = viewerHost.value!
    const resize = () => {
      const { width, height } = host.getBoundingClientRect()
      if (width > 0 && height > 0) kernel?.resize(width, height)
    }
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)
    resize()
    intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      viewerInView = entry.isIntersecting
      syncPlayState()
    })
    intersectionObserver.observe(host)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    document.addEventListener('keydown', handleFullscreenKeydown)

    await applyRecipe()
    // applyRecipe reports its own failures through errorMsg instead of throwing.
    if (!disposed) trackEvent('costume-3d', { from: previewSource, status: errorMsg.value ? 'failed' : 'done' })
  } catch (error) {
    await releaseViewer()
    if (disposed) return
    trackEvent('costume-3d', { from: previewSource, status: isWebGL2Supported() ? 'failed' : 'unsupported' })
    console.error('3D 预览初始化失败:', error)
    errorMsg.value = error instanceof Error ? error.message : String(error)
    isBusy.value = false
  } finally {
    initializing = false
  }
}

async function retry() {
  if (isBusy.value || disposed) return
  if (kernel) await applyRecipe()
  else await start()
}

// 切换配色 / 组合（VS 角色分组合角色包）时重新装配；引擎内部会序列化并丢弃过期请求
watch([selectedColorId, effectiveUnit, selectedMotionRole], () => {
  if (kernel) applyRecipe()
})

watch(
  () => [
    props.characterId,
    props.bodyRole?.characterId,
    props.bodyRole?.unit,
    props.selection?.body?.costume3dId,
    props.selection?.head?.costume3dId,
    props.selection?.hair?.costume3dId,
    props.motionRole?.characterId,
    props.motionRole?.unit,
  ],
  async ([characterId], previous) => {
    if (!kernel) return
    if (characterId !== previous?.[0]) {
      await loadContextData()
    }
    await applyRecipe()
  }
)

onMounted(() => {
  // 提前和资源域名建立连接，点开预览时省一次握手
  const assetsOrigin = new URL(COSTUME_3D_BASE_URL, window.location.href).origin
  if (!preconnectAdded && assetsOrigin !== window.location.origin) {
    preconnectAdded = true
    const link = document.createElement('link')
    link.rel = 'preconnect'
    link.href = assetsOrigin
    link.crossOrigin = 'anonymous'
    document.head.appendChild(link)
  }
})

onBeforeUnmount(() => {
  disposed = true
  document.body.style.overflow = ''
  void releaseViewer()
})
</script>

<template>
  <div>
    <h3 class="font-semibold text-primary mb-3 flex items-center gap-2">
      <Box class="w-5 h-5" /> 3D 预览
    </h3>

    <!-- 未开始：按需加载入口 -->
    <div v-if="!started" class="bg-base-200 rounded-xl p-6 flex flex-col items-center gap-3">
      <p class="text-sm text-base-content/60">在线预览该衣装的 3D 模型{{ props.selection ? '，不加载也可以直接保存' : '' }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <button class="btn btn-primary btn-sm" @click="start">
          <Box class="w-4 h-4" /> 加载 3D 预览
        </button>
        <button v-if="props.selection" class="btn btn-outline btn-sm" :disabled="!saveable || isSaved || saveBusy" @click="saveOutfit">
          <Check v-if="isSaved" class="w-4 h-4" />
          <Save v-else class="w-4 h-4" />
          {{ isSaved ? '已保存' : '保存衣装' }}
        </button>
      </div>
      <p v-if="saveMessage" role="status" class="text-xs text-base-content/70">{{ saveMessage }}</p>
    </div>

    <template v-else>
      <!-- 控制栏 -->
      <div class="flex flex-wrap items-center gap-3 mb-3">
        <div v-if="colorOptions.length > 1" class="flex flex-wrap gap-1.5">
          <button
            v-for="color in colorOptions"
            :key="color.colorId"
            class="btn btn-xs"
            :class="selectedColorId === color.colorId ? 'btn-primary' : 'btn-outline'"
            :disabled="isBusy"
            @click="selectedColorId = color.colorId"
          >
            <ZhText :text="color.colorName" table="costume3ds" path="colorName" layout="inline" />
          </button>
        </div>
        <select
          v-if="props.unit === undefined && unitOptions.length > 1"
          v-model="selectedUnit"
          class="select select-bordered select-xs w-40"
          :disabled="isBusy"
        >
          <option v-for="unitOption in unitOptions" :key="unitOption" :value="unitOption">{{ unitOption }}</option>
        </select>
        <button class="btn btn-xs btn-outline gap-1" @click="toggleFullscreen">
          <Minimize2 v-if="isFullscreen" class="w-3.5 h-3.5" />
          <Maximize2 v-else class="w-3.5 h-3.5" />
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </button>
        <button class="btn btn-xs btn-outline" :aria-pressed="archiveBackground" :disabled="isBusy || backgroundBusy" @click="toggleArchiveBackground">
          {{ backgroundBusy ? '正在加载背景…' : archiveBackground ? '隐藏原版背景' : '显示原版背景' }}
        </button>
        <button class="btn btn-xs btn-outline gap-1" :disabled="!saveable || isSaved || saveBusy" @click="saveOutfit">
          <Check v-if="isSaved" class="w-3.5 h-3.5" />
          <Save v-else class="w-3.5 h-3.5" />
          {{ isSaved ? '已保存' : '保存衣装' }}
        </button>
        <label v-if="props.motionRole === undefined && motionOptions.length" class="flex items-center gap-2 text-xs">
          展示动作
          <select v-model="selectedMotionRole" aria-label="展示动作来源" class="select select-bordered select-xs w-48" :disabled="isBusy">
            <option value="">当前角色</option>
            <option v-for="motion in motionOptions" :key="motion.roleId" :value="motion.roleId">{{ motion.label }}</option>
          </select>
        </label>
      </div>
      <p v-if="saveMessage" role="status" class="text-xs text-base-content/70 mb-3">{{ saveMessage }}</p>
      <p v-if="backgroundError" role="status" class="text-xs text-error mb-3">{{ backgroundError }}</p>

      <!-- 画布。CSS 全屏时 Teleport 到 body：详情页卡片的入场动画会在祖先留下
           transform，fixed 定位会被它劫持导致盖不住页面 header（Safari 尤其明显） -->
      <Teleport to="body" :disabled="!cssFullscreen">
        <div
          ref="viewerHost"
          class="bg-base-200 overflow-hidden"
          :class="cssFullscreen ? 'fixed inset-0 z-[1000]' : 'relative w-full aspect-[7/5] rounded-xl'"
        >
          <canvas
            ref="canvasEl"
            class="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
            @pointerdown="beginViewDrag"
            @pointermove="updateViewDrag"
            @pointerup="endViewDrag"
            @pointercancel="endViewDrag"
            @lostpointercapture="endViewDrag"
            @wheel.prevent="zoomWithWheel"
          ></canvas>

          <!-- 进入全屏（transform-gpu 强制独立合成层，避免 Safari 把它画到 WebGL canvas 下面；
               全屏中的退出按钮在下方 body 层单独渲染，避开 canvas 兄弟元素的合成问题） -->
          <!-- absolute!/fixed! 加 important：jirai 等主题的 [data-theme] .btn 会用更高优先级覆盖 position -->
          <button
            v-if="!cssFullscreen"
            class="btn btn-sm btn-circle bg-base-100/90 border border-base-300 shadow-md absolute! top-2 right-2 z-30 transform-gpu"
            title="全屏预览"
            @click="toggleFullscreen"
          >
            <Maximize2 class="w-4 h-4" />
          </button>

          <!-- 加载进度 -->
          <div v-if="isBusy" class="absolute inset-0 z-20 grid place-items-center bg-base-200/70">
            <div class="flex flex-col items-center gap-3 text-center px-4">
              <progress
                class="progress progress-primary w-56 max-w-full"
                :value="progressDone"
                :max="Math.max(progressStarted, 1)"
              ></progress>
              <p class="text-xs text-base-content/70">{{ progressText }}</p>
            </div>
          </div>

          <div v-if="errorMsg" class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-base-200/90 p-4 text-center">
            <p class="text-sm text-error break-all max-w-full">{{ errorMsg }}</p>
            <button class="btn btn-sm btn-outline" :disabled="isBusy" @click="retry">
              <RotateCcw class="w-4 h-4" /> 重试
            </button>
          </div>
        </div>
      </Teleport>

      <!-- CSS 全屏的退出按钮：独立挂在 body 层（z 高于全屏容器），
           不作为 canvas 的兄弟元素，避开 iOS Safari 的合成层 bug；留出刘海安全区 -->
      <Teleport to="body">
        <button
          v-if="cssFullscreen"
          class="btn btn-circle bg-base-100/90 border border-base-300 shadow-md fixed! right-3 z-[1001]"
          style="top: calc(0.75rem + env(safe-area-inset-top))"
          title="退出全屏"
          @click="toggleFullscreen"
        >
          <Minimize2 class="w-5 h-5" />
        </button>
      </Teleport>

      <p class="text-xs text-base-content/50 mt-2">
        左右拖动旋转 · 上下拖动移动画面 · 滚轮 / 捏合缩放
      </p>
    </template>
  </div>
</template>
