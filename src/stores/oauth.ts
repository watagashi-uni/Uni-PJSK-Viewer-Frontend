import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

type GameDataType = 'suite' | 'mysekai'

interface PendingAuthState {
    state: string
    codeVerifier: string
    targetUserId: string
    returnTo: string
}

interface StoredOAuthToken {
    accessToken: string
    refreshToken: string
    scope: string
    expiresAt: number | null
}

const TOOLBOX_BASE_URL = (import.meta.env.VITE_TOOLBOX_OAUTH_BASE_URL || 'https://toolbox-api-direct.haruki.seiunx.com').replace(/\/+$/, '')
const TOKEN_STORAGE_KEY = 'toolbox_oauth_tokens'
const PENDING_AUTH_KEY = 'toolbox_oauth_pending'
const OAUTH_SCOPES = ['offline_access', 'game-data:read'] as const

function toBase64Url(input: Uint8Array): string {
    const raw = String.fromCharCode(...input)
    return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomBase64Url(bytesLength = 32): string {
    const bytes = new Uint8Array(bytesLength)
    crypto.getRandomValues(bytes)
    return toBase64Url(bytes)
}

async function sha256Base64Url(plainText: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plainText))
    return toBase64Url(new Uint8Array(digest))
}

function createOAuthError(message: string, status?: number, oauthError?: string): Error {
    const error = new Error(message) as Error & { status?: number, oauthError?: string }
    if (status !== undefined) error.status = status
    if (oauthError) error.oauthError = oauthError
    return error
}

async function parseJsonSafe(res: Response): Promise<any> {
    try {
        return await res.json()
    } catch {
        return null
    }
}

