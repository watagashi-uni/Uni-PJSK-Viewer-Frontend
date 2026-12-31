<script lang="ts">
// RouterView 以 fullPath 为 key，query 变化（翻页/筛选重置页码）会重建整个视图，
// <script setup> 内的 ref 会全部重置。筛选/排序/视图状态保存到 sessionStorage：
// 重建、进出详情页、刷新后均恢复，只有用户主动修改时才会变化；
// 关闭标签页/窗口或重启浏览器后还原为默认值。
const MUSICS_VIEW_STATE_KEY = 'musicsView_state'

interface StoredMusicsViewState {
  searchText: string
  selectedArtist: string
  sortKey: 'publishedAt' | 'id' | 'level'
  sortOrder: 'asc' | 'desc'
  selectedDiffType: string
  isFilterPanelOpen: boolean
  selectedMusicTags: string[]
  selectedCollaborationIds: number[]
  selectedMvTypes: string[]
  selectedVocalCharacters: string[]
  selectedReleaseConditionIds: number[]
  viewMode: 'grid' | 'list' | 'b30' | 'level'
  showUserResults: boolean
  resultFilter: 'all' | 'no_fc' | 'no_ap'
  collectionFilter: 'all' | 'owned' | 'locked' | 'achievement_incomplete'
  filterDifficulty: string
}

// 读取并逐字段校验存储的状态，异常数据回落到默认值
function loadStoredMusicsViewState(): StoredMusicsViewState | null {
  try {
    // 清理旧版本持久化到 localStorage 的状态
    localStorage.removeItem(MUSICS_VIEW_STATE_KEY)
  } catch {
    // 存储不可用时忽略
  }
  try {
    const raw = sessionStorage.getItem(MUSICS_VIEW_STATE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return {
      searchText: typeof parsed.searchText === 'string' ? parsed.searchText : '',
      selectedArtist: typeof parsed.selectedArtist === 'string' ? parsed.selectedArtist : '',
      sortKey: ['publishedAt', 'id', 'level'].includes(parsed.sortKey) ? parsed.sortKey : 'publishedAt',
      sortOrder: parsed.sortOrder === 'asc' ? 'asc' : 'desc',
      selectedDiffType: typeof parsed.selectedDiffType === 'string' ? parsed.selectedDiffType : 'master',
      isFilterPanelOpen: parsed.isFilterPanelOpen === true,
      selectedMusicTags: Array.isArray(parsed.selectedMusicTags) ? parsed.selectedMusicTags : [],
      selectedCollaborationIds: Array.isArray(parsed.selectedCollaborationIds) ? parsed.selectedCollaborationIds : [],
      selectedMvTypes: Array.isArray(parsed.selectedMvTypes) ? parsed.selectedMvTypes : [],
      selectedVocalCharacters: Array.isArray(parsed.selectedVocalCharacters) ? parsed.selectedVocalCharacters : [],
      selectedReleaseConditionIds: Array.isArray(parsed.selectedReleaseConditionIds) ? parsed.selectedReleaseConditionIds : [],
      viewMode: ['grid', 'list', 'b30', 'level'].includes(parsed.viewMode) ? parsed.viewMode : 'grid',
      showUserResults: parsed.showUserResults === true,
      resultFilter: ['all', 'no_fc', 'no_ap'].includes(parsed.resultFilter) ? parsed.resultFilter : 'all',
      collectionFilter: ['all', 'owned', 'locked', 'achievement_incomplete'].includes(parsed.collectionFilter) ? parsed.collectionFilter : 'all',
      filterDifficulty: typeof parsed.filterDifficulty === 'string' ? parsed.filterDifficulty : 'master',
    }
  } catch {
    return null
  }
}
</script>

<script setup lang="ts">
import { displayImageUrl } from '@/utils/derivedAssets'
import { ref, shallowRef, computed, onMounted, watch, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { musicTrailKey, musicTrail, saveMusicTrail } from '@/utils/musicTrail'
import { useMasterStore } from '@/stores/master'
import { useSettingsStore } from '@/stores/settings'
import { useAccountStore } from '@/stores/account'
import { useNotificationStore } from '@/stores/notification'
import { useTranslationStore } from '@/stores/translations'
import { useZh } from '@/composables/useZh'
import PageHeader from '@/components/PageHeader.vue'
import { Music as MusicIcon, Search, ArrowUpDown, Languages, Trophy, List, LayoutGrid, RefreshCw, Layers, Camera, Loader2, Bell, BellRing, FilterX, SlidersHorizontal, ChevronDown, ListFilter, ListMusic, Play, Shuffle } from 'lucide-vue-next'
import { toPng } from 'html-to-image'
import MusicCard from '@/components/MusicCard.vue'
import PlayLevel from '@/components/PlayLevel.vue'
import Pagination from '@/components/Pagination.vue'
import AssetImage from '@/components/AssetImage.vue'
import { toRomaji } from '@/utils/kanaToRomaji'
import { matchAlias, normalizeSearchText, type AliasMatch } from '@/utils/globalSearch'
import { useMusicAliases } from '@/composables/useMusicAliases'
import { useB30Constant, useChartRatings } from '@/composables/useChartRatings'
import B30ConstantToggle from '@/components/rating/B30ConstantToggle.vue'
import { chartKey, RATING_REPOSITORY } from '@/utils/chartRating'
import { bestThirty, bestThirtyRating, parseMusicResults, type BestEntry, type MusicResults } from '@/utils/musicResults'
import AccountSelector from '@/components/AccountSelector.vue'
import { APPEND_GRADIENT, DIFFICULTY_COLORS, difficultyBackground } from '@/utils/difficulty'
import { playLevelSortKey } from '@/utils/playLevel'
import { useCharacterName } from '@/composables/useCharacterName'
import ZhText from '@/components/ZhText.vue'
import MusicPlayButton from '@/components/player/MusicPlayButton.vue'
import MusicQueueButton from '@/components/player/MusicQueueButton.vue'
import { usePlayerStore } from '@/stores/player'
import { usePlaylistDialog } from '@/composables/usePlaylists'

interface Music {
  id: number
  title: string
  publishedAt: number
  assetbundleName: string
  composer: string
  pronunciation: string
  categories: string[]
  releaseConditionId: number
  musicCollaborationId?: number
}

type MusicMaster = Omit<Music, 'categories'> & { categories?: string[] }

interface MusicCategory {
  musicId: number
  musicCategoryName: string
}

interface MusicDifficulty {
  id: number
  musicId: number
  musicDifficulty: string
  playLevel: number
  isPlus?: boolean
  totalNoteCount: number
}

interface LimitedTimeMusic {
  id: number
  musicId: number
  startAt: number
  endAt: number
}

interface MusicTag {
  id: number
  musicId: number
  musicTag: string
  seq: number
}

interface MusicCollaboration {
  id: number
  label: string
}

interface MusicVocal {
  id: number
  musicId: number
  characters: { characterType: string; characterId: number }[]
}

interface Character {
  id: number
  firstName?: string | null
  givenName: string
}

interface GameCharacterUnit {
  id: number
  gameCharacterId: number
}

interface OutsideCharacter {
  id: number
  name: string
}

interface ReleaseCondition {
  id: number
  sentence: string
  releaseConditionType: string
}

interface MusicAchievement {
  id: number
  musicDifficultyType?: string
}

const { characterName } = useCharacterName()
const route = useRoute()
const router = useRouter()
const masterStore = useMasterStore()
const settingsStore = useSettingsStore()
const accountStore = useAccountStore()
const notificationStore = useNotificationStore()

const isMusicSubscribed = computed(() => notificationStore.hasSubscription('music'))
async function toggleMusicSub() {
  if (!notificationStore.isSupported) {
    alert('iOS Safari 浏览器不支持直接推送。\n请点击底部“共享”按钮 -> “添加到主屏幕”，然后从桌面打开本网站即可开启推送通知。')
    return
  }
  if (notificationStore.isAndroid && !isMusicSubscribed.value) {
    const ok = confirm('注意：安卓设备依赖谷歌 FCM 推送服务，国内网络可能无法连接，导致无法开启或收到推送。\n\n建议开启代理后再试，或使用 iOS/桌面端接收推送。\n\n是否继续尝试？')
    if (!ok) return
  }
  try {
    await notificationStore.toggleSubscription('music')
  } catch (e: any) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.toLowerCase().includes('registration failed') || msg.toLowerCase().includes('push service') || msg.includes('订阅失败')) {
      alert('订阅失败：无法连接推送服务。\n\n安卓设备依赖谷歌 FCM 服务，国内网络通常无法连接。\n建议开启代理后重试，或使用 iOS / 桌面端设备接收推送。')
    } else {
      alert('订阅切换失败: ' + msg)
    }
  }
}

const musics = ref<Music[]>([])
const musicDifficulties = ref<MusicDifficulty[]>([])
const limitedMusics = ref<LimitedTimeMusic[]>([])
const musicTags = ref<MusicTag[]>([])
const musicCollaborations = ref<MusicCollaboration[]>([])
const musicVocals = ref<MusicVocal[]>([])
const characters = ref<Character[]>([])
const gameCharacterUnits = ref<GameCharacterUnit[]>([])
const outsideCharacters = ref<OutsideCharacter[]>([])
const releaseConditions = ref<ReleaseCondition[]>([])
const musicAchievements = ref<MusicAchievement[]>([])
const zhMusics = useZh('musics')
const zhCollaborations = useZh('musicCollaborations')
const translationStore = useTranslationStore()
// 搜索不受显示设置影响：表已加载就同时匹配中文名
const musicZhTitle = (music: Music) => translationStore.lookup('musics', 'title', music.title)?.text
const isLoading = ref(true)

const assetsHost = computed(() => settingsStore.assetsHost)

// 稳定的空引用，避免在模版中使用 || {} / || [] 每次渲染都创建新对象导致子组件重渲染
const EMPTY_OBJ: Record<string, any> = Object.freeze({})
const EMPTY_ARR: string[] = Object.freeze([]) as unknown as string[]

// 状态（从 sessionStorage 恢复，见文件顶部说明）
const restored: StoredMusicsViewState | null = loadStoredMusicsViewState()
const searchText = ref(restored?.searchText ?? '')
const selectedArtist = ref(restored?.selectedArtist ?? '')
const sortKey = ref<'publishedAt' | 'id' | 'level'>(restored?.sortKey ?? 'publishedAt')
const sortOrder = ref<'asc' | 'desc'>(restored?.sortOrder ?? 'desc')
const selectedDiffType = ref<string>(restored?.selectedDiffType ?? 'master')
const isFilterPanelOpen = ref(restored?.isFilterPanelOpen ?? false)
const selectedMusicTags = ref<Set<string>>(new Set(restored?.selectedMusicTags ?? []))
const selectedCollaborationIds = ref<Set<number>>(new Set(restored?.selectedCollaborationIds ?? []))
const selectedMvTypes = ref<Set<string>>(new Set(restored?.selectedMvTypes ?? []))
const selectedVocalCharacters = ref<Set<string>>(new Set(restored?.selectedVocalCharacters ?? []))
const selectedReleaseConditionIds = ref<Set<number>>(new Set(restored?.selectedReleaseConditionIds ?? []))

// 视图模式
const viewMode = ref<'grid' | 'list' | 'b30' | 'level'>(restored?.viewMode ?? 'grid')

