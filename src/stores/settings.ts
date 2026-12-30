import { defineStore } from 'pinia'
import { applyThemeToDocument } from '@/utils/themes'
import { computed, ref, watch } from 'vue'
import { DEFAULT_CN_ASSETS_HOST, getVersion, isCnAssetsEnabled, normalizeCnAssetsHost } from '@/api/version'
import { setMasterSource } from '@/api/masterClient'
import { detectRegion, type Region } from '@/utils/location'
import { useWebAccountStore } from '@/stores/webAccount'

/** 图片、音频等资源和 master、译文、歌词等数据共用这一个源站设置 */
export type AssetsSource = Region
/** 剧透规则版本：修改规则后加一，所有人都要重新同意 */
export const SPOILER_RULES_VERSION = 1
interface SpoilerConsent { rulesVersion: number; acceptedAt: number }

function readSpoilerConsent(): SpoilerConsent | null {
    try {
        const value = JSON.parse(localStorage.getItem('settings_spoilerConsent') || 'null') as SpoilerConsent | null
        return value && value.rulesVersion === SPOILER_RULES_VERSION ? value : null
    } catch {
        return null
    }
}
/** 去登录期间记着是来开剧透的，回来后接着开 */
const SPOILER_RETURN_KEY = 'spoilerReturn'
/** 资料译名显示方式：不显示 / 日文为主附中文 / 中文为主附日文 */
export type TranslationMode = 'off' | 'both' | 'zh-first'
const TRANSLATION_MODES: readonly TranslationMode[] = ['off', 'both', 'zh-first']

// 旧版本保存的是域名（settings_assetsHost），海外源以外都视为选了国内源
function readSavedAssetsSource(): AssetsSource | null {
    const saved = localStorage.getItem('settings_assetsSource')
    if (saved === 'cn' || saved === 'global') {
        return saved
    }

    const legacyHost = localStorage.getItem('settings_assetsHost')
    if (!legacyHost) {
        return null
    }

    const source: AssetsSource = legacyHost === 'https://assets.unipjsk.com' ? 'global' : 'cn'
    localStorage.setItem('settings_assetsSource', source)
    localStorage.removeItem('settings_assetsHost')
    return source
}

