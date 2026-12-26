<script setup lang="ts">
import { displayImageUrl } from '@/utils/derivedAssets'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useMasterStore } from '@/stores/master'
import { useAccountStore } from '@/stores/account'
import { useSettingsStore } from '@/stores/settings'
import {
  Music, Calendar, Clock, ChevronRight, BarChart3, Image, User, Gift,
  CalendarDays, Zap, BookOpen,
  Search,
} from 'lucide-vue-next'
import { loadInformationIndex, type InformationItem } from '@/api/information'
import { informationStatus, isInformationSpoiler, relativeInformationTime } from '@/utils/information'
import InformationBadges from '@/components/InformationBadges.vue'
import { useGlobalSearch } from '@/composables/useGlobalSearch'
import AssetImage from '@/components/AssetImage.vue'
import ThemeMenu from '@/components/ThemeMenu.vue'
import GachaBanner from '@/components/GachaBanner.vue'
import ChartRatingPromo from '@/components/ChartRatingPromo.vue'
import StoryPlayerPromo from '@/components/StoryPlayerPromo.vue'
import type { EventData, MusicData } from '@/types/master'

const masterStore = useMasterStore()
const accountStore = useAccountStore()
const settingsStore = useSettingsStore()
const globalSearch = useGlobalSearch()
const assetsHost = computed(() => settingsStore.assetsHost)

const isLoading = ref(true)

// 每分钟刷新一次，用于倒计时与“今天/明天”判断
const now = ref(Date.now())
let nowTimer: ReturnType<typeof setInterval> | undefined

// 最新公告：官方常在开始前几分钟放出，跟着每分钟的计时一起刷新
const notices = ref<InformationItem[] | null>(null)
const noticesFailed = ref(false)
const HOME_NOTICE_COUNT = 7
// 官方提前放出、还没到开始时间的公告跟其他未公开内容一样，没开剧透时不显示
const homeNotices = computed(() => (notices.value ?? [])
  .filter(item => item.type !== 'content' && !item.goneAt && !(item.endAt && item.endAt < now.value))
  .filter(item => settingsStore.showSpoilers || !isInformationSpoiler(item, now.value))
  .slice(0, HOME_NOTICE_COUNT))

async function loadNotices(force = false) {
  try {
    notices.value = (await loadInformationIndex(force)).items
    noticesFailed.value = false
  } catch {
    if (!notices.value) noticesFailed.value = true
  }
}

import type { Gacha } from '@/types/gacha'
import { cardImageVariant } from '@/utils/card'
import ZhText from '@/components/ZhText.vue'
import { SCHEDULE_ZH } from '@/composables/useResourceZh'
import { getEventBackgroundUrl, getEventLogoUrl } from '@/utils/event'

const events = ref<EventData[]>([])
const musics = ref<MusicData[]>([])
const gachas = ref<Gacha[]>([])
interface VirtualLiveSummary {
  id: number
  name: string
  startAt: number
}

interface LoginBonusSummary {
  id: number
  name: string
  startAt: number
  endAt: number
}

type ScheduleCategory = 'event' | 'gacha' | 'music' | 'virtual_live' | 'login_bonus'

interface ScheduleItem {
  key: string
  category: ScheduleCategory
  timestamp: number
  title: string
  subtitle: string
  route: string
}

const virtualLives = ref<VirtualLiveSummary[]>([])
const loginBonuses = ref<LoginBonusSummary[]>([])

const scheduleMeta: Record<ScheduleCategory, { label: string; badge: string; dot: string }> = {
  event: { label: '活动', badge: 'badge-primary', dot: 'bg-primary' },
  gacha: { label: '卡池', badge: 'badge-secondary', dot: 'bg-secondary' },
  music: { label: '歌曲', badge: 'badge-info', dot: 'bg-info' },
  virtual_live: { label: 'Live', badge: 'badge-warning', dot: 'bg-warning' },
  login_bonus: { label: '登录', badge: 'badge-accent', dot: 'bg-accent' },
}