// 成绩数据（从缓存加载，不自动刷新）
// Suite 成绩数据量很大，使用 shallowRef 避免深层响应式代理导致卡顿
const musicResultsMap = shallowRef<MusicResults>({})
const ownedMusicIds = shallowRef<Set<number>>(new Set())
const musicAchievementCountMap = shallowRef<Record<number, number>>({})
const hasOwnershipData = ref(false)
const hasAchievementData = ref(false)
const showUserResults = ref(restored?.showUserResults ?? false)
const isDataLoaded = ref(false)
const hasSuiteData = computed(() => showUserResults.value && isDataLoaded.value)

// 成绩筛选
const resultFilter = ref<'all' | 'no_fc' | 'no_ap'>(restored?.resultFilter ?? 'all')
const collectionFilter = ref<'all' | 'owned' | 'locked' | 'achievement_incomplete'>(restored?.collectionFilter ?? 'all')
const filterDifficulty = ref<string>(restored?.filterDifficulty ?? 'master')

// 定数表展开状态
const expandedLevels = ref<Set<number>>(new Set())
function toggleLevel(level: number) {
  const s = new Set(expandedLevels.value)
  if (s.has(level)) s.delete(level)
  else s.add(level)
  expandedLevels.value = s
}

// 错误信息
const refreshError = ref('')

// 截图功能
const isGeneratingImage = ref(false)
const b30CaptureRef = ref<HTMLElement | null>(null)

async function captureB30() {
  if (!b30CaptureRef.value || isGeneratingImage.value) return
  isGeneratingImage.value = true
  try {
    // 确保此时离屏元素已经完成渲染更新
    await nextTick()
    
    // 获取容器的真实解析后背景色（应对 oklch CSS 变量）
    let bgColor = window.getComputedStyle(b30CaptureRef.value).backgroundColor
    if (!bgColor || bgColor === 'rgba(0, 0, 0, 0)' || bgColor === 'transparent') {
      // 容器本身透明时用页面底色，四套主题都适用
      bgColor = window.getComputedStyle(document.body).backgroundColor || '#ffffff'
    }

    const dataUrl = await toPng(b30CaptureRef.value, {
      backgroundColor: bgColor,
      pixelRatio: 2, // 保证清晰度
      // 避免 Safari 中极个别图片因跨域/报错导致整个绘图抛错
      imagePlaceholder: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
    })
    
    // 生成带时间的文件名
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    let playerName = 'player'
    if (accountStore.currentUserId) {
      const acc = accountStore.accounts.find(a => a.userId === accountStore.currentUserId)
      if (acc && acc.name) playerName = acc.name
    }
    
    const link = document.createElement('a')
    link.download = `sekai_b30_${playerName}_${dateStr}.png`
    link.href = dataUrl
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } catch (err) {
    console.error('生成 B30 截图失败:', err)
    alert('截图生成失败，请稍后重试。')
  } finally {
    isGeneratingImage.value = false
  }
}

const siteUrl = computed(() => window.location.origin)

// 从缓存加载成绩（不调用 API）
function loadFromCache() {
  const uid = accountStore.currentUserId
  if (!uid) {
    musicResultsMap.value = {}
    ownedMusicIds.value = new Set()
    musicAchievementCountMap.value = {}
    hasOwnershipData.value = false
    hasAchievementData.value = false
    isDataLoaded.value = false
    return
  }
  const cached = accountStore.getSuiteCache(uid)
  if (cached) {
    parseSuiteData(cached)
    isDataLoaded.value = true
  } else {
    musicResultsMap.value = {}
    ownedMusicIds.value = new Set()
    musicAchievementCountMap.value = {}
    hasOwnershipData.value = false
    hasAchievementData.value = false
    isDataLoaded.value = false
  }
}

// 手动刷新 suite
async function handleSuiteRefresh() {
  const uid = accountStore.currentUserId
  if (!uid) return
  refreshError.value = ''
  try {
    const data = await accountStore.refreshSuite(uid)
    parseSuiteData(data)
    isDataLoaded.value = true
  } catch (e: any) {
    refreshError.value = e.message
  }
}

function parseSuiteData(data: any) {
  // 使用不可变替换触发更新，减少深层追踪成本
  musicResultsMap.value = parseMusicResults(data)

  const userMusics = data.userMusics ?? data.user_musics
  hasOwnershipData.value = Array.isArray(userMusics)
  ownedMusicIds.value = new Set((Array.isArray(userMusics) ? userMusics : [])
    .map((row: any) => Number(row?.musicId ?? row?.music_id))
    .filter((id: number) => Number.isFinite(id)))

  const userAchievements = data.userMusicAchievements ?? data.user_music_achievements
  hasAchievementData.value = Array.isArray(userAchievements)
  const achievementCounts: Record<number, number> = {}
  for (const row of Array.isArray(userAchievements) ? userAchievements : []) {
    const musicId = Number(row?.musicId ?? row?.music_id)
    if (!Number.isFinite(musicId)) continue
    achievementCounts[musicId] = (achievementCounts[musicId] || 0) + 1
  }
  musicAchievementCountMap.value = achievementCounts
  if ((collectionFilter.value === 'owned' || collectionFilter.value === 'locked') && !hasOwnershipData.value) {
    collectionFilter.value = 'all'
  }
  if (collectionFilter.value === 'achievement_incomplete' && !hasAchievementData.value) {
    collectionFilter.value = 'all'
  }
}

// B30 计算：官方等级（带 + 的按 .5 计，26+ → 26.5）或拟合定数
const b30Constant = useB30Constant()
const chartRatings = useChartRatings()
const isFittedB30 = computed(() => b30Constant.value === 'fitted')
watch([isFittedB30, viewMode], ([fitted, mode]) => { if (fitted && mode === 'b30') void chartRatings.ensure() }, { immediate: true })

const b30List = computed<BestEntry[]>(() => {
  if (!hasSuiteData.value) return []
  const fitted = isFittedB30.value ? chartRatings.ratings.value : null
  if (isFittedB30.value && !fitted) return []
  return bestThirty(musicResultsMap.value, (musicId, diff) => {
    if (isExpired(musicId)) return undefined
    return fitted ? fitted.byKey.get(chartKey(musicId, diff))?.estimate : officialConstant(musicId, diff)
  })
})

function officialConstant(musicId: number, diff: string): number | undefined {
  const level = musicDifficultiesMap.value[musicId]?.[diff]
  return level === undefined ? undefined : playLevelSortKey(level, isPlusLevel(musicId, diff))
}

const b30Rating = computed(() => bestThirtyRating(b30List.value))

// 定数表整体进度
const levelStats = computed(() => {
  if (!hasSuiteData.value) return null
  const diffMap = musicDifficultiesMap.value
  const diff = selectedDiffType.value
  const resultsMap = musicResultsMap.value
  let ap = 0, fc = 0, clear = 0, total = 0
  
  for (const music of filteredMusics.value) {
    if (music.publishedAt > now || isExpired(music.id)) continue
    if (diffMap[music.id]?.[diff] !== undefined) {
      total++
      const rank = resultsMap[music.id]?.[diff]
      if (rank === 'AP') { ap++; fc++; clear++ }
      else if (rank === 'FC') { fc++; clear++ }
      else if (rank === 'C') { clear++ }
    }
  }
  return { ap, fc, clear, total }
})

// 定数表分组数据
const levelGroupedMusics = computed(() => {
  const diffMap = musicDifficultiesMap.value
  const diff = selectedDiffType.value
  const resultsMap = musicResultsMap.value
  const groups: Record<number, { musics: typeof musics.value, stats: { ap: number, fc: number, clear: number, total: number } }> = {}
  
  for (const music of filteredMusics.value) {
    if (music.publishedAt > now || isExpired(music.id)) continue
    const intLevel = diffMap[music.id]?.[diff]
    if (intLevel === undefined) continue
    // 带 + 的单独成组：26 < 26+ < 27
    const level = playLevelSortKey(intLevel, isPlusLevel(music.id, diff))
    
    if (!groups[level]) {
      groups[level] = { musics: [], stats: { ap: 0, fc: 0, clear: 0, total: 0 } }
    }
    groups[level].musics.push(music)
    
    groups[level].stats.total++
    const rank = resultsMap[music.id]?.[diff]
    if (rank === 'AP') {
      groups[level].stats.ap++
      groups[level].stats.fc++
      groups[level].stats.clear++
    } else if (rank === 'FC') {
      groups[level].stats.fc++
      groups[level].stats.clear++
    } else if (rank === 'C') {
      groups[level].stats.clear++
    }
  }
  
  const sortedLevels = Object.keys(groups).map(Number).sort((a, b) => b - a)
  
  return sortedLevels.map(level => {
    return {
      level,
      musics: groups[level]?.musics,
      stats: groups[level]?.stats
    }
  })
})

// 分页 (Grid视图)
const pageSize = 30
const currentPage = computed(() => Number(route.query.page) || 1)

// 无限滚动 (List视图)
const songTrail = musicTrailKey()
const returnKey = history.state?.songListTrail
const trailContext = computed(() => ({
  revision: masterStore.cacheRevision, spoilers: settingsStore.showSpoilers, owner: accountStore.currentUserId,
}))
const returnOrigin = computed(() => musicTrail(returnKey, trailContext.value, route.fullPath)?.origin)
const displayedCount = ref(Math.max(30, returnOrigin.value?.count ?? 0))
if (returnOrigin.value && viewMode.value === 'level') expandedLevels.value = new Set(returnOrigin.value.levels)

function captureSong(event: MouseEvent) {
  if (event.button || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
  const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[data-song-id]')
  if (!link || link.target === '_blank') return
  const ordered = viewMode.value === 'level'
    ? levelGroupedMusics.value.filter(group => expandedLevels.value.has(group.level)).flatMap(group => group.musics ?? [])
    : filteredMusics.value
  if (saveMusicTrail(songTrail, ordered, trailContext.value, {
    levels: [...expandedLevels.value], id: Number(link.dataset.songId), count: displayedCount.value, top: link.getBoundingClientRect().top, path: route.fullPath,
  })) history.replaceState({ ...history.state, songListTrail: songTrail }, '')
}

function songTarget(id: number) {
  return { path:'/musics/'+id, state:{songTrail} }
}
const loadMoreTrigger = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null
const enableHeavyAnimation = computed(() => !hasSuiteData.value)

const displayedMusics = computed(() => {
  return filteredMusics.value.slice(0, displayedCount.value)
})

function setupObserver() {
  if (observer) observer.disconnect()
  observer = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && displayedCount.value < filteredMusics.value.length) {
      displayedCount.value += 30
    }
  }, { rootMargin: '200px' })
  
  if (loadMoreTrigger.value) {
    observer.observe(loadMoreTrigger.value)
  }
}

// 触发元素出现时建立 observer（覆盖重建后直接以列表模式挂载、以及数据加载完成后才渲染列表的情况）
watch(loadMoreTrigger, (el) => {
  if (el) setupObserver()
})

// 难度映射
const musicDifficultiesMap = computed(() => {
  const map: Record<number, Record<string, number>> = {}
  musicDifficulties.value.forEach(d => {
    if (!map[d.musicId]) map[d.musicId] = {}
    map[d.musicId]![d.musicDifficulty] = d.playLevel
  })
  return map
})

// 带 + 的难度（如 26+）：等级仍是整数，isPlus 单独标记；旧 master 没有这个字段
const musicDifficultyPlusMap = computed(() => {
  const map: Record<number, Record<string, boolean>> = {}
  musicDifficulties.value.forEach(d => {
    if (d.isPlus !== true) return
    if (!map[d.musicId]) map[d.musicId] = {}
    map[d.musicId]![d.musicDifficulty] = true
  })
  return map
})

