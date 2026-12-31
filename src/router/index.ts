import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { shallowRef } from 'vue'
import { restoreMusicList } from '@/utils/musicTrail'
import { trackPageview } from '@/utils/analytics'

const ROUTE_LOADING_DELAY_MS = 150

export const isRouteLoading = shallowRef(false)

let activeNavigationId = 0
let loadingTimer: ReturnType<typeof setTimeout> | undefined
const navigationIds = new WeakMap<object, number>()

function beginRouteLoading(to: object) {
    const navigationId = ++activeNavigationId
    navigationIds.set(to, navigationId)

    if (loadingTimer) clearTimeout(loadingTimer)
    loadingTimer = setTimeout(() => {
        if (navigationId === activeNavigationId) {
            isRouteLoading.value = true
        }
    }, ROUTE_LOADING_DELAY_MS)
}

function finishRouteLoading(to: object) {
    if (navigationIds.get(to) !== activeNavigationId) return

    if (loadingTimer) {
        clearTimeout(loadingTimer)
        loadingTimer = undefined
    }
    isRouteLoading.value = false
}

const SCROLL_RESTORE_TIMEOUT_MS = 2000

function waitForScrollableHeight(top: number, cards = false): Promise<void> {
    return new Promise((resolve) => {
        let waited = 0
        let last = performance.now()
        const check = () => {
            // 在后台不画帧（更新可能在后台刷新页面）：那段时间不算，回来后仍等内容出来
            const now = performance.now()
            waited += Math.min(now - last, 100)
            last = now
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight
            const ready = cards ? !!document.querySelector('[data-cards-loaded]') : maxScroll >= top
            if (ready || waited > SCROLL_RESTORE_TIMEOUT_MS) {
                resolve()
            } else {
                requestAnimationFrame(check)
            }
        }
        check()
    })
}