// 活动类型映射
const eventTypeMap: Record<string, { label: string; color: string }> = {
  marathon: { label: '马拉松', color: 'badge-primary' },
  cheerful_carnival: { label: '5v5', color: 'badge-secondary' },
  world_bloom: { label: 'World Link', color: 'badge-accent' },
}

// 当前活动（主页严格不显示未开始的活动）
type CurrentEventType = EventData & { status: string; statusLabel: string }
const currentEvent = computed<CurrentEventType | null>(() => {
  const nowMs = now.value

  // 1. 查找正在进行的活动
  const ongoing = events.value.find(e => nowMs >= e.startAt && nowMs <= e.aggregateAt)
  if (ongoing) {
    return { ...ongoing, status: 'ongoing', statusLabel: '正在进行' } as CurrentEventType
  }
  
  // 2. 查找最近已经开始过的活动（已结束）
  const startedEvents = events.value.filter(e => nowMs >= e.startAt)
  if (startedEvents.length === 0) return null
  
  // 取最近结束的活动
  const latest = startedEvents[0]
  return { ...latest, status: 'ended', statusLabel: '已结束' } as CurrentEventType
})

const HOME_MUSIC_COUNT = 6

// 与样式里的 lg 断点一致：桌面端新曲是封面格子，手机端是列表
const wideQuery = typeof window === 'undefined' ? null : window.matchMedia('(min-width: 1024px)')
const isWide = ref(wideQuery?.matches ?? false)
function onWideChange(event: MediaQueryListEvent) {
  isWide.value = event.matches
}

// 最近新曲（前 6 首，主页严格不显示未发布的歌曲）
const recentMusics = computed(() => {
  const list = musics.value.filter(m => m.publishedAt <= now.value)
  
  // 按发布时间倒序，如果相同按 ID 倒序
  list.sort((a, b) => {
    if (b.publishedAt !== a.publishedAt) {
      return b.publishedAt - a.publishedAt
    }
    return b.id - a.id
  })
  
  return list.slice(0, HOME_MUSIC_COUNT)
})

// 正在进行中的限时卡池：常驻卡池（剩余一年以上）不在首页展示，按结束时间先后排序
const ongoingGachas = computed(() => {
  const permanentThreshold = now.value + 365 * 24 * 60 * 60 * 1000
  return gachas.value
    .filter(g => now.value >= g.startAt && now.value <= g.endAt && g.endAt < permanentThreshold)
    .sort((a, b) => a.endAt - b.endAt || b.startAt - a.startAt)
})

// 活动主视觉加载失败（没有背景图的测试活动等）时退回纯色横幅
const eventArtFailed = ref(false)
const eventLogoFailed = ref(false)

const GACHA_PREVIEW_COUNT = 6
const showAllGachas = ref(false)
const visibleGachas = computed(() => showAllGachas.value ? ongoingGachas.value : ongoingGachas.value.slice(0, GACHA_PREVIEW_COUNT))

const allScheduleItems = computed<ScheduleItem[]>(() => {
  const rows: ScheduleItem[] = []
  for (const event of events.value) {
    rows.push({ key: `event-start-${event.id}`, category: 'event', timestamp: event.startAt, title: event.name, subtitle: '活动开始', route: `/events/${event.id}` })
    rows.push({ key: `event-end-${event.id}`, category: 'event', timestamp: event.aggregateAt, title: event.name, subtitle: '活动结算', route: `/events/${event.id}` })
  }
  for (const gacha of gachas.value) {
    rows.push({ key: `gacha-start-${gacha.id}`, category: 'gacha', timestamp: gacha.startAt, title: gacha.name, subtitle: '卡池开放', route: `/gachas/${gacha.id}` })
    rows.push({ key: `gacha-end-${gacha.id}`, category: 'gacha', timestamp: gacha.endAt, title: gacha.name, subtitle: '卡池结束', route: `/gachas/${gacha.id}` })
  }
  for (const music of musics.value) {
    rows.push({ key: `music-${music.id}`, category: 'music', timestamp: music.publishedAt, title: music.title, subtitle: '歌曲发布', route: `/musics/${music.id}` })
  }
  for (const live of virtualLives.value) {
    rows.push({ key: `live-${live.id}`, category: 'virtual_live', timestamp: live.startAt, title: live.name, subtitle: 'Virtual Live 开始', route: `/vlives/${live.id}` })
  }
  for (const campaign of loginBonuses.value) {
    rows.push({ key: `login-start-${campaign.id}`, category: 'login_bonus', timestamp: campaign.startAt, title: campaign.name, subtitle: '登录活动开始', route: '/calendar' })
    rows.push({ key: `login-end-${campaign.id}`, category: 'login_bonus', timestamp: campaign.endAt, title: campaign.name, subtitle: '登录活动结束', route: '/calendar' })
  }
  return rows.filter(row => Number.isFinite(row.timestamp) && row.timestamp > 0)
})

