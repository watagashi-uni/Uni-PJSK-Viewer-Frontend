<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'
import { useMasterStore } from '@/stores/master'
import {
  ArrowLeft,
  Check,
  Dices,
  RotateCcw,
  Scissors,
  Shirt,
  Sparkles,
  UserRoundCog,
} from 'lucide-vue-next'
import CharacterOutfits from '@/components/CharacterOutfits.vue'
import Costume3DPreview from '@/components/Costume3DPreview.vue'
import CostumeThumb from '@/components/CostumeThumb.vue'
import SavedOutfits from '@/components/SavedOutfits.vue'
import { useBackToList } from '@/composables/useBackToList'
import type { SavedOutfitEntry } from '@/composables/useSavedOutfits'
import { useWornOutfits } from '@/composables/useWornOutfits'
import { defaultOutfitOf } from '@/data/defaultOutfits'
import { completeOutfit } from '@/utils/completeOutfit'
import { sameChoice, type OutfitChoice, type SavedOutfit } from '@/utils/savedOutfits'
import { characterIconUrl, getUnit } from '@/utils/units'
import { buildCostumeGroups, COSTUME_PART_LABELS } from '@/utils/costume'
import {
  findRuntimePart,
  loadRuntimeRoleData,
  type RuntimeRoleData,
} from '@/utils/haruki3dRegistry'
import type {
  CardCostume3d,
  Costume3d,
  CostumeColorVariant,
  CostumeGroup,
  CostumePart,
} from '@/types/costume'
import PageHeader from '@/components/PageHeader.vue'
import CharacterPicker from '@/components/CharacterPicker.vue'
import { useZh } from '@/composables/useZh'
import { useCharacterName } from '@/composables/useCharacterName'
import ZhText from '@/components/ZhText.vue'

interface Character {
  id: number
  firstName?: string | null
  givenName: string
  unit: string
  gender: string
}

interface Character3dRole {
  id: number
  characterId: number
  unit: string
}

type PickerPart = 'body' | 'head' | 'hair'

interface PickerItem {
  key: string
  /** 列表里显示的名字：整套的名字，空头饰显示自己的（未設定） */
  name: string
  partType: PickerPart
  group: CostumeGroup
  part: CostumePart
  variant: CostumeColorVariant
}

const route = useRoute()
const router = useRouter()
const { characterName: formatCharacterName } = useCharacterName()
const masterStore = useMasterStore()
const settingsStore = useSettingsStore()
const zhCostumes = useZh('costume3ds')

const characters = ref<Character[]>([])
const characterRoles = ref<Character3dRole[]>([])
const groups = ref<CostumeGroup[]>([])
const isLoading = ref(true)
const loadError = ref('')
const runtimeLoading = ref(false)
const runtimeError = ref('')
const roleTransitionActive = ref(false)
const roleTransitionVisible = ref(false)
const roleTransitionLabel = ref('正在准备角色衣装…')

const selectedCharacterId = ref<number | null>(null)
const selectedUnit = ref('')
const crossBodyEnabled = ref(false)
const bodyCharacterId = ref<number | null>(null)
const bodyUnit = ref('')

const mainRoleData = ref<RuntimeRoleData | null>(null)
const bodyRoleData = ref<RuntimeRoleData | null>(null)
/** 预览用的角色和身体，和部件选择一起更新；直接用上面的选择会在数据加载期间拿旧衣服去配新角色 */
const previewRole = ref<{
  characterId: number
  unit: string
  bodyRole: { characterId: number; unit: string } | null
} | null>(null)

const selectedBody = ref<PickerItem | null>(null)
const selectedHead = ref<PickerItem | null>(null)
const selectedHair = ref<PickerItem | null>(null)
const lastPicked = ref<{ partType: PickerPart; item: PickerItem } | null>(null)
const activePart = ref<PickerPart>('body')
const pickerParts: PickerPart[] = ['body', 'head', 'hair']
const expandedItemKeys = ref<Record<PickerPart, string | null>>({
  body: null,
  head: null,
  hair: null,
})

const searches = ref<Record<PickerPart, string>>({
  body: '',
  head: '',
  hair: '',
})
const displayLimits = ref<Record<PickerPart, number>>({
  body: 90,
  head: 90,
  hair: 90,
})

const now = Date.now()
let roleLoadGeneration = 0
let roleTransitionGeneration = 0
let roleLoaderShowTimer: number | null = null
let roleLoaderShownAt = 0

const ROLE_LOADER_DELAY_MS = 140
const ROLE_LOADER_MIN_VISIBLE_MS = 480

function nextAnimationFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()))
}

function clearRoleLoaderShowTimer() {
  if (roleLoaderShowTimer !== null) {
    window.clearTimeout(roleLoaderShowTimer)
    roleLoaderShowTimer = null
  }
}