const routes: RouteRecordRaw[] = [
    {
        path: '/',
        name: 'Home',
        component: () => import('@/views/HomeView.vue'),
        meta: { title: '首页', spoilerList: true },
    },
    {
        path: '/information',
        name: 'Information',
        component: () => import('@/views/InformationView.vue'),
        meta: { title: '游戏公告', spoilerList: true },
    },
    {
        path: '/information/:key',
        name: 'InformationDetail',
        component: () => import('@/views/InformationDetailView.vue'),
        meta: { title: '公告详情' },
    },
    {
        path: '/musics',
        name: 'Musics',
        component: () => import('@/views/MusicsView.vue'),
        meta: { title: '歌曲', spoilerList: true },
    },
    {
        path: '/musics/search',
        name: 'MusicSearch',
        component: () => import('@/views/MusicsView.vue'),
        meta: { title: '搜索歌曲', spoilerList: true },
    },
    {
        path: '/musics/:id',
        name: 'MusicDetail',
        component: () => import('@/views/MusicDetailView.vue'),
        meta: { title: '歌曲详情' },
    },
    {
        path: '/cards',
        name: 'Cards',
        component: () => import('@/views/CardsView.vue'),
        meta: { title: '卡片', spoilerList: true },
    },
    {
        path: '/cards/:id',
        name: 'CardDetail',
        component: () => import('@/views/CardDetailView.vue'),
        meta: { title: '卡片详情' },
    },
    {
        path: '/chart-rating',
        name: 'ChartRating',
        component: () => import('@/views/ChartRatingView.vue'),
        meta: { title: '谱面定数', spoilerList: true },
    },
    {
        path: '/stamps',
        name: 'Stamps',
        component: () => import('@/views/StampsView.vue'),
        meta: { title: '表情贴图图鉴', spoilerList: true },
    },
    {
        path: '/characters',
        name: 'Characters',
        component: () => import('@/views/CharactersView.vue'),
        meta: { title: '角色图鉴', spoilerList: true },
    },
    {
        path: '/characters/:id',
        name: 'CharacterDetail',
        component: () => import('@/views/CharactersView.vue'),
        meta: { title: '角色资料' },
    },
    {
        path: '/honors',
        name: 'Honors',
        component: () => import('@/views/HonorsView.vue'),
        meta: { title: '称号图鉴' },
    },
    {
        path: '/stories',
        name: 'Stories',
        component: () => import('@/views/StoriesView.vue'),
        meta: { title: '剧情档案', spoilerList: true },
    },
    {
        path: '/area-items',
        name: 'AreaItems',
        component: () => import('@/views/AreaItemsView.vue'),
        meta: { title: '区域道具' },
    },
    {
        path: '/account-records',
        name: 'AccountRecords',
        component: () => import('@/views/AccountRecordsView.vue'),
        meta: { title: '账号记录' },
    },
    {
        path: '/items',
        name: 'Items',
        component: () => import('@/views/ItemsView.vue'),
        meta: { title: '物品图鉴' },
    },
    {
        path: '/card-collection',
        name: 'CardCollection',
        component: () => import('@/views/CardCollectionView.vue'),
        meta: { title: '卡片养成进度' },
    },
    {
        path: '/costumes',
        name: 'Costumes',
        component: () => import('@/views/CostumesView.vue'),
        meta: { title: '衣装', spoilerList: true },
    },
    {
        path: '/costumes/custom',
        name: 'CostumeCustom',
        component: () => import('@/views/CostumeCustomView.vue'),
        meta: { title: '衣装自由选择器', spoilerList: true },
    },
    {
        path: '/costumes/card/:cardId',
        name: 'CostumeDetailByCard',
        component: () => import('@/views/CostumeDetailView.vue'),
        meta: { title: '衣装详情' },
    },
    {
        path: '/costumes/:id',
        name: 'CostumeDetail',
        component: () => import('@/views/CostumeDetailView.vue'),
        meta: { title: '衣装详情' },
    },
    {
        path: '/events',
        name: 'Events',
        component: () => import('@/views/EventsView.vue'),
        meta: { title: '活动', spoilerList: true },
    },
    {
        path: '/calendar',
        name: 'GameCalendar',
        component: () => import('@/views/GameCalendarView.vue'),
        meta: { title: '游戏日历', spoilerList: true },
    },
    {
        path: '/vlives',
        name: 'VirtualLives',
        component: () => import('@/views/VirtualLivesView.vue'),
        meta: { title: '虚拟 Live', spoilerList: true },
    },
    {
        path: '/vlives/:id',
        name: 'VirtualLiveDetail',
        component: () => import('@/views/VirtualLiveDetailView.vue'),
        meta: { title: '虚拟 Live 详情' },
    },
    {
        path: '/connect-live',
        name: 'ConnectLives',
        component: () => import('@/views/ConnectLivesView.vue'),
        meta: { title: 'Connect Live', spoilerList: true },
    },
    {
        path: '/connect-live/:id',
        name: 'ConnectLiveDetail',
        component: () => import('@/views/ConnectLiveDetailView.vue'),
        meta: { title: 'Connect Live 详情' },
    },
    {
        path: '/ranking',
        name: 'EventRanking',
        component: () => import('@/views/EventRankingView.vue'),
        meta: { title: '实时榜况' },
    },
    {
        path: '/events/:id',
        name: 'EventDetail',
        component: () => import('@/views/EventDetailView.vue'),
        meta: { title: '活动详情' },
    },
    {
        path: '/sus2img',
        name: 'Sus2Img',
        component: () => import('@/views/Sus2ImgView.vue'),
        meta: { title: '谱面转图片' },
    },
    {
        path: '/custom-score-maker',
        name: 'CustomScoreMaker',
        component: () => import('@/views/CustomScoreMakerView.vue'),
        meta: { title: '谱面Maker' },
    },
    {
        path: '/custom-score-maker/preview-bridge',
        name: 'CustomScorePreviewBridge',
        component: () => import('@/views/CustomScorePreviewBridgeView.vue'),
        meta: { title: '正在生成预览', fullscreen: true },
    },
    {
        path: '/sus2img/preview',
        name: 'Sus2ImgPreview',
        component: () => import('@/views/Sus2ImgPreviewView.vue'),
        meta: { title: '谱面预览', fullscreen: true },
    },
    {
        path: '/changelog',
        name: 'Changelog',
        component: () => import('@/views/ChangelogView.vue'),
        meta: { title: '更新日志' },
    },
    {
        path: '/about',
        name: 'About',
        component: () => import('@/views/AboutView.vue'),
        meta: { title: '关于' },
    },
    {
        path: '/settings',
        name: 'Settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { title: '设置' },
    },

    {
        path: '/gachas',
        name: 'Gachas',
        component: () => import('@/views/GachasView.vue'),
        meta: { title: '卡池', spoilerList: true },
    },
    {
        path: '/gachas/:id',
        name: 'GachaDetail',
        component: () => import('@/views/GachaDetailView.vue'),
        meta: { title: '卡池详情' },
    },
    {
        // 旧链接，与其他列表/详情（/musics/:id、/events/:id…）统一为复数形式
        path: '/gacha/:id',
        redirect: (to) => ({ path: `/gachas/${to.params.id}`, query: to.query, hash: to.hash }),
    },
    {
        path: '/profile',
        name: 'UserProfile',
        component: () => import('@/views/UserProfileView.vue'),
        meta: { title: '个人信息' },
    },
    {
        path: '/mysekai',
        name: 'MySekaiHub',
        component: () => import('@/views/MySekaiHubView.vue'),
        meta: { title: 'MySekai' },
    },
    {
        path: '/never-gonna-give-you-up',
        name: 'MySekaiMap',
        component: () => import('@/views/MySekaiView.vue'),
        meta: { title: 'MySekai 透视' },
    },
    {
        path: '/oauth2/callback/code',
        name: 'OAuthCallback',
        component: () => import('@/views/OAuthCallbackView.vue'),
        meta: { title: 'OAuth 授权回调', fullscreen: true },
    },
    // 兼容旧路由
    {
        path: '/deck-recommend',
        name: 'DeckRecommend',
        component: () => import('@/views/DeckRecommendView.vue'),
        meta: { title: '自动组队' },
    },
    {
        path: '/musics/page/:page',
        redirect: (to) => ({ path: '/musics', query: { page: to.params.page } }),
    },
]

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition && history.state?.songListTrail && /^\/musics(?:\/search)?\/?$/.test(to.path) && /^\/musics\/\d+\/?$/.test(from.path)) {
            return restoreMusicList(savedPosition, () => router.currentRoute.value.fullPath === to.fullPath)
        }
        // 后退/前进：等列表数据渲染出足够高度后再恢复位置，避免被截断回顶部
        if (savedPosition) {
            const cards = to.path === '/cards' && /^\/cards\/\d+\/?$/.test(from.path) && !!history.state?.cardListTrail
            return waitForScrollableHeight(savedPosition.top, cards).then(() => {
                if (!cards || router.currentRoute.value.fullPath !== to.fullPath) return savedPosition
                const card = document.querySelector<HTMLAnchorElement>('[data-card-return]')
                if (!card) return savedPosition
                // The grid may have reflowed while the visitor rotated the phone.
                const top = Math.max(0, Math.min(Number(card.dataset.cardReturn) || 0,
                    window.innerHeight - card.offsetHeight))
                if (document.activeElement === document.body) card.focus({ preventScroll: true })
                return { el: card, top }
            })
        }
        // 同一页面内只改筛选（不换页码）时保持当前位置
        if (to.path === from.path && to.query.page === from.query.page) {
            return false
        }
        return { top: 0 }
    },
})

// 路由守卫：设置页面标题
router.beforeEach((to, _from, next) => {
    beginRouteLoading(to)
    const title = to.meta.title as string
    document.title = title ? `${title} - Uni PJSK Viewer` : 'Uni PJSK Viewer'
    next()
})

router.afterEach((to, _from, failure) => {
    finishRouteLoading(to)
    // Fullscreen routes are popups and callbacks (OAuth, chart previews), not pages people browse.
    if (!failure && !to.meta.fullscreen) trackPageview(to.path)
})

router.onError((_error, to) => {
    finishRouteLoading(to)
})

export default router