function isPlusLevel(musicId: number, diff: string): boolean {
  return musicDifficultyPlusMap.value[musicId]?.[diff] === true
}

const musicAchievementTotalMap = computed(() => {
  const result: Record<number, number> = {}
  for (const music of musics.value) {
    const available = musicDifficultiesMap.value[music.id] || EMPTY_OBJ
    result[music.id] = musicAchievements.value.filter(achievement =>
      !achievement.musicDifficultyType || available[achievement.musicDifficultyType] !== undefined).length
  }
  return result
})

function getAchievementCount(musicId: number): number {
  return musicAchievementCountMap.value[musicId] || 0
}

function getAchievementTotal(musicId: number): number {
  return musicAchievementTotalMap.value[musicId] || 0
}

const musicTagMap = computed(() => {
  const map: Record<number, Set<string>> = {}
  for (const tag of musicTags.value) {
    if (!map[tag.musicId]) map[tag.musicId] = new Set()
    map[tag.musicId]!.add(tag.musicTag)
  }
  return map
})

const musicCollaborationMap = computed(() => new Map(
  // 合作标签直接显示原名与译名
  musicCollaborations.value.map(collaboration => [collaboration.id, zhCollaborations.inline('label', collaboration.label)]),
))

const musicVocalCharacterMap = computed(() => {
  const map: Record<number, Set<string>> = {}
  for (const vocal of musicVocals.value) {
    if (!map[vocal.musicId]) map[vocal.musicId] = new Set()
    for (const character of vocal.characters || []) {
      map[vocal.musicId]!.add(`${character.characterType}:${character.characterId}`)
    }
  }
  return map
})

const releaseConditionMap = computed(() => {
  return Object.fromEntries(releaseConditions.value.map(condition => [condition.id, condition]))
})

const musicShopReleaseConditionIds = computed(() => new Set(
  releaseConditions.value
    .filter(condition => condition.releaseConditionType === 'music_shop')
    .map(condition => condition.id),
))

const musicTagOptions = [
  { value: 'all', label: 'All', shortLabel: 'All' },
  { value: 'vocaloid', label: 'Vocaloid', shortLabel: 'Vocaloid' },
  { value: 'light_music_club', label: 'Leo/need', image: '/img/logo/logo_light_sound.png' },
  { value: 'idol', label: 'MORE MORE JUMP!', image: '/img/logo/logo_idol.png' },
  { value: 'street', label: 'Vivid BAD SQUAD', image: '/img/logo/logo_street.png' },
  { value: 'theme_park', label: 'Wonderlands x Showtime', image: '/img/logo/logo_theme_park.png' },
  { value: 'school_refusal', label: '25-ji, Nightcord de.', image: '/img/logo/logo_school_refusal.png' },
  { value: 'other', label: 'Other', shortLabel: 'Other' },
]

const mvTypeOptions = [
  { value: 'mv', label: '3DMV' },
  { value: 'mv_2d', label: '2DMV' },
  { value: 'original', label: '原曲MV' },
  { value: 'image', label: '静态背景' },
]

const visibleBaseMusics = computed(() => {
  const currentNow = Date.now()
  let result = [...musics.value]
  if (!settingsStore.showSpoilers) {
    result = result.filter(m => {
      if (m.publishedAt > currentNow) return false
      const limited = limitedMusics.value.find(l => l.musicId === m.id)
      if (limited && limited.startAt > currentNow) return false
      return !isExpired(m.id)
    })
  }
  return result
})

const visibleBaseMusicIds = computed(() => new Set(visibleBaseMusics.value.map(m => m.id)))

const visibleMusicTagOptions = computed(() => {
  const visibleIds = visibleBaseMusicIds.value
  const counts = new Map<string, number>()
  for (const tag of musicTags.value) {
    if (!visibleIds.has(tag.musicId)) continue
    counts.set(tag.musicTag, (counts.get(tag.musicTag) || 0) + 1)
  }
  return musicTagOptions
    .map(option => ({ ...option, count: counts.get(option.value) || 0 }))
    .filter(option => option.count > 0)
})

const visibleMvTypeOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const music of visibleBaseMusics.value) {
    for (const category of music.categories || []) {
      counts.set(category, (counts.get(category) || 0) + 1)
    }
  }
  return mvTypeOptions
    .map(option => ({ ...option, count: counts.get(option.value) || 0 }))
    .filter(option => option.count > 0)
})

const visibleCollaborationOptions = computed(() => {
  const counts = new Map<number, number>()
  for (const music of visibleBaseMusics.value) {
    const id = Number(music.musicCollaborationId)
    if (!Number.isFinite(id) || !musicCollaborationMap.value.has(id)) continue
    counts.set(id, (counts.get(id) || 0) + 1)
  }
  return musicCollaborations.value
    .map(collaboration => ({ ...collaboration, count: counts.get(collaboration.id) || 0 }))
    .filter(collaboration => collaboration.count > 0)
})

const gameCharacterOptions = computed(() => {
  const visibleIds = visibleBaseMusicIds.value
  const counts = new Map<string, number>()
  for (const vocal of musicVocals.value) {
    if (!visibleIds.has(vocal.musicId)) continue
    const seenInMusic = new Set<string>()
    for (const character of vocal.characters || []) {
      seenInMusic.add(`${character.characterType}:${character.characterId}`)
    }
    for (const key of seenInMusic) {
      counts.set(key, (counts.get(key) || 0) + 1)
    }
  }

  return [...characters.value]
    .sort((a, b) => a.id - b.id)
    .map(character => ({
      value: `game_character:${character.id}`,
      label: characterName(character) || `#${character.id}`,
      icon: getCharaIcon(character.id),
      count: counts.get(`game_character:${character.id}`) || 0,
    }))
    .filter(option => option.count > 0)
})

const outsideCharacterOptions = computed(() => {
  const visibleIds = visibleBaseMusicIds.value
  const counts = new Map<string, number>()
  for (const vocal of musicVocals.value) {
    if (!visibleIds.has(vocal.musicId)) continue
    const seenInMusic = new Set<string>()
    for (const character of vocal.characters || []) {
      seenInMusic.add(`${character.characterType}:${character.characterId}`)
    }
    for (const key of seenInMusic) {
      counts.set(key, (counts.get(key) || 0) + 1)
    }
  }

  return [...outsideCharacters.value]
    .sort((a, b) => a.id - b.id)
    .map(character => ({
      value: `outside_character:${character.id}`,
      label: character.name || `#${character.id}`,
      count: counts.get(`outside_character:${character.id}`) || 0,
    }))
    .filter(option => option.count > 0)
})

const releaseConditionOptions = computed(() => {
  const counts = new Map<number, number>()
  for (const music of visibleBaseMusics.value) {
    if (!Number.isFinite(music.releaseConditionId)) continue
    counts.set(music.releaseConditionId, (counts.get(music.releaseConditionId) || 0) + 1)
  }
  return [...counts.keys()]
    .sort((a, b) => a - b)
    .map(id => ({
      value: id,
      label: getReleaseConditionLabel(id),
      count: counts.get(id) || 0,
    }))
    .filter(option => option.count > 0)
})

const hasExtraFilters = computed(() => {
  return selectedMusicTags.value.size > 0
    || selectedCollaborationIds.value.size > 0
    || selectedMvTypes.value.size > 0
    || selectedVocalCharacters.value.size > 0
    || selectedReleaseConditionIds.value.size > 0
})

const activeExtraFilterCount = computed(() => {
  return selectedMusicTags.value.size
    + selectedCollaborationIds.value.size
    + selectedMvTypes.value.size
    + selectedVocalCharacters.value.size
    + selectedReleaseConditionIds.value.size
})

const extraFilterSignature = computed(() => [
  [...selectedMusicTags.value].sort().join(','),
  [...selectedCollaborationIds.value].sort((a, b) => a - b).join(','),
  [...selectedMvTypes.value].sort().join(','),
  [...selectedVocalCharacters.value].sort().join(','),
  [...selectedReleaseConditionIds.value].sort((a, b) => a - b).join(','),
].join('|'))

const now = Date.now()

const FUZZY_SEARCH_MIN_LENGTH = 3
const SEARCH_SEPARATOR_PATTERN = /[\s・･·._\-—–‐'’"“”「」『』【】（）()［\][\]{}!！?？:：,，.。/／\\]+/g

interface MusicSearchEntry {
  directFields: string[][]
  fuzzyFields: string[][]
  pronunciation: string
  romaji: string
}

function normalizeSearchValue(value?: string): string {
  return (value || '').normalize('NFKC').toLowerCase().trim()
}

function getSearchVariants(value?: string): string[] {
  const normalized = normalizeSearchValue(value)
  if (!normalized) return []
  const compact = normalized.replace(SEARCH_SEPARATOR_PATTERN, '')
  return compact && compact !== normalized ? [normalized, compact] : [normalized]
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0
  if (!a) return b.length
  if (!b) return a.length

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  const current = new Array<number>(b.length + 1)

  for (let i = 1; i <= a.length; i++) {
    current[0] = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(
        current[j - 1]! + 1,
        previous[j]! + 1,
        previous[j - 1]! + cost,
      )
    }
    previous.splice(0, previous.length, ...current)
  }

  return previous[b.length]!
}

function similarity(a: string, b: string): number {
  const maxLength = Math.max(a.length, b.length)
  if (maxLength === 0) return 1
  return 1 - (levenshteinDistance(a, b) / maxLength)
}

function fuzzyThreshold(query: string): number {
  if (query.length <= 4) return 0.72
  if (query.length <= 8) return 0.62
  return 0.56
}

function maxWindowSimilarity(value: string, query: string): number {
  if (!value || !query) return 0
  if (value.length <= query.length) return similarity(value, query)

  let best = similarity(value, query)
  for (const windowLength of new Set([query.length - 1, query.length, query.length + 1])) {
    if (windowLength <= 0 || windowLength > value.length) continue
    for (let start = 0; start <= value.length - windowLength; start++) {
      best = Math.max(best, similarity(value.slice(start, start + windowLength), query))
      if (best === 1) return best
    }
  }
  return best
}

function characterCoverageScore(value: string, query: string): number {
  if (!value || !query) return 0

  const valueChars = Array.from(value)
  const queryChars = Array.from(query)
  let matched = 0
  let inOrderMatched = 0
  let searchStart = 0

  for (const queryChar of queryChars) {
    const existsIndex = valueChars.indexOf(queryChar)
    if (existsIndex !== -1) matched++

    const orderedIndex = valueChars.indexOf(queryChar, searchStart)
    if (orderedIndex !== -1) {
      inOrderMatched++
      searchStart = orderedIndex + 1
    }
  }

  const coverage = matched / queryChars.length
  if (coverage < 1) return 0

  const orderBonus = inOrderMatched / queryChars.length
  const lengthPenalty = Math.min(queryChars.length / Math.max(valueChars.length, 1), 1)
  return 1 + (orderBonus * 0.18) + (lengthPenalty * 0.12)
}

function directMatchScore(value: string, query: string): number {
  const index = value.indexOf(query)
  if (index === -1) return 0
  const positionBonus = value.length > 0 ? (1 - (index / value.length)) * 0.2 : 0
  const lengthBonus = Math.min(query.length / Math.max(value.length, 1), 1) * 0.3
  return 2 + positionBonus + lengthBonus
}