async function beginRoleTransition(label: string, update: () => void) {
  const generation = ++roleTransitionGeneration
  roleTransitionLabel.value = label
  roleTransitionActive.value = true

  // 快速切换不展示加载动画；超过阈值才在选择器内显示，避免短促闪烁。
  if (!roleTransitionVisible.value) {
    clearRoleLoaderShowTimer()
    roleLoaderShowTimer = window.setTimeout(() => {
      roleLoaderShowTimer = null
      if (generation !== roleTransitionGeneration || !roleTransitionActive.value) return
      roleLoaderShownAt = performance.now()
      roleTransitionVisible.value = true
    }, ROLE_LOADER_DELAY_MS)
  }

  // 先让按钮反馈完成一帧，再更新角色数据。
  await nextTick()
  await nextAnimationFrame()
  if (generation !== roleTransitionGeneration) return
  update()
}

async function finishRoleTransition(generation = roleTransitionGeneration) {
  if (generation !== roleTransitionGeneration) return
  roleTransitionActive.value = false
  clearRoleLoaderShowTimer()
  if (!roleTransitionVisible.value) return

  const remaining = ROLE_LOADER_MIN_VISIBLE_MS - (performance.now() - roleLoaderShownAt)
  if (remaining > 0) {
    await new Promise(resolve => window.setTimeout(resolve, remaining))
  }
  if (generation === roleTransitionGeneration && !roleTransitionActive.value) {
    roleTransitionVisible.value = false
  }
}

const selectedCharacter = computed(() =>
  characters.value.find(character => character.id === selectedCharacterId.value) ?? null
)

const selectedBodyCharacter = computed(() =>
  characters.value.find(character => character.id === effectiveBodyCharacterId.value) ?? null
)

const effectiveBodyCharacterId = computed(() =>
  crossBodyEnabled.value
    ? (bodyCharacterId.value ?? selectedCharacterId.value)
    : selectedCharacterId.value
)

function unitsFor(characterId: number | null): string[] {
  if (characterId === null) return []
  const units = [...new Set(
    characterRoles.value
      .filter(entry => entry.characterId === characterId)
      .sort((a, b) => a.id - b.id)
      .map(entry => entry.unit)
  )]
  if (units.length > 0) return units
  const character = characters.value.find(entry => entry.id === characterId)
  return character ? [character.unit] : []
}

/** 身体用哪个组合：和当前角色相同时跟着角色的组合走，换成别的角色时用对方的第一个组合 */
function defaultBodyUnit(characterId: number | null): string {
  return characterId === selectedCharacterId.value ? selectedUnit.value : (unitsFor(characterId)[0] ?? '')
}

const mainUnitOptions = computed(() => unitsFor(selectedCharacterId.value))
const bodyUnitOptions = computed(() =>
  effectiveBodyCharacterId.value === selectedCharacterId.value ? [] : unitsFor(effectiveBodyCharacterId.value))

function characterName(character: Character | null | undefined): string {
  if (!character) return ''
  return formatCharacterName(character)
}

function itemList(partType: PickerPart): PickerItem[] {
  const characterId = partType === 'body'
    ? effectiveBodyCharacterId.value
    : selectedCharacterId.value
  const roleData = partType === 'body' ? bodyRoleData.value : mainRoleData.value
  if (characterId === null || !roleData) return []

  const items: PickerItem[] = []
  for (const group of groups.value) {
    if (group.characterId !== characterId) continue
    if (!settingsStore.showSpoilers && group.publishedAt > now) continue
    const part = group.parts.find(entry => entry.partType === partType)
    if (!part) continue
    const usableVariants = part.variants.filter(variant =>
      findRuntimePart(
        roleData,
        variant.costume3dId,
        partType === 'head' ? ['head', 'head_optional'] : [partType],
      )
    )
    const firstVariant = usableVariants[0]
    if (!firstVariant) continue
    // 空头饰和默认服装同组，用整套的名字会和自带饰品的默认头重名
    const bareHead = partType === 'head'
      ? findRuntimePart(roleData, firstVariant.costume3dId, ['head_optional'])
      : undefined
    items.push({
      key: `${characterId}:${partType}:${group.key}`,
      name: (bareHead?.status === 'empty' && bareHead.name) || group.name,
      partType,
      group,
      part: { ...part, variants: usableVariants },
      variant: firstVariant,
    })
  }
  return items.sort((a, b) => b.group.representativeId - a.group.representativeId)
}

const baseItems = computed<Record<PickerPart, PickerItem[]>>(() => ({
  body: itemList('body'),
  head: itemList('head'),
  hair: itemList('hair'),
}))