export const useOAuthStore = defineStore('oauth', () => {
    const tokensByUserId = ref<Record<string, StoredOAuthToken>>({})
    const refreshTaskByUserId = new Map<string, Promise<void>>()

    const hasToken = computed(() => Object.keys(tokensByUserId.value).length > 0)
    const clientId = computed(() => (import.meta.env.VITE_TOOLBOX_OAUTH_CLIENT_ID || '').trim())

    function saveTokensToStorage() {
        localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokensByUserId.value))
    }

    function initialize() {
        try {
            const raw = localStorage.getItem(TOKEN_STORAGE_KEY)
            if (!raw) return
            const parsed = JSON.parse(raw) as Record<string, StoredOAuthToken> | StoredOAuthToken
            if (parsed && typeof parsed === 'object' && 'accessToken' in parsed) {
                // 兼容旧版单 token 存储：暂时挂到 unknown 桶
                tokensByUserId.value = { unknown: normalizeStoredToken(parsed) }
            } else {
                tokensByUserId.value = Object.fromEntries(
                    Object.entries(parsed || {}).map(([userId, token]) => [userId, normalizeStoredToken(token)])
                )
            }
        } catch {
            clearTokens()
        }
    }

    // Another tab signed in, refreshed or signed out: follow it, or this tab would go on with an old token.
    window.addEventListener('storage', (event) => {
        if (event.key !== TOKEN_STORAGE_KEY) return
        tokensByUserId.value = {}
        initialize()
    })

    /** A token from the saved copy of the accounts, or null to drop it. */
    function setTokenForUser(userId: string, token: StoredOAuthToken | null) {
        if (!token) {
            clearTokensForUser(userId)
            return
        }
        const current = tokensByUserId.value[userId]
        if (current?.accessToken === token.accessToken && current.refreshToken === token.refreshToken && current.expiresAt === token.expiresAt) return
        tokensByUserId.value[userId] = normalizeStoredToken(token)
        saveTokensToStorage()
    }

    // Hooks of the account sync (stores/accountSync.ts), which imports this store.
    let runBeforeRefresh: (() => Promise<void>) | null = null
    let runAfterRefresh: (() => void) | null = null
    function beforeRefresh(run: () => Promise<void>) { runBeforeRefresh = run }
    function afterRefresh(run: () => void) { runAfterRefresh = run }

    function clearTokens() {
        tokensByUserId.value = {}
        localStorage.removeItem(TOKEN_STORAGE_KEY)
    }

    function clearTokensForUser(userId: string) {
        if (!tokensByUserId.value[userId]) return
        delete tokensByUserId.value[userId]
        saveTokensToStorage()
    }

    function hasTokenForUser(userId: string): boolean {
        return Boolean(tokensByUserId.value[userId])
    }

    function getRedirectUri() {
        return `${window.location.origin}/oauth2/callback/code`
    }

    function savePendingAuth(pending: PendingAuthState) {
        sessionStorage.setItem(PENDING_AUTH_KEY, JSON.stringify(pending))
    }

    function loadPendingAuth(): PendingAuthState | null {
        try {
            const raw = sessionStorage.getItem(PENDING_AUTH_KEY)
            if (!raw) return null
            return JSON.parse(raw) as PendingAuthState
        } catch {
            return null
        }
    }

    function clearPendingAuth() {
        sessionStorage.removeItem(PENDING_AUTH_KEY)
    }

    function ensureClientId() {
        if (!clientId.value) {
            throw new Error('OAuth client_id 未配置，请先设置 VITE_TOOLBOX_OAUTH_CLIENT_ID')
        }
    }

    function normalizeStoredToken(token: Partial<StoredOAuthToken> | null | undefined): StoredOAuthToken {
        return {
            accessToken: String(token?.accessToken || ''),
            refreshToken: String(token?.refreshToken || ''),
            scope: String(token?.scope || ''),
            expiresAt: typeof token?.expiresAt === 'number' ? token.expiresAt : null,
        }
    }

    function saveTokenPayload(userId: string, payload: any) {
        const previous = normalizeStoredToken(tokensByUserId.value[userId])
        const next: StoredOAuthToken = {
            accessToken: String(payload.access_token || previous.accessToken || ''),
            refreshToken: String(payload.refresh_token || previous.refreshToken || ''),
            scope: String(payload.scope || previous.scope || ''),
            expiresAt: previous.expiresAt,
        }
        if (typeof payload.expires_in === 'number') {
            next.expiresAt = Date.now() + payload.expires_in * 1000
        } else if (!next.accessToken) {
            next.expiresAt = null
        }
        tokensByUserId.value[userId] = next
        saveTokensToStorage()
    }

    async function startAuthorization(targetUserId: string, returnTo?: string) {
        ensureClientId()
        if (!targetUserId) {
            throw new Error('缺少目标游戏 ID，无法发起授权')
        }

        const state = randomBase64Url(24)
        const codeVerifier = randomBase64Url(32)
        const codeChallenge = await sha256Base64Url(codeVerifier)

        const pending: PendingAuthState = {
            state,
            codeVerifier,
            targetUserId,
            returnTo: returnTo || `${window.location.pathname}${window.location.search}${window.location.hash}`,
        }
        savePendingAuth(pending)

        const authUrl = new URL('/api/oauth2/authorize', TOOLBOX_BASE_URL)
        authUrl.searchParams.set('response_type', 'code')
        authUrl.searchParams.set('client_id', clientId.value)
        authUrl.searchParams.set('redirect_uri', getRedirectUri())
        authUrl.searchParams.set('scope', OAUTH_SCOPES.join(' '))
        authUrl.searchParams.set('state', state)
        authUrl.searchParams.set('code_challenge', codeChallenge)
        authUrl.searchParams.set('code_challenge_method', 'S256')

        window.location.assign(authUrl.toString())
    }

    async function handleAuthorizationCallback(params: {
        code?: string
        state?: string
        error?: string
        errorDescription?: string
    }): Promise<string> {
        ensureClientId()
        const pending = loadPendingAuth()
        if (!pending) {
            throw new Error('OAuth 状态已丢失，请重新发起授权')
        }

        if (params.error) {
            clearPendingAuth()
            throw createOAuthError(
                params.errorDescription || `授权失败: ${params.error}`,
                undefined,
                params.error
            )
        }

        if (!params.code) {
            throw new Error('授权回调缺少 code')
        }
        if (!params.state || params.state !== pending.state) {
            clearPendingAuth()
            throw new Error('授权 state 校验失败，请重试')
        }

        const body = new URLSearchParams()
        body.set('grant_type', 'authorization_code')
        body.set('client_id', clientId.value)
        body.set('code', params.code)
        body.set('redirect_uri', getRedirectUri())
        body.set('code_verifier', pending.codeVerifier)

        const tokenUrl = `${TOOLBOX_BASE_URL}/api/oauth2/token`
        const res = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        })
        const payload = await parseJsonSafe(res)
        if (!res.ok) {
            const desc = payload?.error_description || payload?.message || `换取 Token 失败 (${res.status})`
            throw createOAuthError(desc, res.status, payload?.error)
        }

        saveTokenPayload(pending.targetUserId, payload)
        clearPendingAuth()
        return pending.returnTo || '/'
    }

    async function refreshAccessToken(userId: string) {
        ensureClientId()
        if (runBeforeRefresh) {
            const held = tokensByUserId.value[userId]?.accessToken
            await runBeforeRefresh()
            const latest = tokensByUserId.value[userId]
            // Another device refreshed it meanwhile: use that one.
            if (latest?.accessToken && latest.accessToken !== held && (latest.expiresAt ?? 0) > Date.now() + 30_000) return
        }
        const tokenData = tokensByUserId.value[userId]
        if (!tokenData?.refreshToken) {
            clearTokensForUser(userId)
            throw createOAuthError('未找到 refresh_token，请重新授权', 401, 'invalid_token')
        }

        const body = new URLSearchParams()
        body.set('grant_type', 'refresh_token')
        body.set('client_id', clientId.value)
        body.set('refresh_token', tokenData.refreshToken)

        const tokenUrl = `${TOOLBOX_BASE_URL}/api/oauth2/token`
        const res = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        })
        const payload = await parseJsonSafe(res)
        if (!res.ok) {
            const desc = payload?.error_description || payload?.message || `刷新 Token 失败 (${res.status})`
            if (payload?.error === 'invalid_grant' || payload?.error === 'invalid_token') {
                clearTokensForUser(userId)
            }
            throw createOAuthError(desc, res.status, payload?.error)
        }
        saveTokenPayload(userId, payload)
        runAfterRefresh?.()
    }

    async function refreshAccessTokenOnce(userId: string) {
        const existingTask = refreshTaskByUserId.get(userId)
        if (existingTask) {
            await existingTask
            return
        }

        const task = refreshAccessToken(userId).finally(() => {
            refreshTaskByUserId.delete(userId)
        })
        refreshTaskByUserId.set(userId, task)
        await task
    }

    async function getValidAccessToken(userId: string): Promise<string> {
        const tokenData = tokensByUserId.value[userId]
        const token = tokenData?.accessToken || ''
        const exp = tokenData?.expiresAt ?? null
        const shouldRefresh = !token
            || (tokenData?.refreshToken && exp === null)
            || (exp !== null && Date.now() >= exp - 30_000)
        if (shouldRefresh) {
            await refreshAccessTokenOnce(userId)
        }
        const latest = tokensByUserId.value[userId]?.accessToken || ''
        if (!latest) {
            throw createOAuthError('未获取到 access_token，请重新授权', 401, 'invalid_token')
        }
        return latest
    }

    async function fetchGameDataOnce(server: string, dataType: GameDataType, userId: string, token: string): Promise<Response> {
        const url = `${TOOLBOX_BASE_URL}/api/oauth2/game-data/${encodeURIComponent(server)}/${encodeURIComponent(dataType)}/${encodeURIComponent(userId)}`
        return fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        })
    }

    async function fetchGameData(server: string, dataType: GameDataType, userId: string): Promise<any> {
        const token = await getValidAccessToken(userId)
        let res = await fetchGameDataOnce(server, dataType, userId, token)
        let payload = await parseJsonSafe(res)
        const shouldRetryWithRefresh = res.status === 401
            && tokensByUserId.value[userId]?.refreshToken
            && payload?.error !== 'invalid_grant'
        if (shouldRetryWithRefresh) {
            await refreshAccessTokenOnce(userId)
            const latestToken = tokensByUserId.value[userId]?.accessToken || ''
            res = await fetchGameDataOnce(server, dataType, userId, latestToken)
            payload = await parseJsonSafe(res)
        }
        if (!res.ok) {
            const desc = payload?.error_description || payload?.message || `OAuth 游戏数据请求失败 (${res.status})`
            throw createOAuthError(desc, res.status, payload?.error)
        }
        return payload?.updatedData ?? payload
    }

    return {
        tokens: tokensByUserId,
        hasToken,
        hasTokenForUser,
        setTokenForUser,
        beforeRefresh,
        afterRefresh,
        initialize,
        clearTokens,
        clearTokensForUser,
        startAuthorization,
        handleAuthorizationCallback,
        fetchGameData,
    }
})
