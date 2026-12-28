// Requests of the UniPJSK account.

const address = (value: string | undefined, usual: string) => (value || usual).replace(/\/+$/, '')
export const SERVICE_ORIGIN = address(import.meta.env.VITE_ACCOUNT_SERVICE_ORIGIN, 'https://account.unipjsk.com')
export const ACCOUNT_ORIGIN = address(import.meta.env.VITE_ACCOUNT_ORIGIN, 'https://kndbot.unipjsk.com')
const TIMEOUT_MS = 15_000

/** Logging in is only offered at this site's own addresses. */
export function accountSupported(): boolean {
    const site = (hostname: string) => hostname.split('.').slice(-2).join('.')
    return site(location.hostname) === site(new URL(SERVICE_ORIGIN).hostname)
}

/** The login page, which comes back to `returnTo` afterwards; with `qq` it has them link one first. */
export function accountLoginUrl(returnTo = location.href, qq = false): string {
    return `${SERVICE_ORIGIN}/login?next=${encodeURIComponent(returnTo)}${qq ? '&need=qq' : ''}`
}

export interface AccountReply {
    status: number
    body: Record<string, unknown>
    /** Who they turned out to be, when the login had to be renewed for this. */
    person?: Person
}

interface RequestOptions { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; csrf?: string; timeout?: number }

async function request(url: string, options: RequestOptions = {}): Promise<AccountReply> {
    const headers: Record<string, string> = {}
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    if (options.csrf) headers['X-CSRF-Token'] = options.csrf
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeout ?? TIMEOUT_MS)
    try {
        const response = await fetch(url, {
            method: options.method ?? 'GET',
            credentials: 'include',
            cache: 'no-store',
            headers,
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
            signal: controller.signal,
        })
        const body: unknown = await response.json().catch(() => null)
        return { status: response.status, body: body && typeof body === 'object' ? body as Record<string, unknown> : {} }
    } finally {
        clearTimeout(timer)
    }
}

export interface Person {
    /** Stays the same when they change their username. */
    id: number
    username: string
    qq: boolean
}

export class AccountBanned extends Error {}

function refused(reply: AccountReply): Error {
    if (reply.body.error === 'account_banned') return new AccountBanned('这个账号已被封禁，可以到账号网站申诉')
    return new Error(typeof reply.body.message === 'string' && reply.body.message ? reply.body.message : `账号服务暂时不可用（${reply.status}）`)
}

async function trade(): Promise<Person | null> {
    const pass = await request(`${SERVICE_ORIGIN}/api/pass`)
    if (pass.status === 401) return null
    if (pass.status !== 200) throw refused(pass)
    const reply = await request(`${ACCOUNT_ORIGIN}/api/web/auth/pass`, { method: 'POST', body: { pass: pass.body.pass } })
    if (reply.status === 401) return null
    if (reply.status !== 200) throw refused(reply)
    return { id: Number(reply.body.account_id) || 0, username: String(reply.body.username || ''), qq: reply.body.qq === true }
}

let entering: Promise<Person | null> | null = null

/** Who is signed in. Null: nobody is. */
export function enter(): Promise<Person | null> {
    return entering ??= trade().finally(() => { entering = null })
}

export async function leave(csrf: string): Promise<void> {
    const replies = await Promise.all([
        request(`${SERVICE_ORIGIN}/api/logout`, { method: 'POST', body: {} }),
        request(`${ACCOUNT_ORIGIN}/api/web/auth/logout`, { method: 'POST', csrf, body: {} }),
    ])
    if (replies.some((reply) => ![200, 204, 401].includes(reply.status))) throw new Error('退出失败，请稍后再试')
}

/** Throws only when the account cannot be reached or is refused. */
export async function accountRequest(path: string, options: RequestOptions = {}): Promise<AccountReply> {
    const reply = await request(`${ACCOUNT_ORIGIN}${path}`, options)
    if (reply.body.error === 'account_banned') throw refused(reply)
    if (reply.status !== 401 || (options.method ?? 'GET') !== 'GET') return reply
    const person = await enter()
    return person ? { ...await request(`${ACCOUNT_ORIGIN}${path}`, options), person } : reply
}

/** The picture that goes with the account on pages not to be passed on. Null: nobody is signed in. */
export async function accountPicture(): Promise<{ id: number; url: string } | null> {
    const reply = await request(`${SERVICE_ORIGIN}/api/stamp`)
    if (reply.status === 401) return null
    if (reply.status !== 200) throw refused(reply)
    const url = String(reply.body.picture || '')
    return /^data:image\/png;base64,[\w+/=]+$/.test(url) ? { id: Number(reply.body.id) || 0, url } : null
}