function assetFamily(name: string): string {
  return name
    .toLowerCase()
    .replace(/unique_/g, '')
    .replace(/_(?:body|head|hair)(?:_\d+)?$/i, '')
    .replace(/_\d+$/i, '')
}

function relationScore(candidate: PickerItem, anchor: PickerItem): number {
  if (candidate.group.groupId === anchor.group.groupId) {
    return candidate.variant.colorId === anchor.variant.colorId ? 0 : 1
  }
  if (candidate.group.name === anchor.group.name) {
    return candidate.variant.colorId === anchor.variant.colorId ? 2 : 3
  }
  if (assetFamily(candidate.variant.assetbundleName) === assetFamily(anchor.variant.assetbundleName)) {
    return candidate.variant.colorId === anchor.variant.colorId ? 4 : 5
  }
  return Number.POSITIVE_INFINITY
}

function buildOrderedItems(partType: PickerPart): PickerItem[] {
  const query = searches.value[partType].trim().toLowerCase()
  let items = baseItems.value[partType]
  if (query) {
    items = items.filter(item =>
      zhCostumes.searchText('name', item.name).toLowerCase().includes(query)
      || item.part.variants.some(variant =>
        variant.colorName.toLowerCase().includes(query)
        || String(variant.costume3dId).includes(query)
      )
    )
  }

  const anchor = lastPicked.value?.partType === partType ? null : lastPicked.value?.item
  if (!anchor) return items
  return [...items].sort((a, b) => {
    const score = relationScore(a, anchor) - relationScore(b, anchor)
    return Number.isNaN(score) || score === 0
      ? b.group.representativeId - a.group.representativeId
      : score
  })
}

const orderedItemLists = computed<Record<PickerPart, PickerItem[]>>(() => ({
  body: buildOrderedItems('body'),
  head: buildOrderedItems('head'),
  hair: buildOrderedItems('hair'),
}))

function orderedItems(partType: PickerPart): PickerItem[] {
  return orderedItemLists.value[partType]
}

function visibleItems(partType: PickerPart): PickerItem[] {
  return orderedItems(partType).slice(0, displayLimits.value[partType])
}

function showMore(partType: PickerPart) {
  displayLimits.value[partType] += 90
}

function isRecommended(item: PickerItem, partType: PickerPart): boolean {
  const anchor = lastPicked.value?.partType === partType ? null : lastPicked.value?.item
  return Boolean(anchor && Number.isFinite(relationScore(item, anchor)))
}

function currentSelection(partType: PickerPart): PickerItem | null {
  if (partType === 'body') return selectedBody.value
  if (partType === 'head') return selectedHead.value
  return selectedHair.value
}

const activeSelection = computed(() => currentSelection(activePart.value))
const activeColorSelection = computed(() => {
  const selection = activeSelection.value
  return selection && expandedItemKeys.value[activePart.value] === selection.key
    ? selection
    : null
})

function selectItem(item: PickerItem) {
  const anchor = lastPicked.value?.partType === item.partType ? null : lastPicked.value?.item
  const matchedColor = anchor && Number.isFinite(relationScore(item, anchor))
    ? item.part.variants.find(variant => variant.colorId === anchor.variant.colorId)
    : undefined
  expandedItemKeys.value[item.partType] = item.key
  applySelection({ ...item, variant: matchedColor ?? item.part.variants[0]! })
}

function selectColor(item: PickerItem, variant: CostumeColorVariant) {
  applySelection({ ...item, variant })
}

function applySelection(item: PickerItem) {
  edited = true
  if (item.partType === 'body') selectedBody.value = item
  else if (item.partType === 'head') selectedHead.value = item
  else selectedHair.value = item
  lastPicked.value = { partType: item.partType, item }
}

function pickerIcon(partType: PickerPart) {
  if (partType === 'body') return Shirt
  if (partType === 'head') return Sparkles
  return Scissors
}

function findDefault(items: PickerItem[], costume3dId: number): PickerItem | null {
  for (const item of items) {
    const variant = item.part.variants.find(entry => entry.costume3dId === costume3dId)
    if (variant) return { ...item, variant }
  }
  return items[0] ?? null
}

function resetSelectionsToDefaults() {
  if (!mainRoleData.value || !bodyRoleData.value) return
  selectedBody.value = findDefault(baseItems.value.body, bodyRoleData.value.defaults.bodyCostume3dId)
  selectedHead.value = findDefault(baseItems.value.head, mainRoleData.value.defaults.headCostume3dId)
  selectedHair.value = findDefault(baseItems.value.hair, mainRoleData.value.defaults.hairCostume3dId)
  displayLimits.value = { body: 90, head: 90, hair: 90 }
  expandedItemKeys.value = { body: null, head: null, hair: null }
  lastPicked.value = null
}