export const useSettingsStore = defineStore('settings', () => {
    const ASSETS_HOST_GLOBAL = 'https://assets.unipjsk.com'

    // 状态
    const account = useWebAccountStore()
    // 用户想不想看剧透；能不能看还要看账号，页面一律用 showSpoilers
    const wantsSpoilers = ref(false)
    // 剧透需要先同意规则：同意记录只存在本机
    const spoilerConsent = ref<SpoilerConsent | null>(null)
    const showSpoilers = computed(() => wantsSpoilers.value && account.verified === true && spoilerConsent.value?.rulesVersion === SPOILER_RULES_VERSION)
    /** 没登录或没绑定 QQ 时想开剧透 */
    const spoilerGateOpen = ref(false)
    /** 正在问账号服务能不能开 */
    const spoilerChecking = ref(false)
    let resumeSpoilers = false
    const spoilerRulesOpen = ref(false)
    /** 打开规则弹窗的原因：开启剧透需要确认，或只是查看 */
    const spoilerRulesMode = ref<'enable' | 'view'>('enable')
    /** 旧版本打开了剧透但没有同意记录，这次启动时已关闭，提示一次 */
    const spoilerResetNotice = ref(false)
    // 主题状态: 'light' | 'dark' | 'auto' | 'moe' | 'jirai'
    const theme = ref<string>('auto')

    const translationMode = ref<TranslationMode>('both')
    // 剧情阅读器里的中文台词，阅读器内也可以切换
    const storyTranslation = ref(true)
    // 只显示官方、人工译文，忽略机器翻译
    const hideAiTranslation = ref(false)

    // 默认 vocal 设置: 'sekai' | 'virtual_singer'
    const defaultVocal = ref<string>('sekai')
    // 用户选的是"国内/海外"，国内源的具体域名由 /api/version 的 cnAssetsHost 下发
    const assetsSource = ref<AssetsSource>('global')
    const cnAssetsHost = ref<string>(DEFAULT_CN_ASSETS_HOST)
    const cnAssetsAllowed = ref(false)
    const cnAssetsPolicyLoaded = ref(false)
    const ASSETS_HOST_CN = computed(() => cnAssetsHost.value)
    const assetsHost = computed(() => (
        assetsSource.value === 'cn' && cnAssetsAllowed.value ? cnAssetsHost.value : ASSETS_HOST_GLOBAL
    ))
    const preferredAssetsHost = computed(() => (assetsSource.value === 'cn' ? cnAssetsHost.value : ASSETS_HOST_GLOBAL))

    let cnAssetsPolicyPromise: Promise<void> | null = null

    // 应用主题
    function applyTheme(newTheme: string) {
        applyThemeToDocument(newTheme)
    }

    // 设置主题
    function setTheme(newTheme: string) {
        theme.value = newTheme
        applyTheme(newTheme)
    }

    // 设置默认 vocal
    function setDefaultVocal(vocal: string) {
        defaultVocal.value = vocal
    }

    function setAssetsSource(source: AssetsSource) {
        assetsSource.value = source === 'cn' && cnAssetsAllowed.value ? 'cn' : 'global'
    }

    function setAssetsHost(host: string) {
        setAssetsSource(host === ASSETS_HOST_GLOBAL ? 'global' : 'cn')
    }

    function syncCnAssetsPolicy(): Promise<void> {
        if (cnAssetsPolicyPromise) {
            return cnAssetsPolicyPromise
        }

        cnAssetsPolicyPromise = (async () => {
            try {
                const versionInfo = await getVersion()
                cnAssetsAllowed.value = isCnAssetsEnabled(versionInfo)
                localStorage.setItem('settings_cnAssetsAllowed', cnAssetsAllowed.value ? '1' : '0')
                cnAssetsHost.value = normalizeCnAssetsHost(versionInfo.cnAssetsHost) ?? DEFAULT_CN_ASSETS_HOST
                localStorage.setItem('settings_cnAssetsHost', cnAssetsHost.value)
            } catch (error) {
                console.error('Failed to load asset source policy:', error)
                // 失败（如离线）时保留本地快照，避免把国内源用户踢回海外源导致缓存全部失配
            } finally {
                cnAssetsPolicyLoaded.value = true
                cnAssetsPolicyPromise = null
            }
        })()

        return cnAssetsPolicyPromise
    }

    // 初始化：从 localStorage 恢复状态
    function initialize(): void {
        const saved = localStorage.getItem('settings_showSpoilers')
        spoilerConsent.value = readSpoilerConsent()
        if (saved !== null) {
            wantsSpoilers.value = saved === '1'
        }
        if (wantsSpoilers.value && !spoilerConsent.value) {
            wantsSpoilers.value = false
            try { localStorage.setItem('settings_showSpoilers', '0') } catch { /* 存储不可用 */ }
            spoilerResetNotice.value = true
        }

        localStorage.removeItem('settings_maskSpoilers')
        try {
            resumeSpoilers = sessionStorage.getItem(SPOILER_RETURN_KEY) !== null
            sessionStorage.removeItem(SPOILER_RETURN_KEY)
        } catch { /* 回来后再点一次 */ }

        const savedTheme = localStorage.getItem('settings_theme')
        if (savedTheme) {
            theme.value = savedTheme
            applyTheme(savedTheme)
        } else {
            applyTheme('auto')
        }

        const savedTranslationMode = localStorage.getItem('settings_translationMode') as TranslationMode | null
        if (savedTranslationMode && TRANSLATION_MODES.includes(savedTranslationMode)) {
            translationMode.value = savedTranslationMode
        }
        storyTranslation.value = localStorage.getItem('settings_storyTranslation') !== '0'
        hideAiTranslation.value = localStorage.getItem('settings_hideAiTranslation') === '1'

        const savedDefaultVocal = localStorage.getItem('settings_defaultVocal')
        if (savedDefaultVocal) {
            defaultVocal.value = savedDefaultVocal
        }

        // 恢复上次确认的国内源政策快照，version 返回前先按上次结果放行，
        // 让选国内源的用户启动即用国内域名，不必等 /api/version
        const savedCnAssetsAllowed = localStorage.getItem('settings_cnAssetsAllowed')
        if (savedCnAssetsAllowed !== null) {
            cnAssetsAllowed.value = savedCnAssetsAllowed === '1'
        }
        cnAssetsHost.value = normalizeCnAssetsHost(localStorage.getItem('settings_cnAssetsHost')) ?? DEFAULT_CN_ASSETS_HOST

        // 检测是否为爬虫
        const isCrawler = /bot|googlebot|crawler|spider|robot|crawling|bingbot|yandex|duckduckbot|slurp|baiduspider/i.test(navigator.userAgent || '');

        if (isCrawler) {
            console.log('Crawler detected, forcing global asset host.');
            assetsSource.value = 'global';
            setMasterSource('global')
        } else {
            const savedSource = readSavedAssetsSource()
            if (savedSource) {
                assetsSource.value = savedSource
                setMasterSource(savedSource)
            } else {
                assetsSource.value = 'global'
                // 判断失败时这次先用海外源，不保存，下次打开再判断
                void detectRegion().then((region) => {
                    if (!region || readSavedAssetsSource()) {
                        return
                    }

                    assetsSource.value = region
                    setMasterSource(region)
                    localStorage.setItem('settings_assetsSource', assetsSource.value)
                })
            }
        }

        void syncCnAssetsPolicy()

        // 监听系统主题变化
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
            if (theme.value === 'auto') {
                applyTheme('auto')
            }
        })
    }

    // 切换剧透显示：开启前要登录并绑定 QQ，再同意当前版本的规则
    async function setSpoilers(value: boolean): Promise<void> {
        if (!value) {
            wantsSpoilers.value = false
            return
        }
        if (account.verified !== true) {
            if (spoilerChecking.value) return
            spoilerChecking.value = true
            try {
                await account.refresh(true)
            } finally {
                spoilerChecking.value = false
            }
        }
        spoilerGateOpen.value = account.verified !== true
        if (spoilerGateOpen.value) return
        if (spoilerConsent.value?.rulesVersion === SPOILER_RULES_VERSION) {
            wantsSpoilers.value = true
            return
        }
        spoilerRulesMode.value = 'enable'
        spoilerRulesOpen.value = true
    }

    function toggleSpoilers(): void {
        void setSpoilers(!showSpoilers.value)
    }

    function goThroughSpoilerGate(): void {
        try { sessionStorage.setItem(SPOILER_RETURN_KEY, '1') } catch { /* 回来后再点一次 */ }
        account.login(true)
    }

    function closeSpoilerGate(): void {
        spoilerGateOpen.value = false
    }

    function openSpoilerRules(): void {
        spoilerRulesMode.value = 'view'
        spoilerRulesOpen.value = true
    }

    function acceptSpoilerRules(): void {
        spoilerConsent.value = { rulesVersion: SPOILER_RULES_VERSION, acceptedAt: Date.now() }
        try { localStorage.setItem('settings_spoilerConsent', JSON.stringify(spoilerConsent.value)) } catch { /* 存储不可用 */ }
        spoilerRulesOpen.value = false
        spoilerResetNotice.value = false
        wantsSpoilers.value = true
    }

    function closeSpoilerRules(): void {
        spoilerRulesOpen.value = false
    }

    // 监听变化并保存到 localStorage
    watch(wantsSpoilers, (value) => {
        try { localStorage.setItem('settings_showSpoilers', value ? '1' : '0') } catch { /* 存储不可用 */ }
    })

    // 之前开着的：登录并绑定了 QQ 就保持，确定不是就悄悄关掉；还不知道就问一次，连不上时先不动
    watch(() => [wantsSpoilers.value, account.verified] as const, ([wanted, verified]) => {
        if (verified === null) {
            if (wanted) account.ensure()
            return
        }
        if (!verified) wantsSpoilers.value = false
        else if (resumeSpoilers) void setSpoilers(true)
        resumeSpoilers = false
    })

    watch(theme, (value) => {
        localStorage.setItem('settings_theme', value)
    })

    watch(translationMode, (value) => {
        localStorage.setItem('settings_translationMode', value)
    })

    watch(hideAiTranslation, (value) => {
        localStorage.setItem('settings_hideAiTranslation', value ? '1' : '0')
    })

    watch(storyTranslation, (value) => {
        localStorage.setItem('settings_storyTranslation', value ? '1' : '0')
    })

    watch(defaultVocal, (value) => {
        localStorage.setItem('settings_defaultVocal', value)
    })

    watch(assetsSource, (value) => {
        localStorage.setItem('settings_assetsSource', value)
        setMasterSource(value)
    })

    return {
        ASSETS_HOST_CN,
        ASSETS_HOST_GLOBAL,
        showSpoilers,
        theme,
        defaultVocal,
        translationMode,
        storyTranslation,
        hideAiTranslation,
        preferredAssetsHost,
        assetsSource,
        assetsHost,
        cnAssetsHost,
        cnAssetsAllowed,
        cnAssetsPolicyLoaded,
        initialize,
        toggleSpoilers,
        setSpoilers,
        spoilerGateOpen,
        spoilerChecking,
        goThroughSpoilerGate,
        closeSpoilerGate,
        spoilerConsent,
        spoilerRulesOpen,
        spoilerRulesMode,
        spoilerResetNotice,
        openSpoilerRules,
        acceptSpoilerRules,
        closeSpoilerRules,
        setTheme,
        setDefaultVocal,
        setAssetsHost,
        setAssetsSource,
        syncCnAssetsPolicy,
    }
})