const musicSearchIndex = computed(() => {
  const index = new Map<number, MusicSearchEntry>()
  for (const music of musics.value) {
    index.set(music.id, {
      directFields: [
        getSearchVariants(music.title),
        getSearchVariants(musicZhTitle(music)),
        getSearchVariants(music.composer),
      ],
      fuzzyFields: [
        getSearchVariants(music.title),
        getSearchVariants(musicZhTitle(music)),
      ],
      pronunciation: normalizeSearchValue(music.pronunciation),
      romaji: normalizeSearchValue(toRomaji(music.pronunciation)),
    })
  }
  return index
})

function getMusicSearchScore(music: Music, rawQuery: string, searchEntry?: MusicSearchEntry): number {
  const queryVariants = getSearchVariants(rawQuery)
  if (queryVariants.length === 0) return 0

  const entry = searchEntry || musicSearchIndex.value.get(music.id)
  if (!entry) return 0

  let bestScore = 0
  for (const fieldVariants of entry.directFields) {
    for (const fieldVariant of fieldVariants) {
      for (const query of queryVariants) {
        bestScore = Math.max(bestScore, directMatchScore(fieldVariant, query))
      }
    }
  }

  for (const query of queryVariants) {
    if (entry.pronunciation.includes(query)) bestScore = Math.max(bestScore, 2.1)
    if (entry.romaji.includes(query)) bestScore = Math.max(bestScore, 2.1)
  }

  if (bestScore > 0) return bestScore

  let bestFuzzyScore = 0
  for (const fieldVariants of entry.fuzzyFields) {
    for (const fieldVariant of fieldVariants) {
      for (const query of queryVariants) {
        if (query.length < FUZZY_SEARCH_MIN_LENGTH) continue
        bestFuzzyScore = Math.max(
          bestFuzzyScore,
          maxWindowSimilarity(fieldVariant, query),
          characterCoverageScore(fieldVariant, query),
        )
      }
    }
  }

  const threshold = Math.min(...queryVariants.map(query => fuzzyThreshold(query)))
  return bestFuzzyScore >= threshold ? bestFuzzyScore : 0
}

// 与 getMusicSearchScore 的分数对应：名称部分匹配为 2–2.5，读音 2.1，模糊匹配低于 2
const ALIAS_MATCH_SCORES: Record<AliasMatch['level'], number> = { exact: 2.4, prefix: 2.05, inside: 2 }
const musicAliases = useMusicAliases()
watch(searchText, (text) => { if (text.trim()) musicAliases.ensure() }, { immediate: true })

/** 没有输入关键词时为 null；alias 是匹配到的别名，靠名称、作曲等匹配到时为空 */
const searchMatches = computed(() => {
  const query = searchText.value.trim()
  if (!query) return null
  const index = musicSearchIndex.value
  const aliasLists = musicAliases.lists.value
  const aliasQuery = normalizeSearchText(query)
  const matches = new Map<number, { score: number; alias: string }>()
  for (const music of visibleBaseMusics.value) {
    const score = getMusicSearchScore(music, query, index.get(music.id))
    const aliasList = aliasLists?.get(music.id)
    const alias = aliasList ? matchAlias(aliasList, aliasQuery) : null
    const aliasScore = alias ? ALIAS_MATCH_SCORES[alias.level] : 0
    if (alias && aliasScore > score) matches.set(music.id, { score: aliasScore, alias: alias.name })
    else if (score > 0) matches.set(music.id, { score, alias: '' })
  }
  return matches
})

// 过滤和排序
const filteredMusics = computed(() => {
  let result = [...visibleBaseMusics.value]
  const resultsMap = musicResultsMap.value
  const matches = searchMatches.value
  if (matches) result = result.filter(m => matches.has(m.id))

  if (selectedArtist.value) {
    result = result.filter(m => m.composer === selectedArtist.value)
  }

  if (selectedMusicTags.value.size > 0) {
    const selected = selectedMusicTags.value
    result = result.filter(m => {
      const tags = musicTagMap.value[m.id]
      return tags ? [...selected].some(tag => tags.has(tag)) : false
    })
  }

  if (selectedCollaborationIds.value.size > 0) {
    const selected = selectedCollaborationIds.value
    result = result.filter(m => Number.isFinite(m.musicCollaborationId) && selected.has(Number(m.musicCollaborationId)))
  }

  if (selectedMvTypes.value.size > 0) {
    const selected = selectedMvTypes.value
    result = result.filter(m => (m.categories || []).some(category => selected.has(category)))
  }

  if (selectedVocalCharacters.value.size > 0) {
    const selected = selectedVocalCharacters.value
    result = result.filter(m => {
      const vocalCharacters = musicVocalCharacterMap.value[m.id]
      return vocalCharacters ? [...selected].some(character => vocalCharacters.has(character)) : false
    })
  }

  if (selectedReleaseConditionIds.value.size > 0) {
    const selected = selectedReleaseConditionIds.value
    result = result.filter(m => selected.has(m.releaseConditionId))
  }

  if (hasSuiteData.value && resultFilter.value !== 'all') {
    const diff = filterDifficulty.value
    result = result.filter(m => {
      const rank = resultsMap[m.id]?.[diff] || ''
      if (resultFilter.value === 'no_fc') return rank !== 'AP' && rank !== 'FC'
      if (resultFilter.value === 'no_ap') return rank !== 'AP'
      return true
    })
  }

  if (hasSuiteData.value && collectionFilter.value !== 'all') {
    if (collectionFilter.value === 'owned' && hasOwnershipData.value) {
      result = result.filter(music => ownedMusicIds.value.has(music.id))
    } else if (collectionFilter.value === 'locked' && hasOwnershipData.value) {
      result = result.filter(music => !ownedMusicIds.value.has(music.id))
    } else if (collectionFilter.value === 'achievement_incomplete' && hasAchievementData.value) {
      result = result.filter(music => getAchievementCount(music.id) < getAchievementTotal(music.id))
    }
  }

  result.sort((a, b) => {
    if (matches) {
      const searchCmp = (matches.get(b.id)?.score || 0) - (matches.get(a.id)?.score || 0)
      if (searchCmp !== 0) return searchCmp
    }

    let cmp = 0
    if (sortKey.value === 'publishedAt') {
      cmp = a.publishedAt - b.publishedAt
      if (cmp === 0) cmp = a.id - b.id
    } else if (sortKey.value === 'id') {
      cmp = a.id - b.id
    } else if (sortKey.value === 'level') {
      const diff = selectedDiffType.value
      const levelA = playLevelSortKey(musicDifficultiesMap.value[a.id]?.[diff] || 0, isPlusLevel(a.id, diff))
      const levelB = playLevelSortKey(musicDifficultiesMap.value[b.id]?.[diff] || 0, isPlusLevel(b.id, diff))
      cmp = levelA - levelB
      if (cmp === 0) cmp = a.publishedAt - b.publishedAt
    }
    return sortOrder.value === 'asc' ? cmp : -cmp
  })

  return result
})

// 播放全部 / 随机播放：把筛选结果（不止当前页）放进全站播放器
const player = usePlayerStore()
const playlistDialog = usePlaylistDialog()
const isQueueingAll = ref(false)
async function playFiltered(shuffle: boolean) {
  if (isQueueingAll.value) return
  isQueueingAll.value = true
  try {
    const ids = filteredMusics.value.map(music => music.id)
    if (shuffle) {
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const swap = ids[i]!
        ids[i] = ids[j]!
        ids[j] = swap
      }
    }
    player.playTracks(await player.tracksOf(ids))
  } catch (error) {
    console.error('无法播放筛选结果:', error)
  } finally {
    isQueueingAll.value = false
  }
}

const totalPages = computed(() => Math.ceil(filteredMusics.value.length / pageSize))

const paginatedMusics = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredMusics.value.slice(start, start + pageSize)
})

async function loadData() {
  isLoading.value = true
  try {
    const [
      musicData,
      musicCategoryData,
      diffData,
      limitedData,
      musicTagData,
      musicCollaborationData,
      vocalData,
      characterData,
      gameCharacterUnitData,
      outsideCharacterData,
      releaseConditionData,
      achievementData,
    ] = await Promise.all([
      masterStore.getMaster<MusicMaster>('musics'),
      masterStore.getMaster<MusicCategory>('musicCategories'),
      masterStore.getMaster<MusicDifficulty>('musicDifficulties'),
      masterStore.getMaster<LimitedTimeMusic>('limitedTimeMusics'),
      masterStore.getMaster<MusicTag>('musicTags'),
      masterStore.getMaster<MusicCollaboration>('musicCollaborations'),
      masterStore.getMaster<MusicVocal>('musicVocals'),
      masterStore.getMaster<Character>('gameCharacters'),
      masterStore.getMaster<GameCharacterUnit>('gameCharacterUnits'),
      masterStore.getMaster<OutsideCharacter>('outsideCharacters'),
      masterStore.getMaster<ReleaseCondition>('releaseConditions'),
      masterStore.getMaster<MusicAchievement>('musicAchievements'),
    ])
    const categoryMap = new Map<number, string[]>()
    for (const category of musicCategoryData) {
      const categories = categoryMap.get(category.musicId) || []
      categories.push(category.musicCategoryName)
      categoryMap.set(category.musicId, categories)
    }
    musics.value = musicData.map(music => ({
      ...music,
      categories: categoryMap.get(music.id) || music.categories || [],
    }))
    musicDifficulties.value = diffData
    limitedMusics.value = limitedData
    musicTags.value = musicTagData
    musicCollaborations.value = musicCollaborationData
    musicVocals.value = vocalData
    characters.value = characterData
    gameCharacterUnits.value = gameCharacterUnitData
    outsideCharacters.value = outsideCharacterData
    releaseConditions.value = releaseConditionData
    musicAchievements.value = achievementData
    
  } catch (error) {
    console.error('加载歌曲数据失败:', error)
  } finally {
    if (returnOrigin.value && viewMode.value === 'list') displayedCount.value = Math.max(30, returnOrigin.value.count)
    isLoading.value = false
  }
}

function handlePageChange(page: number) {
  router.push({ query: { ...route.query, page: page.toString() } })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function resetToFirstPage() {
  if (currentPage.value === 1) return
  router.replace({ query: { ...route.query, page: '1' } })
}

function filterByArtist(artist: string) {
  selectedArtist.value = artist
  searchText.value = ''
}

function clearArtistFilter() {
  selectedArtist.value = ''
}

function toggleSort(key: 'publishedAt' | 'id' | 'level') {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = 'desc'
  }
}

function isLeak(music: Music): boolean {
  if (music.publishedAt > Date.now()) return true
  const limited = limitedMusics.value.find(l => l.musicId === music.id)
  return limited ? limited.startAt > Date.now() : false
}

// 中文优先时把译名放在主标题位置，原名移到副标题
function musicMainTitle(music: Music): string {
  return zhMusics.label('title', music.title)
}
function getTranslation(music: Music): string {
  const zh = zhMusics.t('title', music.title)
  if (!zh) return ''
  return settingsStore.translationMode === 'zh-first' ? music.title : zh
}

function getMusicTitle(musicId: number): string {
  return musics.value.find(m => m.id === musicId)?.title || `#${musicId}`
}

function getMusicThumbnailUrl(musicId: number): string {
  const paddedId = musicId.toString().padStart(3, '0')
  const host = viewMode.value === 'level' ? 'https://assets.unipjsk.com' : assetsHost.value
  return displayImageUrl(`${host}/startapp/thumbnail/music_jacket/jacket_s_${paddedId}.png`)
}

function isLimitedTime(musicId: number): boolean {
  const limited = limitedMusics.value.find(lm => lm.musicId === musicId)
  if (!limited) return false
  return now >= limited.startAt && now < limited.endAt
}