/** 正在打开的衣装，等角色的部件数据到齐后再选上；默认衣装不用选 */
let openingOutfit: SavedOutfit | null = null
const outfitNotice = ref('')

function findExact(items: PickerItem[], costume3dId: number): PickerItem | null {
  const item = findDefault(items, costume3dId)
  return item?.variant.costume3dId === costume3dId ? item : null
}

async function showOutfit(characterId: number, outfit: SavedOutfit | null) {
  outfitNotice.value = ''
  openingOutfit = outfit
  if (previewRole.value?.characterId !== characterId) {
    previewRole.value = mainRoleData.value = bodyRoleData.value = null
    selectedBody.value = selectedHead.value = selectedHair.value = null
    activePart.value = 'body'
    searches.value = { body: '', head: '', hair: '' }
  }
  selectedCharacterId.value = characterId
  selectedUnit.value = outfit?.unit ?? unitsFor(characterId)[0] ?? ''
  crossBodyEnabled.value = !!outfit?.bodyFrom
  bodyCharacterId.value = outfit?.bodyFrom?.characterId ?? characterId
  bodyUnit.value = outfit?.bodyFrom?.unit ?? selectedUnit.value
  // 角色没变时不会触发下面的监听，这里总是再载入一次；数据有缓存，前面的载入会自动作废
  await nextTick()
  void loadRoleData(true)
}

function dressOpeningOutfit() {
  const outfit = openingOutfit
  if (!outfit || outfit.characterId !== selectedCharacterId.value) return
  openingOutfit = null
  const parts = [findExact(baseItems.value.body, outfit.body), findExact(baseItems.value.head, outfit.head), findExact(baseItems.value.hair, outfit.hair)] as const
  if (parts[0]) selectedBody.value = parts[0]
  if (parts[1]) selectedHead.value = parts[1]
  if (parts[2]) selectedHair.value = parts[2]
  if (parts.some(part => !part)) {
    outfitNotice.value = outfit.publishedAt > now && !settingsStore.showSpoilers
      ? '这套衣装里有还没公开的部件，没有显示。'
      : '这套衣装里有部件已经找不到，没有选上。'
  }
}

async function loadRoleData(resetAll: boolean) {
  if (selectedCharacterId.value === null || !selectedUnit.value) return
  const targetCharacterId = effectiveBodyCharacterId.value
  if (targetCharacterId === null || !bodyUnit.value) return

  const generation = ++roleLoadGeneration
  const transitionGeneration = roleTransitionGeneration
  const mainCharacterId = selectedCharacterId.value
  const mainUnit = selectedUnit.value
  const bodyCharacter = targetCharacterId
  const targetUnit = bodyUnit.value
  runtimeLoading.value = true
  runtimeError.value = ''
  try {
    const [main, body] = await Promise.all([
      loadRuntimeRoleData(mainCharacterId, mainUnit),
      loadRuntimeRoleData(bodyCharacter, targetUnit),
      loadCostumes(),
    ])
    if (generation !== roleLoadGeneration) return
    mainRoleData.value = main
    bodyRoleData.value = body
    previewRole.value = {
      characterId: mainCharacterId,
      unit: mainUnit,
      bodyRole: crossBodyEnabled.value ? { characterId: bodyCharacter, unit: targetUnit } : null,
    }
    if (resetAll) {
      resetSelectionsToDefaults()
    } else {
      selectedBody.value = findDefault(baseItems.value.body, body.defaults.bodyCostume3dId)
      displayLimits.value.body = 90
      expandedItemKeys.value.body = null
      lastPicked.value = null
    }
    dressOpeningOutfit()
  } catch (error) {
    if (generation !== roleLoadGeneration) return
    console.error('加载自由选择器 3D registry 失败:', error)
    runtimeError.value = error instanceof Error ? error.message : String(error)
  } finally {
    if (generation === roleLoadGeneration) {
      runtimeLoading.value = false
      void finishRoleTransition(transitionGeneration)
    }
  }
}

// ----- 首页是所有角色现在的衣装，点进去换其中一个；换好的马上穿上 -----

const { chosen, wear, wearDefault } = useWornOutfits()
const isPublic = (outfit: SavedOutfit) => settingsStore.showSpoilers || outfit.publishedAt <= Date.now()
const editingId = computed(() => {
  const id = Number(route.query.character)
  return Number.isInteger(id) && id >= 1 && id <= 26 ? id : null
})
const closeEditor = useBackToList('/costumes/custom')
/** 从首页的保存列表打开时，进了编辑页再穿上 */
let openingSaved: SavedOutfitEntry | null = null
/** 自己动过才记下来，刚打开时显示的不算 */
let edited = false
const wearError = ref('')