const upcomingScheduleItems = computed(() => {
  const horizon = now.value + 90 * 24 * 60 * 60 * 1000
  return allScheduleItems.value
    .filter(row => row.timestamp > now.value && row.timestamp <= horizon)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(0, 8)
})

const recentScheduleItems = computed(() => {
  return allScheduleItems.value
    .filter(row => row.timestamp <= now.value)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 8)
})

const isShowingUpcomingSchedule = computed(() => settingsStore.showSpoilers && upcomingScheduleItems.value.length > 0)
const homeScheduleItems = computed(() => isShowingUpcomingSchedule.value ? upcomingScheduleItems.value : recentScheduleItems.value)
const scheduleTitle = computed(() => isShowingUpcomingSchedule.value ? '接下来' : '最近动态')

const DAY_MS = 24 * 60 * 60 * 1000

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function scheduleDay(timestamp: number): string {
  const diffDays = Math.round((startOfDay(timestamp) - startOfDay(now.value)) / DAY_MS)
  if (diffDays === 0) return '今天'
  if (diffDays === 1) return '明天'
  if (diffDays === -1) return '昨天'
  return new Date(timestamp).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

function scheduleClock(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function durationText(ms: number): string {
  if (ms <= 0) return '已结束'
  const days = Math.floor(ms / DAY_MS)
  const hours = Math.floor((ms % DAY_MS) / (60 * 60 * 1000))
  const minutes = Math.floor((ms % (60 * 60 * 1000)) / 60000)
  if (days > 0) return `${days} 天 ${hours} 小时`
  if (hours > 0) return `${hours} 小时 ${minutes} 分`
  return `${Math.max(minutes, 1)} 分钟`
}

const eventProgress = computed(() => {
  const event = currentEvent.value
  if (!event || event.status !== 'ongoing') return 0
  const total = event.aggregateAt - event.startAt
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, ((now.value - event.startAt) / total) * 100))
})

const greeting = computed(() => {
  const hour = new Date(now.value).getHours()
  if (hour < 5) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 13) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const todayLabel = computed(() => new Date(now.value).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }))

// 格式化日期
function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}


// 用户账号信息
const currentUserProfile = computed(() => {
  const userId = accountStore.currentUserId
  if (!userId) {
    if (accountStore.accounts.length > 0) {
      return accountStore.accounts[0]
    }
    return null
  }
  return accountStore.accounts.find(a => a.userId === userId) || null
})

const currentUserSuite = computed(() => {
  if (!currentUserProfile.value) return null
  return accountStore.getSuiteCache(currentUserProfile.value.userId)
})