function isExpired(musicId: number): boolean {
  const limited = limitedMusics.value.find(lm => lm.musicId === musicId)
  if (!limited) return false
  return now >= limited.endAt
}

function getCharaIcon(characterId: number): string {
  const unit = gameCharacterUnits.value.find(u => u.gameCharacterId === characterId && u.id <= 26)
  const unitId = unit?.id || characterId
  if (unitId <= 20) return `/img/chr_ts/chr_ts_90_${unitId}.png`
  if (characterId === 21) {
    return unitId === 21 ? '/img/chr_ts/chr_ts_90_21.png' : `/img/chr_ts/chr_ts_90_21_${unitId - 25}.png`
  }
  return `/img/chr_ts/chr_ts_90_${characterId}_2.png`
}

function getReleaseConditionLabel(releaseConditionId: number): string {
  if (releaseConditionId === 1) return '直接持有'
  if (releaseConditionId === 5) return '音乐商店购买'
  if (releaseConditionId === 10) return '礼物箱收取'
  return releaseConditionMap.value[releaseConditionId]?.sentence || `#${releaseConditionId}`
}

function getMusicOwnershipLabel(music: Music): string {
  const isOwned = ownedMusicIds.value.has(music.id)
  const isMusicShopPurchase = musicShopReleaseConditionIds.value.has(music.releaseConditionId)
  if (isMusicShopPurchase) return isOwned ? '已购买' : '未购买'
  return isOwned ? '已获取' : '未获取'
}

function resetExtraFilters() {
  selectedMusicTags.value = new Set()
  selectedCollaborationIds.value = new Set()
  selectedMvTypes.value = new Set()
  selectedVocalCharacters.value = new Set()
  selectedReleaseConditionIds.value = new Set()
}