function edit(characterId: number) {
  void router.push({ query: { character: characterId } })
}

function openSaved(outfit: SavedOutfitEntry) {
  if (editingId.value === outfit.characterId) {
    edited = true
    void showOutfit(outfit.characterId, outfit)
  } else {
    openingSaved = outfit
    edit(outfit.characterId)
  }
}

watch([editingId, isLoading], ([id, loading]) => {
  if (id === null || loading) return
  void loadCostumes()
  window.scrollTo({ top: 0 })
  wearError.value = ''
  const worn = chosen.value.get(id)
  edited = openingSaved !== null
  void showOutfit(id, openingSaved ?? (worn && isPublic(worn) ? worn : null))
  openingSaved = null
})

const choice = computed<OutfitChoice | null>(() => {
  const role = previewRole.value
  const [body, head, hair] = [selectedBody.value, selectedHead.value, selectedHair.value].map(item => item?.variant.costume3dId)
  if (!role || !body || !head || !hair) return null
  const bodyFrom = role.bodyRole && role.bodyRole.characterId !== role.characterId ? { bodyFrom: role.bodyRole } : {}
  return { characterId: role.characterId, unit: role.unit, body, head, hair, ...bodyFrom }
})
const isDefault = computed(() => choice.value !== null && sameChoice(choice.value, defaultOutfitOf(choice.value.characterId)))
let wearGeneration = 0
watch(choice, async (value) => {
  const generation = ++wearGeneration
  if (!edited || !value || value.characterId !== editingId.value) return
  wearError.value = ''
  try {
    const outfit = isDefault.value ? null : await completeOutfit(value)
    if (generation !== wearGeneration) return
    if (!outfit) wearDefault(value.characterId)
    else if (!wear(outfit)) wearError.value = '浏览器不允许保存数据，关闭页面后这套搭配会丢失'
  } catch (error) {
    if (generation === wearGeneration) wearError.value = error instanceof Error ? error.message : '没能保存这套搭配，请重试'
  }
})

function restoreDefault() {
  if (editingId.value === null) return
  edited = false
  wearDefault(editingId.value)
  void showOutfit(editingId.value, null)
}

function chooseUnit(unit: string) {
  edited = true
  selectedUnit.value = unit
}

function chooseBodyUnit(unit: string) {
  edited = true
  bodyUnit.value = unit
}

function toggleCrossBody() {
  edited = true
  const willEnable = !crossBodyEnabled.value
  void beginRoleTransition(willEnable ? '正在开启跨角色身体…' : '正在恢复角色身体…', () => {
    crossBodyEnabled.value = willEnable
    bodyCharacterId.value = selectedCharacterId.value
    bodyUnit.value = selectedUnit.value
  })
}

function chooseBodyCharacter(characterId: number) {
  if (bodyCharacterId.value === characterId) return
  edited = true
  const character = characters.value.find(entry => entry.id === characterId)
  void beginRoleTransition(`正在加载 ${characterName(character)} 的身体…`, () => {
    bodyCharacterId.value = characterId
    bodyUnit.value = defaultBodyUnit(characterId)
  })
}

const previewSelection = computed(() => ({
  body: selectedBody.value?.variant ?? null,
  head: selectedHead.value?.variant ?? null,
  hair: selectedHair.value?.variant ?? null,
}))

// 展示动作：默认用当前角色自己的，也可以借别的角色的
const motionCharacterId = ref<number | null>(null)
const previewMotionRole = computed(() => {
  const characterId = motionCharacterId.value
  if (characterId === null || characterId === selectedCharacterId.value) return null
  const unit = unitsFor(characterId)[0]
  return unit ? { characterId, unit } : null
})
const motionCharacter = computed(() => previewMotionRole.value
  ? characters.value.find(entry => entry.id === previewMotionRole.value?.characterId)
  : undefined)

watch([selectedCharacterId, selectedUnit], ([characterId]) => {
  if (characterId === null || !selectedUnit.value) return
  if (!crossBodyEnabled.value) bodyCharacterId.value = characterId
  bodyUnit.value = bodyCharacterId.value === characterId
    ? selectedUnit.value
    : bodyUnit.value || defaultBodyUnit(bodyCharacterId.value)
  void loadRoleData(true)
})

watch([crossBodyEnabled, bodyCharacterId, bodyUnit], ([enabled], previous) => {
  if (selectedCharacterId.value === null || !bodyUnit.value) return
  if (!enabled && previous?.[0] === false) return
  void loadRoleData(false)
})

watch(searches, () => {
  displayLimits.value = { body: 90, head: 90, hair: 90 }
}, { deep: true })

