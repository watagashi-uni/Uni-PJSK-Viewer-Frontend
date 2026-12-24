/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/vue" />

declare const __BUILD_DATE__: string

interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string
    readonly VITE_CHART_PREVIEW_URL?: string
    readonly VITE_CUSTOM_SCORE_3D_PREVIEW_URL?: string
    readonly VITE_TOOLBOX_OAUTH_BASE_URL?: string
    readonly VITE_TOOLBOX_OAUTH_CLIENT_ID?: string
    readonly VITE_PROFILE_API_BASE_URL?: string
    readonly VITE_SUITE_API_BASE_URL?: string
    readonly VITE_MV3D_PLAYER_URL?: string
    readonly VITE_ACCOUNT_ORIGIN?: string
    readonly VITE_UMAMI_ENABLED?: string
    readonly VITE_UMAMI_HOST_URL?: string
    readonly VITE_UMAMI_WEBSITE_ID?: string
    readonly VITE_UMAMI_DOMAINS?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}

interface Window {
    __markPwaAppStarted?: () => void
}

interface VitePreloadErrorEvent extends Event {
    payload: unknown
}

interface WindowEventMap {
    'vite:preloadError': VitePreloadErrorEvent
}

declare module 'virtual:pwa-register' {
    import type { RegisterSWOptions } from 'vite-plugin-pwa/types'

    export function registerSW(options?: RegisterSWOptions): (reloadPage?: boolean) => Promise<void>
}

declare module 'virtual:pwa-register/vue' {
    import type { Ref } from 'vue'

    export interface RegisterSWOptions {
        immediate?: boolean
        onNeedRefresh?: () => void
        onOfflineReady?: () => void
        onRegistered?: (registration: ServiceWorkerRegistration | undefined) => void
        onRegisterError?: (error: Error) => void
    }

    export function useRegisterSW(options?: RegisterSWOptions): {
        needRefresh: Ref<boolean>
        offlineReady: Ref<boolean>
        updateServiceWorker: (reloadPage?: boolean) => Promise<void>
    }
}