function toggleSetValue<T>(source: Set<T>, value: T): Set<T> {
  const next = new Set(source)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

function toggleMusicTag(value: string) {
  selectedMusicTags.value = toggleSetValue(selectedMusicTags.value, value)
}

function toggleCollaboration(value: number) {
  selectedCollaborationIds.value = toggleSetValue(selectedCollaborationIds.value, value)
}

function toggleMvType(value: string) {
  selectedMvTypes.value = toggleSetValue(selectedMvTypes.value, value)
}

function toggleVocalCharacter(value: string) {
  selectedVocalCharacters.value = toggleSetValue(selectedVocalCharacters.value, value)
}

function toggleReleaseCondition(value: number) {
  selectedReleaseConditionIds.value = toggleSetValue(selectedReleaseConditionIds.value, value)
}


const diffLabels: Record<string, string> = {
  easy: 'EAS', normal: 'NOR', hard: 'HRD',
  expert: 'EXP', master: 'MAS', append: 'APD',
}

const allDifficulties = ['easy', 'normal', 'hard', 'expert', 'master', 'append']

function diffBackgroundStyle(difficulty: string) {
  return {
    background: difficultyBackground(difficulty),
    color: ['easy', 'normal', 'hard'].includes(difficulty) ? 'black' : 'white',
  }
}

function diffTextStyle(difficulty: string) {
  if (difficulty === 'append') {
    return {
      background: APPEND_GRADIENT,
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      color: 'transparent',
      textShadow: '0 0 8px rgba(171,159,239,0.35)',
    }
  }
  return { color: DIFFICULTY_COLORS[difficulty] }
}

const searchInputRef = ref<HTMLInputElement | null>(null)

onMounted(() => {
  loadData()
  // 从缓存加载成绩，不调用 API
  loadFromCache()
  // 顶栏搜索按钮进入 /musics/search 时直接聚焦搜索框
  if (route.name === 'MusicSearch' && !returnOrigin.value) {
    void nextTick(() => searchInputRef.value?.focus())
  }
})

onUnmounted(() => {
  if (observer) observer.disconnect()
})

// 监听过滤/排序变化 -> 重置显示数量
watch([searchText, selectedArtist, sortKey, sortOrder, resultFilter, collectionFilter, filterDifficulty, extraFilterSignature], () => {
  displayedCount.value = 30
  resetToFirstPage()
  window.scrollTo({ top: 0, behavior: 'auto' })
})

// 用户修改筛选/排序/视图状态时写入 sessionStorage（Set 均为整体替换赋值，浅层监听即可）
watch(
  [searchText, selectedArtist, sortKey, sortOrder, selectedDiffType, isFilterPanelOpen,
    selectedMusicTags, selectedCollaborationIds, selectedMvTypes, selectedVocalCharacters, selectedReleaseConditionIds,
    viewMode, showUserResults, resultFilter, collectionFilter, filterDifficulty],
  () => {
    const state: StoredMusicsViewState = {
      searchText: searchText.value,
      selectedArtist: selectedArtist.value,
      sortKey: sortKey.value,
      sortOrder: sortOrder.value,
      selectedDiffType: selectedDiffType.value,
      isFilterPanelOpen: isFilterPanelOpen.value,
      selectedMusicTags: [...selectedMusicTags.value],
      selectedCollaborationIds: [...selectedCollaborationIds.value],
      selectedMvTypes: [...selectedMvTypes.value],
      selectedVocalCharacters: [...selectedVocalCharacters.value],
      selectedReleaseConditionIds: [...selectedReleaseConditionIds.value],
      viewMode: viewMode.value,
      showUserResults: showUserResults.value,
      resultFilter: resultFilter.value,
      collectionFilter: collectionFilter.value,
      filterDifficulty: filterDifficulty.value,
    }
    try {
      sessionStorage.setItem(MUSICS_VIEW_STATE_KEY, JSON.stringify(state))
    } catch {
      // 存储不可用（如隐私模式）时静默忽略
    }
  }
)

// 监听视图切换 -> 重新设置 observer
watch(viewMode, async (newMode) => {
  if (newMode === 'list') {
    await nextTick()
    setupObserver()
  } else {
    if (observer) observer.disconnect()
  }
})

// 监听侧边栏 suite 刷新完成 → 重新从缓存加载
watch(() => accountStore.suiteRefreshing, (isRefreshing, wasRefreshing) => {
  if (wasRefreshing && !isRefreshing) {
    loadFromCache()
  }
})

// 监听账号切换 → 从缓存加载
watch(() => accountStore.currentUserId, () => {
  loadFromCache()
})

watch(totalPages, (pages) => {
  if (pages <= 0) {
    resetToFirstPage()
    return
  }
  if (currentPage.value > pages) {
    router.replace({ query: { ...route.query, page: pages.toString() } })
  }
})
</script>

<template>
  <div :data-musics-loaded="isLoading ? undefined : true" :data-return-music="returnOrigin?.id"
    :data-return-top="returnOrigin?.top" @click.capture="captureSong">
    <PageHeader title="歌曲" description="按歌名、译名、别名、作曲者或读音查找，可以按难度、分类筛选，也能直接试听。" class="mb-5">
      <template #icon><MusicIcon /></template>
      <template #actions>
        <div class="flex flex-wrap items-center gap-1">
          <button type="button" class="btn btn-ghost btn-sm gap-1" @click="playlistDialog.open()">
            <ListMusic class="w-4 h-4" />
            我的歌单
          </button>
          <a 
            href="https://paratranz.cn/projects/18073" 
            target="_blank" 
            rel="noopener noreferrer"
            class="btn btn-ghost btn-sm gap-1"
          >
            <Languages class="w-4 h-4" />
            贡献翻译
          </a>

          <button 
            v-if="notificationStore.isSupported || notificationStore.isIOS"
            class="btn btn-sm gap-1"
            :class="isMusicSubscribed ? 'btn-primary' : 'btn-ghost'"
            @click="toggleMusicSub"
          >
            <BellRing v-if="isMusicSubscribed" class="w-4 h-4" />
            <Bell v-else class="w-4 h-4" />
            {{ isMusicSubscribed ? '已订阅新歌' : '订阅新歌' }}
          </button>
        </div>
      </template>
    </PageHeader>

    <!-- 第一行：搜索 + 排序 + 筛选开关在同一条里；手机上放不下时搜索框独占一行 -->
    <div class="panel mb-3">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
        <div class="relative w-full sm:w-72">
          <input 
            ref="searchInputRef"
            v-model="searchText"
            type="search"
            placeholder="歌名 / 译名 / 别名 / 作曲 / 读音"
            aria-label="搜索歌曲"
            class="input input-bordered w-full pl-10 input-sm"
            @input="clearArtistFilter"
          />
          <Search class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
        </div>

        <button
          v-if="selectedArtist"
          type="button"
          class="btn btn-primary btn-sm max-w-full gap-2 rounded-full"
          :title="`清除 artist 筛选：${selectedArtist}`"
          @click="clearArtistFilter"
        >
          <span class="text-xs opacity-75">Artist</span>
          <span class="truncate max-w-[12rem]">{{ selectedArtist }}</span>
          <span class="text-base leading-none">×</span>
        </button>

        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <div class="join shrink-0">
            <button 
              class="join-item btn btn-sm"
              :class="{ 'btn-primary': sortKey === 'publishedAt' }"
              @click="toggleSort('publishedAt')"
            >
              时间
              <ArrowUpDown v-if="sortKey === 'publishedAt'" class="w-3 h-3 ml-1" :class="{ 'rotate-180': sortOrder === 'asc' }" />
            </button>
            <button 
              class="join-item btn btn-sm"
              :class="{ 'btn-primary': sortKey === 'id' }"
              @click="toggleSort('id')"
            >
              ID
              <ArrowUpDown v-if="sortKey === 'id'" class="w-3 h-3 ml-1" :class="{ 'rotate-180': sortOrder === 'asc' }" />
            </button>
            <button 
              class="join-item btn btn-sm"
              :class="{ 'btn-primary': sortKey === 'level' }"
              @click="toggleSort('level')"
            >
              定数
              <ArrowUpDown v-if="sortKey === 'level'" class="w-3 h-3 ml-1" :class="{ 'rotate-180': sortOrder === 'asc' }" />
            </button>
          </div>

          <select 
            v-if="sortKey === 'level' || viewMode === 'level'"
            v-model="selectedDiffType"
            class="select select-bordered select-sm shrink-0 w-auto max-w-[100px]"
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
            <option value="expert">Expert</option>
            <option value="master">Master</option>
            <option value="append">Append</option>
          </select>
        </div>

        <div class="ml-auto flex items-center gap-1">
          <button class="btn btn-sm btn-ghost gap-2" :aria-expanded="isFilterPanelOpen" @click="isFilterPanelOpen = !isFilterPanelOpen">
            <SlidersHorizontal class="w-4 h-4" />
            筛选
            <span v-if="activeExtraFilterCount > 0" class="badge badge-primary badge-sm">{{ activeExtraFilterCount }}</span>
            <ChevronDown class="w-4 h-4 transition-transform" :class="{ 'rotate-180': isFilterPanelOpen }" />
          </button>

          <button
            v-if="hasExtraFilters"
            class="btn btn-ghost btn-sm gap-1"
            @click="resetExtraFilters"
          >
            <FilterX class="w-4 h-4" />
            清空
          </button>
        </div>
      </div>

      <div v-if="isFilterPanelOpen" class="border-t border-base-200 p-3 space-y-4">
        <div>
          <div class="text-xs font-bold text-base-content/60 mb-2">歌曲标签</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="tag in visibleMusicTagOptions"
              :key="tag.value"
              class="btn btn-sm min-h-9 h-9 px-3"
              :class="selectedMusicTags.has(tag.value) ? 'btn-primary' : 'btn-outline'"
              :title="tag.label"
              @click="toggleMusicTag(tag.value)"
            >
              <img v-if="tag.image" :src="tag.image" :alt="tag.label" class="h-4 max-w-[86px] object-contain" />
              <span v-else>{{ tag.shortLabel || tag.label }}</span>
              <span class="text-[10px] opacity-60">{{ tag.count }}</span>
            </button>
          </div>
        </div>

        <div v-if="visibleCollaborationOptions.length">
          <div class="text-xs font-bold text-base-content/60 mb-2">合作企划</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="collaboration in visibleCollaborationOptions"
              :key="collaboration.id"
              class="btn btn-sm h-8 min-h-8"
              :class="selectedCollaborationIds.has(collaboration.id) ? 'btn-secondary' : 'btn-outline'"
              @click="toggleCollaboration(collaboration.id)"
            >
              {{ collaboration.label }}
              <span class="text-[10px] opacity-60">{{ collaboration.count }}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="text-xs font-bold text-base-content/60 mb-2">MV类型</div>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="mvType in visibleMvTypeOptions"
              :key="mvType.value"
              class="btn btn-sm h-8 min-h-8"
              :class="selectedMvTypes.has(mvType.value) ? 'btn-primary' : 'btn-outline'"
              @click="toggleMvType(mvType.value)"
            >
              {{ mvType.label }}
              <span class="text-[10px] opacity-60">{{ mvType.count }}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="text-xs font-bold text-base-content/60 mb-2">Vocal角色</div>
          <div class="flex flex-wrap gap-2 max-h-44 overflow-y-auto custom-scrollbar pr-1">
            <button
              v-for="character in gameCharacterOptions"
              :key="character.value"
              class="btn btn-sm h-9 min-h-9 gap-1.5 pl-1.5 pr-2"
              :class="selectedVocalCharacters.has(character.value) ? 'btn-primary' : 'btn-outline'"
              @click="toggleVocalCharacter(character.value)"
            >
              <span class="h-6 w-6 overflow-hidden rounded-full bg-base-200 ring-1 ring-base-300">
                <img :src="character.icon" :alt="character.label" class="h-full w-full object-cover" />
              </span>
              {{ character.label }}
              <span class="text-[10px] opacity-60">{{ character.count }}</span>
            </button>
            <button
              v-for="character in outsideCharacterOptions"
              :key="character.value"
              class="btn btn-sm h-8 min-h-8"
              :class="selectedVocalCharacters.has(character.value) ? 'btn-primary' : 'btn-outline'"
              @click="toggleVocalCharacter(character.value)"
            >
              {{ character.label }}
              <span class="text-[10px] opacity-60">{{ character.count }}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="text-xs font-bold text-base-content/60 mb-2">乐曲获取方式</div>
          <div class="flex flex-wrap gap-2 max-h-36 overflow-y-auto custom-scrollbar pr-1">
            <button
              v-for="condition in releaseConditionOptions"
              :key="condition.value"
              class="btn btn-sm h-auto min-h-8 py-1 text-left justify-start"
              :class="selectedReleaseConditionIds.has(condition.value) ? 'btn-primary' : 'btn-outline'"
              @click="toggleReleaseCondition(condition.value)"
            >
              <span>{{ condition.label }}</span>
              <span class="text-[10px] opacity-60">{{ condition.count }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 第二行：成绩筛选 + 视图切换 + suite 刷新 -->
    <div class="toolbar mb-4">
      <label class="label cursor-pointer gap-2 p-0 mr-2">
        <input v-model="showUserResults" type="checkbox" class="toggle toggle-primary toggle-sm" />
        <span class="label-text font-medium mt-0.5">显示成绩数据</span>
      </label>

      <template v-if="showUserResults">
        <div class="divider divider-horizontal mx-0"></div>
        
        <!-- 账号信息 -->
        <div v-if="accountStore.accounts.length > 0" class="min-w-[150px] max-w-[220px]">
          <AccountSelector
            :model-value="accountStore.currentUserId"
            @update:model-value="accountStore.selectAccount"
          />
        </div>
        <span v-else class="text-sm text-base-content/60">无绑定账号</span>

        <!-- Suite 刷新 -->
        <button
          v-if="accountStore.currentUserId"
          class="btn btn-sm btn-ghost gap-1"
          :disabled="accountStore.suiteRefreshing"
          @click="handleSuiteRefresh"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': accountStore.suiteRefreshing }" />
          刷新
        </button>
        <span v-if="accountStore.uploadTimeText && accountStore.currentUserId" class="text-xs text-base-content/50 hidden sm:inline">
          {{ accountStore.uploadTimeText }}
        </span>

        <!-- 错误提示 -->
        <span v-if="refreshError" class="text-xs text-error">{{ refreshError }}</span>
      </template>

      <div class="flex-1"></div>

      <!-- 成绩筛选 (有数据时显示) -->
      <template v-if="hasSuiteData">
        <select v-model="collectionFilter" class="select select-bordered select-sm">
          <option value="all">收藏：全部</option>
          <option value="owned" :disabled="!hasOwnershipData">账号已持有</option>
          <option value="locked" :disabled="!hasOwnershipData">账号未持有</option>
          <option value="achievement_incomplete" :disabled="!hasAchievementData">成就奖励未完成</option>
        </select>
        <select v-model="resultFilter" class="select select-bordered select-sm">
          <option value="all">成绩：全部</option>
          <option value="no_fc">未FC</option>
          <option value="no_ap">未AP</option>
        </select>
        <select
          v-if="resultFilter !== 'all'"
          v-model="filterDifficulty"
          class="select select-bordered select-sm"
        >
          <option value="easy">Easy</option>
          <option value="normal">Normal</option>
          <option value="hard">Hard</option>
          <option value="expert">Expert</option>
          <option value="master">Master</option>
          <option value="append">Append</option>
        </select>
        <div class="divider divider-horizontal mx-1"></div>
      </template>

      <!-- 把当前筛选结果交给全站播放器 -->
      <div class="join">
        <button
          class="join-item btn btn-sm btn-ghost gap-1"
          :disabled="!filteredMusics.length || isQueueingAll"
          title="按当前排序播放全部筛选结果"
          @click="playFiltered(false)"
        >
          <Play class="w-4 h-4" /> 播放全部
        </button>
        <button
          class="join-item btn btn-sm btn-ghost gap-1"
          :disabled="!filteredMusics.length || isQueueingAll"
          title="随机顺序播放全部筛选结果"
          @click="playFiltered(true)"
        >
          <Shuffle class="w-4 h-4" /> 随机播放
        </button>
      </div>
      <div class="divider divider-horizontal mx-0 max-sm:hidden"></div>

      <!-- 视图切换 (总是显示) -->
      <div class="join">
        <button class="join-item btn btn-sm" :class="viewMode === 'grid' ? 'btn-primary' : 'btn-ghost'" title="封面网格" aria-label="封面网格" @click="viewMode = 'grid'">
          <LayoutGrid class="w-4 h-4" />
        </button>
        <button class="join-item btn btn-sm" :class="viewMode === 'list' ? 'btn-primary' : 'btn-ghost'" title="列表" aria-label="列表" @click="viewMode = 'list'">
          <List class="w-4 h-4" />
        </button>
        <button class="join-item btn btn-sm" :class="viewMode === 'b30' ? 'btn-primary' : 'btn-ghost'" title="Best 30" @click="viewMode = 'b30'">
          <Trophy class="w-4 h-4" />
        </button>
        <button class="join-item btn btn-sm" :class="viewMode === 'level' ? 'btn-primary' : 'btn-ghost'" title="定数表" @click="viewMode = 'level'">
          <Layers class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- 加载中 -->
    <div v-if="isLoading" class="flex justify-center py-20">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <template v-else>
      <!-- B30 视图 -->
      <div v-if="viewMode === 'b30'" class="mb-6">
        <div v-if="!showUserResults" class="text-center py-20 text-base-content/60">
          <p class="mb-2">请先打开“显示成绩数据”开关</p>
        </div>
        <div v-else-if="!hasSuiteData" class="text-center py-20 text-base-content/60">
          <p class="mb-2">暂无成绩数据</p>
          <button class="btn btn-primary btn-sm" @click="handleSuiteRefresh">
            刷新 Suite 数据
          </button>
        </div>
        <template v-else>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div class="flex items-center gap-3 flex-nowrap whitespace-nowrap">
              <h2 class="text-xl font-bold flex items-center gap-2">
                <Trophy class="w-5 h-5 text-warning shrink-0" /> Best 30
              </h2>
              <div class="badge badge-lg badge-primary shrink-0">Rating {{ b30Rating.toFixed(2) }}</div>
            </div>
            
            <div class="flex flex-wrap items-center gap-3 text-sm">
              <B30ConstantToggle />
              <button 
                class="btn btn-sm btn-outline gap-1" 
                :disabled="isGeneratingImage || b30List.length === 0"
                @click="captureB30"
              >
                <Loader2 v-if="isGeneratingImage" class="w-4 h-4 animate-spin" />
                <Camera v-else class="w-4 h-4" />
                保存成图
              </button>
              
              <div class="text-xs text-base-content/40 border-l border-base-300 pl-3 leading-tight flex items-center">
                <span v-if="isFittedB30">
                  拟合定数由程序算出，仅供参考 ·
                  <a :href="RATING_REPOSITORY" target="_blank" rel="noopener noreferrer" class="link link-hover text-primary">pjsk-rating</a> ·
                  <RouterLink to="/chart-rating?tab=me" class="link link-hover text-primary">成绩分析</RouterLink>
                </span>
                <span v-else>定数为官方等级，带 + 的按 .5 计</span>
              </div>
            </div>
          </div>

          <div v-if="isFittedB30 && !chartRatings.ratings.value" class="text-center py-10 text-base-content/60">
            <span v-if="chartRatings.isLoading.value" class="loading loading-spinner text-primary"></span>
            <template v-else>
              <p class="mb-2">{{ chartRatings.error.value || '拟合定数还没有加载' }}</p>
              <button class="btn btn-sm" @click="chartRatings.ensure()">重试</button>
            </template>
          </div>
          <div v-else-if="b30List.length === 0" class="text-center py-10 text-base-content/50">
            无 FC/AP 成绩
          </div>

          <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            <div 
              v-for="(entry, idx) in b30List" 
              :key="`b30-${entry.musicId}-${entry.difficulty}`"
              class="flex items-center gap-3 p-2 rounded-lg bg-base-100 border border-base-300"
            >
              <span class="text-xs font-bold text-base-content/40 w-6 text-right">#{{ idx + 1 }}</span>
              <AssetImage 
                :src="getMusicThumbnailUrl(entry.musicId)" 
                :alt="getMusicTitle(entry.musicId)"
                class="w-10 h-10 rounded object-cover flex-shrink-0"
              />
              <div class="flex-1 min-w-0">
                <div class="text-sm font-medium truncate"><ZhText :text="getMusicTitle(entry.musicId)" table="musics" path="title" layout="inline" /></div>
                <div class="flex items-center gap-2 text-xs">
                  <span 
                    class="px-1.5 py-0.5 rounded text-[10px] font-bold"
                    :style="diffBackgroundStyle(entry.difficulty)"
                  >
                    {{ diffLabels[entry.difficulty] }} <PlayLevel :level="musicDifficultiesMap[entry.musicId]?.[entry.difficulty]" :plus="isPlusLevel(entry.musicId, entry.difficulty)" />
                  </span>
                  <span
                    v-if="entry.rank === 'AP'"
                    class="px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide text-white"
                    style="background: linear-gradient(135deg, #c084fc, #8b5cf6); text-shadow: 0 1px 2px rgba(0,0,0,.25)"
                  >AP</span>
                  <span
                    v-else-if="entry.rank === 'FC'"
                    class="px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide text-white"
                    style="background: linear-gradient(135deg, #f87171, #ea580c); text-shadow: 0 1px 2px rgba(0,0,0,.25)"
                  >FC</span>
                  <span v-if="isFittedB30" class="num text-base-content/60">拟合 {{ entry.constant.toFixed(2) }}</span>
                </div>
              </div>
              <div class="text-sm font-mono font-bold text-primary">{{ entry.score.toFixed(isFittedB30 ? 2 : 1) }}</div>
            </div>
          </div>
        </template>
      </div>

      <!-- 定数表视图 -->
      <div v-else-if="viewMode === 'level'" :class="{ 'animate-fade-in-up': enableHeavyAnimation }">
        <!-- 总体进度条 -->
        <div v-if="showUserResults && hasSuiteData && levelStats" class="flex flex-wrap gap-4 items-center bg-base-100 p-3 mb-4 rounded-lg border border-base-300">
          <div class="font-bold border-r border-base-200 pr-4 drop-shadow-sm flex items-center gap-1 text-base sm:text-lg" :style="diffTextStyle(selectedDiffType)">
            {{ diffLabels[selectedDiffType] }} 的完成度
          </div>
          <div class="flex items-center gap-1">
            <img src="/img/icon_clear.png" class="h-4 sm:h-5 drop-shadow-sm" title="Clear" /> 
            <span>{{ levelStats.clear }} / {{ levelStats.total }}</span>
          </div>
          <div class="flex gap-4 text-sm font-bold opacity-90">
            <div class="flex items-center gap-1">
              <img src="/img/icon_allPerfect.png" class="h-4 sm:h-5 drop-shadow-sm" title="AP" /> 
              <span>{{ levelStats.ap }} / {{ levelStats.total }}</span>
            </div>
            <div class="flex items-center gap-1">
              <img src="/img/icon_fullCombo.png" class="h-4 sm:h-5 drop-shadow-sm" title="FC" /> 
              <span>{{ levelStats.fc }} / {{ levelStats.total }}</span>
            </div>
          </div>
        </div>

        <div v-if="levelGroupedMusics.length === 0" class="text-center py-20 text-base-content/50">
          没有找到数据
        </div>

        <!-- 折叠全部 -->
        <div class="flex gap-2 mb-3">
          <button class="btn btn-xs btn-ghost" @click="expandedLevels = new Set()">全部折叠</button>
        </div>

        <div v-for="group in levelGroupedMusics" :key="group.level" class="mb-3">
          <!-- 组标题（可点击展开/折叠） -->
          <button
            type="button"
            class="flex w-full flex-wrap items-center gap-3 px-1 py-1.5 cursor-pointer select-none rounded-lg text-left hover:bg-base-200/50 transition-colors"
            :aria-expanded="expandedLevels.has(group.level)"
            @click="toggleLevel(group.level)"
          >
            <span
              class="px-3 py-0.5 rounded-full text-white font-black text-xl shadow-sm tracking-tighter"
              :style="diffBackgroundStyle(selectedDiffType)"
            >
              <PlayLevel :level="Math.floor(group.level)" :plus="group.level % 1 !== 0" />
            </span>
            <span class="text-xs text-base-content/50">{{ group.musics?.length || 0 }}首</span>
            <span v-if="showUserResults && hasSuiteData" class="flex gap-3 text-xs font-bold px-3 py-1 rounded-full shadow-sm bg-base-100 border border-base-200/50 text-base-content/80">
              <span class="flex items-center gap-1">
                ALL <span class="text-base-content">{{ group.stats?.total || 0 }}</span>
              </span>
              <span class="flex items-center gap-1" title="Clear">
                <img src="/img/icon_clear.png" alt="Clear" class="h-3.5" /> {{ group.stats?.clear || 0 }}
              </span>
              <span class="flex items-center gap-1" title="AP">
                <img src="/img/icon_allPerfect.png" alt="AP" class="h-3.5" /> {{ group.stats?.ap || 0 }}
              </span>
              <span class="flex items-center gap-1" title="FC">
                <img src="/img/icon_fullCombo.png" alt="FC" class="h-3.5" /> {{ group.stats?.fc || 0 }}
              </span>
            </span>
            <span class="ml-auto text-xs text-base-content/30" aria-hidden="true">{{ expandedLevels.has(group.level) ? '▲' : '▼' }}</span>
          </button>
          <!-- 封面墙（仅展开时渲染） -->
          <div v-if="expandedLevels.has(group.level)" class="flex flex-wrap gap-1.5 sm:gap-2 bg-base-100 p-2 sm:p-3 rounded-xl border border-base-300 mt-1.5">
            <RouterLink v-for="music in group.musics" :key="music.id" :to="songTarget(music.id)" :data-song-id="music.id" class="relative group block shrink-0">
              <AssetImage 
                :src="getMusicThumbnailUrl(music.id)" 
                :alt="music.title"
                class="w-14 h-14 sm:w-[3.25rem] sm:h-[3.25rem] lg:w-[3.75rem] lg:h-[3.75rem] rounded shadow-sm transition-transform object-cover"
              />
              <template v-if="showUserResults">
                <img
                  v-if="musicResultsMap[music.id]?.[selectedDiffType] === 'AP'"
                  src="/img/icon_allPerfect.png"
                  class="absolute -bottom-1 -right-1 w-5 sm:w-5 h-auto drop-shadow-md"
                />
                <img
                  v-else-if="musicResultsMap[music.id]?.[selectedDiffType] === 'FC'"
                  src="/img/icon_fullCombo.png"
                  class="absolute -bottom-1 -right-1 w-5 sm:w-5 h-auto drop-shadow-md"
                />
                <img
                  v-else-if="musicResultsMap[music.id]?.[selectedDiffType] === 'C'"
                  src="/img/icon_clear.png"
                  class="absolute -bottom-1 -right-1 w-5 sm:w-5 h-auto drop-shadow-md"
                />
                <img
                  v-else-if="hasSuiteData"
                  src="/img/icon_notClear.png"
                  class="absolute -bottom-1 -right-1 w-5 sm:w-5 h-auto opacity-80 drop-shadow-md"
                />
              </template>
            </RouterLink>
          </div>
        </div>
      </div>

      <!-- 列表视图 -->
      <div v-else-if="viewMode === 'list'">
        <!-- Desktop Table View -->
        <div class="hidden sm:block overflow-x-auto">
          <table class="table table-sm w-full">
            <thead>
              <tr>
                <th class="w-16"></th>
                <th>曲名</th>
                <th
                  v-for="d in allDifficulties" :key="d" class="text-center w-20 lg:w-24"
                  :style="diffTextStyle(d)"
                >
                  {{ diffLabels[d] }}
                </th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="music in displayedMusics" :key="music.id" class="hover text-sm relative group">
                <td class="p-2">
                  <div class="list-thumb relative w-12 h-12">
                    <AssetImage
                      :src="getMusicThumbnailUrl(music.id)"
                      :alt="music.title"
                      class="w-12 h-12 rounded object-cover"
                    />
                    <MusicPlayButton :music-id="music.id" :title="music.title" class="list-play absolute inset-0 m-auto !h-8 !w-8" />
                  </div>
                </td>
                <td class="p-2">
                  <RouterLink :to="songTarget(music.id)" :data-song-id="music.id" class="hover:text-primary">
                    <div class="font-medium truncate max-w-[200px] lg:max-w-[400px]">{{ musicMainTitle(music) }}</div>
                    <div v-if="getTranslation(music)" class="text-xs text-base-content/50 truncate max-w-[200px] lg:max-w-[400px]">{{ getTranslation(music) }}</div>
                    <div v-if="searchMatches?.get(music.id)?.alias" class="text-xs text-primary truncate max-w-[200px] lg:max-w-[400px]">别名：{{ searchMatches.get(music.id)?.alias }}</div>
                  </RouterLink>
                  <div class="flex items-center gap-1 mt-1">
                    <button
                      type="button"
                      class="inline-flex max-w-[200px] items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs text-primary transition-colors hover:border-primary/50 hover:bg-primary/20"
                      :title="`筛选 ${music.composer}`"
                      @click.prevent.stop="filterByArtist(music.composer)"
                    >
                      <ListFilter class="h-3 w-3 shrink-0" />
                      <span class="truncate">{{ music.composer }}</span>
                    </button>
                    <MusicQueueButton :music-id="music.id" :title="music.title" variant="inline" />
                    <div v-if="isLimitedTime(music.id)" class="badge badge-sm badge-warning text-warning-content font-bold shadow-sm whitespace-nowrap">期间限定</div>
                    <div v-else-if="isExpired(music.id)" class="badge badge-sm bg-base-300 text-base-content/60 font-bold border-none whitespace-nowrap">已过期</div>
                    <div v-if="music.musicCollaborationId && musicCollaborationMap.get(music.musicCollaborationId)" class="badge badge-sm badge-secondary badge-outline max-w-44 truncate" :title="musicCollaborationMap.get(music.musicCollaborationId)">{{ musicCollaborationMap.get(music.musicCollaborationId) }}</div>
                    <div v-if="hasSuiteData && hasOwnershipData" class="badge badge-sm" :class="ownedMusicIds.has(music.id) ? 'badge-success badge-outline' : 'badge-ghost'">{{ getMusicOwnershipLabel(music) }}</div>
                    <div v-if="hasSuiteData && hasAchievementData" class="badge badge-sm badge-ghost">成就 {{ getAchievementCount(music.id) }}/{{ getAchievementTotal(music.id) }}</div>
                  </div>
                </td>
                <td v-for="d in allDifficulties" :key="d" class="text-center p-2">
                  <template v-if="musicDifficultiesMap[music.id]?.[d] !== undefined">
                    <div class="text-xs text-base-content/50"><PlayLevel :level="musicDifficultiesMap[music.id]?.[d]" :plus="isPlusLevel(music.id, d)" /></div>
                    <template v-if="showUserResults">
                      <img
                        v-if="musicResultsMap[music.id]?.[d] === 'AP'"
                        src="/img/icon_allPerfect.png"
                        alt="AP"
                        class="h-[24px] w-auto mx-auto mt-1 drop-shadow-sm"
                      />
                      <img
                        v-else-if="musicResultsMap[music.id]?.[d] === 'FC'"
                        src="/img/icon_fullCombo.png"
                        alt="FC"
                        class="h-[24px] w-auto mx-auto mt-1 drop-shadow-sm"
                      />
                      <img
                        v-else-if="musicResultsMap[music.id]?.[d] === 'C'"
                        src="/img/icon_clear.png"
                        alt="C"
                        class="h-[24px] w-auto mx-auto mt-1 drop-shadow-sm"
                      />
                      <img
                        v-else-if="hasSuiteData"
                        src="/img/icon_notClear.png"
                        alt="NC"
                        class="h-[24px] w-auto mx-auto mt-1 opacity-50 drop-shadow-sm"
                      />
                    </template>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile List View -->
        <div class="block sm:hidden space-y-2">
          <div v-for="music in displayedMusics" :key="music.id" class="bg-base-100 p-2 rounded-lg flex gap-3 cv-auto-row relative overflow-hidden group border border-base-300">
            <div class="relative w-16 h-16 shrink-0">
              <AssetImage
                :src="getMusicThumbnailUrl(music.id)"
                :alt="music.title"
                class="w-16 h-16 rounded object-cover"
              />
              <MusicPlayButton :music-id="music.id" :title="music.title" class="absolute bottom-1 right-1 !h-7 !w-7" />
            </div>
            <div class="flex-1 min-w-0 flex flex-col gap-1">
              <RouterLink :to="songTarget(music.id)" :data-song-id="music.id" class="hover:text-primary">
                <div class="font-medium truncate text-sm leading-tight">{{ musicMainTitle(music) }}</div>
                <div v-if="getTranslation(music)" class="text-xs text-base-content/50 truncate leading-tight">{{ getTranslation(music) }}</div>
                <div v-if="searchMatches?.get(music.id)?.alias" class="text-xs text-primary truncate leading-tight">别名：{{ searchMatches.get(music.id)?.alias }}</div>
              </RouterLink>
              
              <div class="flex items-center gap-1 mt-0.5 mb-1">
                <button
                  type="button"
                  class="inline-flex max-w-[150px] items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] leading-none text-primary transition-colors hover:border-primary/50 hover:bg-primary/20"
                  :title="`筛选 ${music.composer}`"
                  @click.prevent.stop="filterByArtist(music.composer)"
                >
                  <ListFilter class="h-2.5 w-2.5 shrink-0" />
                  <span class="truncate">{{ music.composer }}</span>
                </button>
                <MusicQueueButton :music-id="music.id" :title="music.title" variant="inline" class="!h-5 !w-5" />
                <div v-if="isLimitedTime(music.id)" class="badge badge-xs badge-warning text-warning-content font-bold shadow-sm whitespace-nowrap">限定</div>
                <div v-if="music.musicCollaborationId && musicCollaborationMap.get(music.musicCollaborationId)" class="badge badge-xs badge-secondary badge-outline max-w-24 truncate" :title="musicCollaborationMap.get(music.musicCollaborationId)">{{ musicCollaborationMap.get(music.musicCollaborationId) }}</div>
                <div v-if="hasSuiteData && hasOwnershipData" class="badge badge-xs" :class="ownedMusicIds.has(music.id) ? 'badge-success badge-outline' : 'badge-ghost'">{{ getMusicOwnershipLabel(music) }}</div>
                <div v-if="hasSuiteData && hasAchievementData" class="badge badge-xs badge-ghost">{{ getAchievementCount(music.id) }}/{{ getAchievementTotal(music.id) }}</div>
              </div>

              <div class="grid grid-cols-6 gap-0.5 mt-auto">
                <div v-for="d in allDifficulties" :key="d" class="flex flex-col items-center justify-center bg-base-200/50 rounded p-0.5">
                  <template v-if="musicDifficultiesMap[music.id]?.[d] !== undefined">
                    <span class="text-[10px] leading-none font-bold mb-0.5" :style="diffTextStyle(d)"><PlayLevel :level="musicDifficultiesMap[music.id]?.[d]" :plus="isPlusLevel(music.id, d)" /></span>
                    <template v-if="showUserResults">
                      <img
                        v-if="musicResultsMap[music.id]?.[d] === 'AP'"
                        src="/img/icon_allPerfect.png"
                        alt="AP"
                        class="h-[14px] w-auto mt-0.5 drop-shadow-sm"
                      />
                      <img
                        v-else-if="musicResultsMap[music.id]?.[d] === 'FC'"
                        src="/img/icon_fullCombo.png"
                        alt="FC"
                        class="h-[14px] w-auto mt-0.5 drop-shadow-sm"
                      />
                      <img
                        v-else-if="musicResultsMap[music.id]?.[d] === 'C'"
                        src="/img/icon_clear.png"
                        alt="C"
                        class="h-[14px] w-auto mt-0.5 drop-shadow-sm"
                      />
                      <img
                        v-else-if="hasSuiteData"
                        src="/img/icon_notClear.png"
                        alt="NC"
                        class="h-[14px] w-auto mt-0.5 opacity-50 drop-shadow-sm"
                      />
                      <div v-else class="h-[14px] mt-0.5"></div>
                    </template>
                  </template>
                  <template v-else>
                    <div class="h-full w-full"></div>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>

        
        <!-- 加载更多触发器 -->
        <div ref="loadMoreTrigger" class="h-10 flex justify-center items-center mt-4">
          <span v-if="displayedCount < filteredMusics.length" class="loading loading-spinner loading-md text-primary/50"></span>
          <span v-else class="text-xs text-base-content/40">已加载全部</span>
        </div>
      </div>

      <!-- 网格视图 (默认) -->
      <template v-else>
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          <MusicCard
            v-for="music in paginatedMusics"
            :song-trail="songTrail"
            :id="music.id"
            :key="music.id"
            :title="musicMainTitle(music)"
            :translation="getTranslation(music)"
            :matched-alias="searchMatches?.get(music.id)?.alias"
            :composer="music.composer"
            :assetbundle-name="music.assetbundleName"
            :difficulties="musicDifficultiesMap[music.id] || EMPTY_OBJ"
            :plus-difficulties="musicDifficultyPlusMap[music.id] || EMPTY_OBJ"
            :is-leak="isLeak(music)"
            :is-limited-time="isLimitedTime(music.id)"
            :is-expired="isExpired(music.id)"
            :assets-host="assetsHost"
            :categories="music.categories || EMPTY_ARR"
            :collaboration-label="music.musicCollaborationId ? musicCollaborationMap.get(music.musicCollaborationId) : undefined"
            :results="hasSuiteData && showUserResults ? (musicResultsMap[music.id] || EMPTY_OBJ) : undefined"
            :ownership-status="hasSuiteData && hasOwnershipData ? (ownedMusicIds.has(music.id) ? 'owned' : 'locked') : undefined"
            :ownership-label="hasSuiteData && hasOwnershipData ? getMusicOwnershipLabel(music) : undefined"
            :achievement-claimed="hasSuiteData && hasAchievementData ? getAchievementCount(music.id) : undefined"
            :achievement-total="hasSuiteData && hasAchievementData ? getAchievementTotal(music.id) : undefined"
            :class="{ 'animate-fade-in-up': enableHeavyAnimation }"
            class="cv-auto-card"
            @artist-click="filterByArtist"
          />
        </div>

        <div v-if="paginatedMusics.length === 0" class="text-center py-20">
          <p class="text-base-content/60">没有找到歌曲</p>
        </div>

        <Pagination
          v-if="totalPages > 1"
          :current-page="currentPage"
          :total-pages="totalPages"
          base-url="/musics"
          @page-change="handlePageChange"
        />
      </template>
    </template>
  </div>

  <!-- 离屏渲染容器：专用于产生 3 列的 B30 截图 -->
  <div v-if="hasSuiteData && b30List.length > 0" class="fixed left-[-9999px] top-0 pointer-events-none" aria-hidden="true">
    <div 
      ref="b30CaptureRef" 
      class="w-[1120px] bg-base-100 p-8 text-base-content flex flex-col gap-6 font-sans antialiased"
      style="contain: none;"
    >
      <!-- 顶部：玩家信息与总览 -->
      <div class="flex justify-between items-end border-b border-base-200 pb-4">
        <div class="flex flex-col gap-1 justify-end">
          <h1 class="text-3xl font-black flex items-center gap-3">
            <Trophy class="w-8 h-8 text-warning" />
            Best 30
          </h1>
          <div class="mt-4 w-64 -mx-2 origin-left scale-[1.3] pl-2 pb-1">
            <AccountSelector
              :model-value="accountStore.currentUserId"
              :show-id="false"
              :readonly="true"
            />
          </div>
        </div>
        <div class="flex flex-col items-end gap-2">
          <div class="badge badge-primary badge-lg text-lg py-4 px-6 font-bold">
            Rating {{ b30Rating.toFixed(3) }}
          </div>
          <div class="text-sm font-medium text-base-content/60">
            生成时间: {{ new Date().toLocaleString() }}
          </div>
        </div>
      </div>

      <!-- 中部：3 列网格排版 -->
      <div class="grid grid-cols-3 gap-3">
        <div 
          v-for="(entry, idx) in b30List" 
          :key="`cap-${entry.musicId}-${entry.difficulty}`"
          class="flex items-center gap-3 p-3 rounded-xl bg-base-200/40 border border-base-200/80"
        >
          <div class="text-sm font-black text-base-content/30 w-6 text-right shrink-0">#{{ idx + 1 }}</div>
          <AssetImage 
            :src="getMusicThumbnailUrl(entry.musicId)" 
            :alt="getMusicTitle(entry.musicId)"
            class="w-14 h-14 rounded-lg object-cover flex-shrink-0"
            :lazy="false"
          />
          <div class="flex-1 min-w-0 flex flex-col justify-center">
            <div class="text-base font-bold truncate leading-tight mb-1" :title="getMusicTitle(entry.musicId)">
              <ZhText :text="getMusicTitle(entry.musicId)" table="musics" path="title" layout="inline" />
            </div>
            <div class="flex items-center gap-1.5">
              <span 
                class="px-2 py-0.5 rounded text-xs whitespace-nowrap font-bold leading-none"
                :style="diffBackgroundStyle(entry.difficulty)"
              >
                {{ diffLabels[entry.difficulty] }} <PlayLevel :level="musicDifficultiesMap[entry.musicId]?.[entry.difficulty]" :plus="isPlusLevel(entry.musicId, entry.difficulty)" />
              </span>
              <span
                v-if="entry.rank === 'AP'"
                class="px-2 py-0.5 rounded text-xs font-extrabold tracking-wide text-white leading-none"
                style="background: linear-gradient(135deg, #c084fc, #8b5cf6);"
              >AP</span>
              <span
                v-else-if="entry.rank === 'FC'"
                class="px-2 py-0.5 rounded text-xs font-extrabold tracking-wide text-white leading-none"
                style="background: linear-gradient(135deg, #f87171, #ea580c);"
              >FC</span>
              <span v-if="isFittedB30" class="num whitespace-nowrap text-xs text-base-content/60">{{ entry.constant.toFixed(2) }}</span>
            </div>
          </div>
          <div class="text-lg font-mono font-black text-primary shrink-0">{{ entry.score.toFixed(2) }}</div>
        </div>
      </div>

      <!-- 底部：网站信息声明 -->
      <div class="flex justify-between items-center border-t border-base-200 pt-4 text-sm text-base-content/50 font-medium">
        <div class="flex items-center gap-2">
          <span class="font-bold text-base-content/70">Uni PJSK Viewer</span>
          <span>•</span>
          <span>{{ siteUrl }}</span>
        </div>
        <div>
          {{ isFittedB30 ? '定数: 拟合定数（仅供参考），github.com/watagashi-uni/pjsk-rating' : '定数: 官方等级（带 + 按 .5 计）' }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cv-auto-card {
  content-visibility: auto;
  contain-intrinsic-size: auto 320px;
}

.cv-auto-row {
  content-visibility: auto;
  contain-intrinsic-size: 96px;
}

.cv-auto-level {
  content-visibility: auto;
  contain-intrinsic-size: 360px;
}

/* 列表视图：有鼠标时悬停行才显示播放按钮，正在播放的那首一直显示 */
@media (hover: hover) {
  .list-thumb .list-play {
    opacity: 0;
  }

  tr:hover .list-thumb .list-play,
  .list-thumb .list-play:focus-visible,
  .list-thumb .list-play.active {
    opacity: 1;
  }
}
</style>