async function loadData() {
  try {
    const [characterData, unitData] = await Promise.all([
      masterStore.getMaster<Character>('gameCharacters'),
      masterStore.getMaster<Character3dRole>('character3ds'),
    ])
    characters.value = characterData.filter(character => character.id <= 26).sort((a, b) => a.id - b.id)
    characterRoles.value = unitData
    isLoading.value = false
  } catch (error) {
    console.error('加载角色数据失败:', error)
    loadError.value = '游戏资料加载失败，请稍后重试'
  }
}

/** 衣装表很大，进了编辑页才载入 */
let costumesRequest: Promise<void> | null = null
function loadCostumes(): Promise<void> {
  return costumesRequest ??= (async () => {
    try {
      const [costumes, links] = await Promise.all([
        masterStore.getMaster<Costume3d>('costume3ds'),
        masterStore.getMaster<CardCostume3d>('cardCostume3ds'),
      ])
      groups.value = buildCostumeGroups(costumes, links)
    } catch (error) {
      console.error('加载衣装数据失败:', error)
      costumesRequest = null
      loadError.value = '衣装资料加载失败，请稍后重试'
    }
  })()
}

onMounted(loadData)
onBeforeUnmount(() => {
  roleTransitionGeneration += 1
  clearRoleLoaderShowTimer()
})
</script>