const leaderCard = computed(() => {
  // 优先尝试从 profileData 读取 (更准确)
  if (currentUserProfileData.value?.userDeck?.member1 && currentUserProfileData.value?.userCards) {
    const cardId = currentUserProfileData.value.userDeck.member1
    const userCardInfo = currentUserProfileData.value.userCards.find((c: any) => c.cardId === cardId)
    // 根据特殊训练状态判断是否觉醒
    const isTrained = userCardInfo?.specialTrainingStatus === 'done' || userCardInfo?.defaultImage === 'training'
    
    const masterCard = masterStore.cache['cards']?.find((c: any) => c.id === cardId)
    if (masterCard && userCardInfo) {
      return {
        ...masterCard,
        userCardInfo: {
          ...userCardInfo,
          defaultImage: isTrained ? 'training' : 'normal'
        }
      }
    }
  }

  // 后备从 suiteCache 读取
  if (!currentUserSuite.value?.userDecks || !currentUserSuite.value?.userCards) return null
  const mainDeck = currentUserSuite.value.userDecks[0]
  if (!mainDeck?.member1) return null
  
  const userCardInfo = currentUserSuite.value.userCards.find((c: any) => c.cardId === mainDeck.member1)
  if (!userCardInfo) return null
  
  // Need to find master store card info
  const masterCard = masterStore.cache['cards']?.find((c: any) => c.id === mainDeck.member1)
  
  return {
    ...masterCard,
    userCardInfo
  }
})

const currentUserProfileData = computed(() => {
  if (!currentUserProfile.value) return null
  return accountStore.getProfileCache(currentUserProfile.value.userId)
})

onUnmounted(() => {
  if (nowTimer) clearInterval(nowTimer)
  wideQuery?.removeEventListener('change', onWideChange)
})

onMounted(async () => {
  wideQuery?.addEventListener('change', onWideChange)
  nowTimer = setInterval(() => {
    now.value = Date.now()
    if (document.visibilityState === 'visible') void loadNotices(true)
  }, 60_000)
  void loadNotices()
  try {
    masterStore.checkVersionInBackground()

    // 优先使用本地 master 缓存；version 在后台校验，变化时会触发当前页重新挂载。
    const [eventsData, musicsData, gachasData, , virtualLiveData, loginBonusData] = await Promise.all([
      masterStore.getMaster<EventData>('events'),
      masterStore.getMaster<MusicData>('musics'),
      masterStore.getMaster<Gacha>('gachas'),
      masterStore.getMaster<any>('cards'),
      masterStore.getMaster<VirtualLiveSummary>('virtualLives'),
      masterStore.getMaster<LoginBonusSummary>('limitedLoginBonuses'),
    ])
    
    // 设置数据 (events 需要倒序)
    events.value = eventsData.sort((a, b) => b.id - a.id)
    musics.value = musicsData
    gachas.value = gachasData
    virtualLives.value = virtualLiveData
    loginBonuses.value = loginBonusData
  } catch (e) {
    console.error('加载首页数据失败:', e)
  } finally {
    isLoading.value = false
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- 问候 + 账号 -->
    <header class="flex items-center justify-between gap-4">
      <div class="min-w-0">
        <h1 class="truncate text-2xl font-bold">
          {{ greeting }}<template v-if="currentUserProfile">，{{ currentUserProfile.name }}</template>
        </h1>
        <p class="mt-0.5 text-sm text-base-content/55">{{ todayLabel }}</p>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <ThemeMenu />
        <RouterLink
          v-if="currentUserProfile"
          to="/profile"
          class="flex shrink-0 items-center gap-2.5 rounded-full border border-base-300 bg-base-100 py-1 pl-1 pr-3 transition-colors hover:border-primary/50"
          title="查看个人信息"
        >
          <span class="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-base-300">
            <AssetImage
              v-if="leaderCard"
              :src="displayImageUrl(`${assetsHost}/startapp/thumbnail/chara/${leaderCard.assetbundleName}_${cardImageVariant(leaderCard, leaderCard.userCardInfo.defaultImage === 'training')}.png`)"
              :alt="currentUserProfile.name"
              class="h-full w-full object-cover"
            />
            <User v-else class="m-2 h-5 w-5 text-base-content/40" />
          </span>
          <span class="hidden text-sm sm:block">
            <span class="text-base-content/55">等级</span>
            <span class="ml-1 font-semibold">{{ currentUserProfileData?.user?.rank || currentUserSuite?.user?.rank || '—' }}</span>
          </span>
        </RouterLink>
        <RouterLink v-else to="/profile" class="btn btn-primary btn-soft h-11 shrink-0 rounded-full px-4">
          <User class="h-4 w-4" /> 绑定账号
        </RouterLink>
      </div>
    </header>

    <!-- 全站搜索：点开之后才加载搜索用的数据 -->
    <button type="button" class="home-search" @click="globalSearch.open()">
      <Search class="h-5 w-5 shrink-0 text-primary" />
      <span class="min-w-0 flex-1 truncate text-left">搜索歌曲、卡片、活动、角色、页面</span>
      <span class="kbd-hint hidden sm:inline-flex">{{ globalSearch.shortcutLabel }}</span>
    </button>

    <!-- 手机端常用入口（桌面端由侧边栏提供） -->
    <nav class="grid grid-cols-4 gap-2 lg:hidden" aria-label="常用入口">
      <RouterLink
        v-for="entry in [
          { to: '/musics', label: '歌曲', icon: Music },
          { to: '/cards', label: '卡片', icon: Image },
          { to: '/events', label: '活动', icon: Calendar },
          { to: '/gachas', label: '卡池', icon: Gift },
          { to: '/ranking', label: '榜线', icon: BarChart3 },
          { to: '/calendar', label: '日历', icon: CalendarDays },
          { to: '/deck-recommend', label: '组队', icon: Zap },
          currentUserProfile ? { to: '/profile', label: '我的', icon: User } : { to: '/stories', label: '剧情', icon: BookOpen },
        ]"
        :key="entry.to"
        :to="entry.to"
        class="flex flex-col items-center gap-1 rounded-box border border-base-300 bg-base-100 py-2.5 text-xs active:bg-base-200"
      >
        <component :is="entry.icon" class="h-5 w-5 text-primary" />
        {{ entry.label }}
      </RouterLink>
    </nav>

    <!-- 手机端两栏拆开成一列；桌面端左栏放图，右栏放列表 -->
    <div class="home-grid">
      <div class="home-col lg:col-span-2">
        <!-- 当前活动 -->
        <section aria-labelledby="home-event-title">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 id="home-event-title" class="section-title">
              {{ currentEvent?.status === 'ongoing' ? '正在进行的活动' : '最近的活动' }}
            </h2>
            <RouterLink to="/events" class="text-sm text-base-content/55 hover:text-primary">全部活动</RouterLink>
          </div>

          <div v-if="isLoading" class="skeleton h-64 w-full rounded-box"></div>
          <!-- 活动主视觉：整块可以点进详情，按钮单独可点 -->
          <article v-else-if="currentEvent" class="kv home-event" :class="{ 'kv--plain': eventArtFailed }">
            <img
              v-if="!eventArtFailed"
              :key="currentEvent.assetbundleName"
              :src="getEventBackgroundUrl(currentEvent, assetsHost)"
              alt=""
              class="kv__art"
              crossorigin="anonymous"
              @error="eventArtFailed = true"
            />
            <RouterLink :to="`/events/${currentEvent.id}`" class="absolute inset-0" :aria-label="currentEvent.name"></RouterLink>
            <div class="kv__body pointer-events-none relative">
              <img
                v-if="!eventLogoFailed"
                :src="getEventLogoUrl(currentEvent, assetsHost)"
                :alt="currentEvent.name"
                class="kv__logo"
                crossorigin="anonymous"
                @error="eventLogoFailed = true"
              />
              <h3 class="kv__title home-event__title">
                <ZhText :text="currentEvent.name" table="events" path="name" sub-class="text-sm font-medium" />
              </h3>
              <div class="kv__meta">
                <span v-if="currentEvent.status === 'ongoing'" class="kv-chip kv-chip--live">
                  <Clock class="h-3.5 w-3.5" /> 剩 {{ durationText(currentEvent.aggregateAt - now) }}
                </span>
                <span v-else class="kv-chip">已结束</span>
                <span class="kv-chip">{{ eventTypeMap[currentEvent.eventType]?.label || currentEvent.eventType }}</span>
                <span class="kv-chip font-normal">{{ formatDate(currentEvent.startAt) }} – {{ formatDate(currentEvent.aggregateAt) }}</span>
              </div>
              <div class="pointer-events-auto flex flex-wrap gap-2 pt-0.5">
                <RouterLink v-if="currentEvent.status === 'ongoing'" to="/ranking" class="kv-chip kv-chip--solid">
                  <BarChart3 class="h-4 w-4" /> 实时榜线
                </RouterLink>
                <RouterLink :to="`/events/${currentEvent.id}`" class="kv-chip">
                  活动详情 <ChevronRight class="h-4 w-4" />
                </RouterLink>
              </div>
            </div>
            <div
              v-if="currentEvent.status === 'ongoing'"
              class="kv__progress"
              role="progressbar"
              :aria-valuenow="Math.round(eventProgress)"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`活动进度 ${Math.round(eventProgress)}%`"
            >
              <i :style="{ width: `${eventProgress}%` }"></i>
            </div>
          </article>
          <p v-else class="rounded-box border border-dashed border-base-300 py-10 text-center text-sm text-base-content/55">暂时没有活动数据</p>
        </section>

        <!-- 新曲：桌面端是一排封面，跟活动图、卡池图同一栏；手机端是带作者和日期的列表 -->
        <section aria-labelledby="home-music-title">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 id="home-music-title" class="section-title">最新歌曲</h2>
            <RouterLink to="/musics" class="text-sm text-base-content/55 hover:text-primary">全部歌曲</RouterLink>
          </div>
          <div v-if="isLoading" class="home-songs">
            <div v-for="i in HOME_MUSIC_COUNT" :key="i" class="home-song-skeleton skeleton"></div>
          </div>
          <ul v-else class="home-songs">
            <li v-for="music in recentMusics" :key="music.id">
              <RouterLink :to="`/musics/${music.id}`" class="home-song group">
                <AssetImage
                  :src="displayImageUrl(`${assetsHost}/startapp/music/jacket/${music.assetbundleName}/${music.assetbundleName}.png`)"
                  :alt="music.title"
                  class="home-song__jacket"
                />
                <span class="home-song__text">
                  <!-- 封面格子比较窄，译名另起一行，不跟原名挤在同一行里被截掉 -->
                  <span class="home-song__name block truncate text-sm font-medium group-hover:text-primary" :title="music.title"><ZhText :text="music.title" table="musics" path="title" :layout="isWide ? 'stack' : 'inline'" main-class="truncate" sub-class="truncate" /></span>
                  <span class="block truncate text-xs text-base-content/50">{{ music.composer }}</span>
                </span>
                <span class="home-song__date">{{ scheduleDay(music.publishedAt) }}</span>
              </RouterLink>
            </li>
          </ul>
        </section>

        <!-- 进行中的卡池 -->
        <section v-if="isLoading || ongoingGachas.length" aria-labelledby="home-gacha-title">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 id="home-gacha-title" class="section-title">
              限时卡池 <span v-if="!isLoading" class="font-normal text-base-content/45">{{ ongoingGachas.length }}</span>
            </h2>
            <RouterLink to="/gachas" class="text-sm text-base-content/55 hover:text-primary">全部卡池</RouterLink>
          </div>
          <div v-if="isLoading" class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div v-for="i in 3" :key="i" class="skeleton aspect-[122/72] rounded-box"></div>
          </div>
          <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RouterLink
              v-for="gacha in visibleGachas"
              :key="gacha.id"
              :to="`/gachas/${gacha.id}`"
              class="group flex min-w-0 flex-col overflow-hidden rounded-box border border-base-300 bg-base-100 transition-colors hover:border-primary/50"
            >
              <GachaBanner :gacha="gacha" :assets-host="assetsHost" />
              <span class="border-t border-base-300 px-2.5 py-1.5">
                <span class="block truncate text-xs font-medium group-hover:text-primary" :title="gacha.name"><ZhText :text="gacha.name" table="gachas" path="name" sub-class="font-normal" /></span>
                <span class="block text-xs text-base-content/50">剩 {{ durationText(gacha.endAt - now) }}</span>
              </span>
            </RouterLink>
          </div>
          <button
            v-if="!isLoading && ongoingGachas.length > GACHA_PREVIEW_COUNT"
            type="button"
            class="btn btn-ghost btn-sm mt-2 w-full border-base-300"
            @click="showAllGachas = !showAllGachas"
          >
            {{ showAllGachas ? '收起' : `显示其余 ${ongoingGachas.length - GACHA_PREVIEW_COUNT} 个` }}
          </button>
        </section>
      </div>

      <aside class="home-col">
        <!-- 最新公告：加载失败时整块不显示，不打扰首页 -->
        <section v-if="!noticesFailed" aria-labelledby="home-notice-title">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 id="home-notice-title" class="section-title">最新公告</h2>
            <RouterLink to="/information" class="text-sm text-base-content/55 hover:text-primary">全部公告</RouterLink>
          </div>
          <div v-if="!notices" class="space-y-2">
            <div v-for="i in 4" :key="i" class="skeleton h-14 rounded-lg"></div>
          </div>
          <ul v-else-if="homeNotices.length" class="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-100">
            <li v-for="item in homeNotices" :key="item.id">
              <component
                :is="item.key && item.page ? 'RouterLink' : 'div'"
                :to="item.key && item.page ? `/information/${item.key}` : undefined"
                class="group block px-3 py-2.5 hover:bg-base-200/60"
              >
                <span class="flex flex-wrap items-center gap-1.5 text-xs">
                  <InformationBadges :tag="item.tag" :status="informationStatus(item, now)" />
                  <span class="text-base-content/50" :title="new Date(item.startAt).toLocaleString('zh-CN')">{{ relativeInformationTime(item.startAt, now) }}</span>
                </span>
                <span class="mt-1 line-clamp-2 block text-sm leading-snug group-hover:text-primary" :title="item.title">{{ item.titleZh || item.title }}</span>
              </component>
            </li>
          </ul>
          <p v-else class="rounded-box border border-dashed border-base-300 py-8 text-center text-sm text-base-content/55">暂时没有公告</p>
        </section>

        <!-- 日程 -->
        <section aria-labelledby="home-schedule-title">
          <div class="mb-2.5 flex items-center justify-between">
            <h2 id="home-schedule-title" class="section-title">{{ scheduleTitle }}</h2>
            <RouterLink to="/calendar" class="text-sm text-base-content/55 hover:text-primary">日历</RouterLink>
          </div>
          <div v-if="isLoading" class="space-y-2">
            <div v-for="i in 5" :key="i" class="skeleton h-12 rounded-lg"></div>
          </div>
          <ol v-else-if="homeScheduleItems.length" class="divide-y divide-base-300 overflow-hidden rounded-box border border-base-300 bg-base-100">
            <li v-for="item in homeScheduleItems" :key="item.key">
              <RouterLink :to="item.route" class="flex items-center gap-3 px-3 py-2.5 hover:bg-base-200/60">
                <span class="w-11 shrink-0 text-right leading-tight">
                  <span class="block text-xs font-medium">{{ scheduleDay(item.timestamp) }}</span>
                  <span class="block text-xs tabular-nums text-base-content/50">{{ scheduleClock(item.timestamp) }}</span>
                </span>
                <span class="h-8 w-0.5 shrink-0 rounded-full" :class="scheduleMeta[item.category].dot"></span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm" :title="item.title"><ZhText :text="item.title" v-bind="SCHEDULE_ZH[item.category] || {}" layout="inline" /></span>
                  <span class="block text-xs text-base-content/50">{{ item.subtitle }}</span>
                </span>
              </RouterLink>
            </li>
          </ol>
          <p v-else class="rounded-box border border-dashed border-base-300 py-8 text-center text-sm text-base-content/55">没有可显示的日程</p>
          <p v-if="!isLoading && !settingsStore.showSpoilers" class="mt-2 text-xs text-base-content/45">
            未来日程已隐藏，可在<RouterLink to="/settings" class="link">设置</RouterLink>中开启剧透显示。
          </p>
        </section>
      </aside>
    </div>

    <ChartRatingPromo />
    <StoryPlayerPromo />

    <!-- 友站 -->
    <footer class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-base-300 pt-4 text-sm text-base-content/55">
      <span>友站</span>
      <a href="https://pjsk.moe" target="_blank" rel="noopener noreferrer" class="hover:text-primary" title="多功能 PJSK Viewer">MoeSekai</a>
      <a href="https://haruki.seiunx.com" target="_blank" rel="noopener noreferrer" class="hover:text-primary" title="上传游戏数据">Haruki 工具箱</a>
      <a href="https://3-3.dev" target="_blank" rel="noopener noreferrer" class="hover:text-primary" title="在线组卡 / 活动预测">33 Kit</a>
    </footer>
  </div>
</template>

<style scoped>
/* 手机端：两栏不单独成块，所有区块排成一列 */
.home-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
}

.home-col {
  display: contents;
}

.home-col > * {
  min-width: 0;
}

@media (min-width: 1024px) {
  .home-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .home-col {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    min-width: 0;
  }
}

/* 新曲：手机端是列表 */
.home-songs {
  overflow: hidden;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-box);
  background-color: var(--color-base-100);
}