<template>
  <div class="space-y-6 pb-12">
    <div>
      <button v-if="editingId !== null" type="button" class="back-link mb-2" @click="closeEditor">
        <ArrowLeft class="w-4 h-4" /> 返回全部角色
      </button>
      <RouterLink v-else to="/costumes" class="back-link mb-2">
        <ArrowLeft class="w-4 h-4" /> 返回衣装列表
      </RouterLink>
      <PageHeader
        title="衣装自由搭配"
        :description="editingId === null ? '每个角色现在穿的衣装都在这里，点进去更换服装、头饰和发型。' : '选好就会自动保存；选中一个部件后，同套部件会排到其他栏最前。'"
      >
        <template #icon><Dices /></template>
      </PageHeader>
    </div>

    <div v-if="loadError" class="alert alert-error text-sm" role="alert">{{ loadError }}</div>
    <div v-else-if="isLoading" class="flex justify-center py-24">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <template v-else-if="editingId === null">
      <CharacterOutfits :characters="characters" @open="edit" />
      <SavedOutfits @open="openSaved" />
    </template>

    <template v-else>
      <section class="card bg-base-100">
        <div class="card-body gap-4 p-4">
          <div class="flex flex-wrap items-center gap-3">
            <img :src="characterIconUrl(editingId)" alt="" class="h-11 w-11 shrink-0 rounded-full" />
            <div class="min-w-0 flex-1 basis-32">
              <h2 class="truncate font-bold">{{ characterName(selectedCharacter) }}</h2>
              <p class="text-xs" :class="wearError ? 'text-error' : 'text-base-content/55'" role="status">
                {{ wearError || (!choice ? '正在载入…' : isDefault ? '现在穿的是默认衣装' : '已换上，会自动保存') }}
              </p>
            </div>
            <select
              v-if="mainUnitOptions.length > 1"
              :value="selectedUnit"
              class="select select-bordered select-sm w-auto max-w-full"
              aria-label="哪个组合的造型"
              @change="chooseUnit(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="unit in mainUnitOptions" :key="unit" :value="unit">{{ getUnit(unit)?.label ?? unit }}</option>
            </select>
            <button type="button" class="btn btn-sm btn-ghost gap-1" :disabled="!choice || isDefault" @click="restoreDefault">
              <RotateCcw class="h-3.5 w-3.5" /> 恢复默认
            </button>
          </div>

          <div role="tablist" aria-label="要更换的部位" class="grid max-w-md grid-cols-3 gap-2">
            <button
              v-for="partType in pickerParts"
              :key="partType"
              type="button"
              role="tab"
              :aria-selected="activePart === partType"
              class="min-w-0 cursor-pointer rounded-xl border p-1.5 text-left transition-colors hover:border-primary"
              :class="activePart === partType ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'border-base-300'"
              @click="activePart = partType"
            >
              <CostumeThumb :assetbundle-name="currentSelection(partType)?.variant.assetbundleName ?? ''" class="aspect-square w-full rounded-lg bg-base-200 p-1" />
              <span class="mt-1.5 flex items-center gap-1 text-xs font-semibold"><component :is="pickerIcon(partType)" class="h-3.5 w-3.5 shrink-0" /> {{ COSTUME_PART_LABELS[partType] }}</span>
              <span class="block truncate text-[10px] text-base-content/50 sm:text-xs">
                <ZhText v-if="currentSelection(partType)" :text="currentSelection(partType)!.name" table="costume3ds" path="name" layout="inline" />
                <template v-else>…</template>
              </span>
            </button>
          </div>
          <p v-if="outfitNotice" class="text-sm text-warning" role="status">{{ outfitNotice }}</p>
        </div>
      </section>

      <div v-if="runtimeError" class="alert alert-error text-sm">{{ runtimeError }}</div>
      <div v-else-if="!previewRole" class="flex justify-center py-16">
        <span class="loading loading-spinner loading-lg text-primary"></span>
      </div>

      <template v-else>
        <div class="relative min-h-72 rounded-xl">
          <div
            class="space-y-6 transition-opacity duration-200"
            :class="{ 'pointer-events-none select-none opacity-45': roleTransitionVisible }"
            :aria-busy="roleTransitionActive || runtimeLoading"
          >
            <section class="card bg-base-100 border border-base-300 overflow-hidden">
              <div class="card-body p-0 gap-0">
                <div class="p-3 sm:p-4 border-b border-base-200">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="font-bold flex items-center gap-2">
                      <component :is="pickerIcon(activePart)" class="w-5 h-5 text-primary" />
                      选择{{ COSTUME_PART_LABELS[activePart] }}
                      <span class="badge badge-ghost badge-sm">{{ baseItems[activePart].length }} 套</span>
                    </h2>
                    <p v-if="activePart === 'body' && crossBodyEnabled" class="text-xs text-secondary">
                      身体来源：{{ characterName(selectedBodyCharacter) }}
                    </p>
                  </div>
                  <label class="input input-bordered input-sm flex items-center gap-2 mt-3">
                    <input
                      v-model="searches[activePart]"
                      class="grow"
                      :placeholder="`搜索${COSTUME_PART_LABELS[activePart]}名称 / ID`"
                    />
                  </label>
                </div>

                <div class="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-1.5 sm:gap-2 p-2 sm:p-3 max-h-[34rem] overflow-y-auto">
                  <button
                    v-for="(item, index) in visibleItems(activePart)"
                    :key="item.key"
                    class="relative min-w-0 rounded-lg border p-1 sm:p-1.5 text-left transition-all hover:border-primary hover:bg-primary/5"
                    :class="currentSelection(activePart)?.key === item.key
                      ? 'border-primary bg-primary/10 ring-1 ring-primary'
                      : 'border-base-300 bg-base-100'"
                    @click="selectItem(item)"
                  >
                    <span
                      v-if="index === 0 && isRecommended(item, activePart)"
                      class="badge badge-accent badge-xs absolute top-0.5 left-0.5 z-10 max-w-[calc(100%-0.25rem)] truncate"
                    >
                      同套
                    </span>
                    <span
                      v-if="currentSelection(activePart)?.key === item.key"
                      class="absolute top-0.5 right-0.5 z-10 rounded-full bg-primary text-primary-content p-0.5"
                    >
                      <Check class="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                    </span>
                    <CostumeThumb
                      :assetbundle-name="item.variant.assetbundleName"
                      :alt="item.name"
                      class="w-full aspect-square bg-base-200 rounded-md p-0.5"
                    />
                    <p class="text-[10px] sm:text-xs font-medium truncate mt-1" :title="zhCostumes.inline('name', item.name)">
                      <ZhText :text="item.name" table="costume3ds" path="name" sub-class="font-normal" />
                    </p>
                    <p class="text-[9px] sm:text-[10px] text-base-content/45 truncate">
                      {{ item.part.variants.length }} 色
                    </p>
                  </button>
                  <p
                    v-if="visibleItems(activePart).length === 0"
                    class="col-span-full text-center text-sm text-base-content/45 py-12"
                  >
                    没有可加载的部件
                  </p>
                </div>

                <button
                  v-if="orderedItems(activePart).length > displayLimits[activePart]"
                  class="btn btn-ghost btn-sm rounded-none border-t border-base-200"
                  @click="showMore(activePart)"
                >
                  加载更多（剩余 {{ orderedItems(activePart).length - displayLimits[activePart] }} 套）
                </button>

                <div
                  v-if="activeColorSelection && activeColorSelection.part.variants.length > 1"
                  class="border-t border-base-300 bg-base-200/60 p-3 sm:p-4"
                >
                  <div class="flex items-center justify-between gap-2 mb-2">
                    <div class="min-w-0">
                      <p class="text-sm font-semibold truncate" :title="zhCostumes.inline('name', activeColorSelection.name)"><ZhText :text="activeColorSelection.name" table="costume3ds" path="name" sub-class="font-normal text-xs" /></p>
                      <p class="text-[10px] text-base-content/50">选择配色</p>
                    </div>
                    <span class="badge badge-primary badge-sm">{{ activeColorSelection.part.variants.length }} 色</span>
                  </div>
                  <div class="flex gap-2 overflow-x-auto pb-1">
                    <button
                      v-for="variant in activeColorSelection.part.variants"
                      :key="variant.costume3dId"
                      class="w-16 sm:w-20 shrink-0 rounded-lg border p-1 transition-all"
                      :class="activeColorSelection.variant.costume3dId === variant.costume3dId
                        ? 'border-primary bg-primary/10 ring-1 ring-primary'
                        : 'border-base-300 bg-base-100'"
                      @click="selectColor(activeColorSelection, variant)"
                    >
                      <CostumeThumb
                        :assetbundle-name="variant.assetbundleName"
                        :alt="`${activeColorSelection.name} ${variant.colorName}`"
                        class="w-full aspect-square rounded-md bg-base-200 p-0.5"
                      />
                      <p class="text-[9px] sm:text-[10px] truncate mt-1"><ZhText :text="variant.colorName" table="costume3ds" path="colorName" /></p>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <Transition name="selector-loading">
            <div
              v-if="roleTransitionVisible"
              class="absolute inset-0 z-20 grid place-items-center rounded-xl bg-base-100/75 px-4 backdrop-blur-[2px]"
              role="status"
              aria-live="polite"
            >
              <div class="flex items-center gap-3 rounded-2xl border border-primary/20 bg-base-100 px-4 py-3 shadow-lg">
                <span class="loading loading-spinner loading-md shrink-0 text-primary"></span>
                <div>
                  <p class="text-sm font-semibold text-base-content">{{ roleTransitionLabel }}</p>
                  <p class="mt-0.5 text-[11px] text-base-content/50">正在更新可用衣装</p>
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <section class="card border border-secondary/30 bg-secondary/5">
          <div class="card-body p-4 gap-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-bold flex items-center gap-2">
                  <UserRoundCog class="w-5 h-5 text-secondary" /> 娱乐：跨角色身体
                  <span class="badge badge-secondary badge-sm">实验</span>
                </h2>
                <p class="text-xs text-base-content/55 mt-1">
                  保留 {{ characterName(selectedCharacter) }} 的头部与发型，加载目标角色的身体；目标不限性别。
                </p>
              </div>
              <button
                class="btn btn-sm"
                :class="crossBodyEnabled ? 'btn-secondary' : 'btn-outline'"
                @click="toggleCrossBody"
              >
                {{ crossBodyEnabled ? '已开启' : '开启' }}
              </button>
            </div>

            <template v-if="crossBodyEnabled">
              <div class="pt-3 border-t border-secondary/20">
                <CharacterPicker
                  :model-value="effectiveBodyCharacterId"
                  @update:model-value="value => { if (typeof value === 'number') chooseBodyCharacter(value) }"
                >
                  <template #label>身体来自</template>
                </CharacterPicker>
              </div>
              <select
                v-if="bodyUnitOptions.length > 1"
                :value="bodyUnit"
                class="select select-bordered select-sm w-full max-w-xs"
                aria-label="身体用哪个组合的造型"
                @change="chooseBodyUnit(($event.target as HTMLSelectElement).value)"
              >
                <option v-for="unit in bodyUnitOptions" :key="unit" :value="unit">{{ getUnit(unit)?.label ?? unit }}</option>
              </select>
            </template>
          </div>
        </section>

        <section class="card bg-base-100">
          <div class="card-body p-4 sm:p-6">
            <h2 class="font-bold mb-1">预览</h2>
            <p class="text-xs text-base-content/50 mb-3">
              不可用或源文件缺失的已选部件会显示“暂无”，不会替换为默认部件。
            </p>
            <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span class="filter-label">展示动作</span>
              <CharacterPicker
                dropdown
                clearable
                all-label="当前角色"
                :model-value="previewMotionRole?.characterId ?? null"
                @update:model-value="value => motionCharacterId = typeof value === 'number' ? value : null"
              />
              <span class="text-xs text-base-content/50">
                {{ motionCharacter
                  ? `正在用 ${characterName(motionCharacter)} 的动作和表情`
                  : '可以换成其他角色的动作和表情' }}
              </span>
            </div>
            <Costume3DPreview
              v-if="previewRole"
              :character-id="previewRole.characterId"
              :unit="previewRole.unit"
              :selection="previewSelection"
              :body-role="previewRole.bodyRole"
              :motion-role="previewMotionRole"
            />
          </div>
        </section>

        <SavedOutfits :character-id="editingId" @open="openSaved" />
      </template>
    </template>
  </div>
</template>

<style scoped>
.selector-loading-enter-active,
.selector-loading-leave-active {
  transition: opacity 160ms ease;
}

.selector-loading-enter-from,
.selector-loading-leave-to {
  opacity: 0;
}
</style>