.home-songs > * + * {
  border-top: 1px solid var(--color-base-300);
}

.home-songs > :nth-child(n + 6) {
  display: none;
}

.home-song {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
}

.home-song:hover {
  background-color: color-mix(in oklab, var(--color-base-200) 60%, transparent);
}

.home-song :deep(.home-song__jacket) {
  flex: none;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.375rem;
  object-fit: cover;
}

.home-song__text {
  flex: 1;
  min-width: 0;
}

.home-song__date {
  flex: none;
  color: color-mix(in oklab, var(--color-base-content) 45%, transparent);
  font-size: 0.75rem;
}

.home-song-skeleton {
  height: 3.75rem;
  border-radius: 0;
}

/* 桌面端：一排封面（窄一些的屏幕排成两行） */
@media (min-width: 1024px) {
  .home-songs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background-color: transparent;
  }

  .home-songs > * + * {
    border-top: 0;
  }

  .home-songs > :nth-child(n + 6) {
    display: block;
  }

  .home-song {
    position: relative;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--color-base-300);
    border-radius: var(--radius-box);
    background-color: var(--color-base-100);
    transition: border-color 0.15s ease;
  }

  .home-song:hover {
    border-color: color-mix(in oklab, var(--color-primary) 50%, var(--color-base-300));
    background-color: var(--color-base-100);
  }

  .home-song :deep(.home-song__jacket) {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    border-radius: 0;
  }

  .home-song__text {
    padding: 0.375rem 0.625rem 0.5rem;
    border-top: 1px solid var(--color-base-300);
  }
  .home-song__name {
    height: 2.5rem;
    overflow: hidden;
  }

  .home-song__date {
    position: absolute;
    top: 0.375rem;
    right: 0.375rem;
    padding: 0.0625rem 0.4rem;
    border-radius: 999px;
    background-color: rgb(0 0 0 / 0.55);
    color: #fff;
    font-size: 0.6875rem;
    font-weight: 600;
  }

  .home-song-skeleton {
    height: auto;
    aspect-ratio: 1 / 1.3;
    border-radius: var(--radius-box);
  }
}

@media (min-width: 1280px) {
  .home-songs {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

@media (min-width: 768px) {
  .home-event {
    min-height: clamp(15rem, 21vw, 18rem);
  }
}

.home-event__title {
  font-size: 1.25rem;
}

@media (min-width: 768px) {
  .home-event__title {
    font-size: 1.5rem;
  }
}

.home-search {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  height: 3rem;
  padding: 0 0.875rem 0 1rem;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-box);
  background-color: var(--color-base-100);
  box-shadow: var(--shadow-panel);
  color: color-mix(in oklab, var(--color-base-content) 50%, transparent);
  font-size: 0.9375rem;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.home-search:hover {
  border-color: color-mix(in oklab, var(--color-primary) 55%, var(--color-base-300));
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-primary) 12%, transparent);
}
</style>
