// Merging the game accounts of this browser with the copy saved in the web account.
// Pure functions, no storage or network; see stores/accountSync.ts for the rest.

export interface SyncedAccount {
    userId: string
    name: string
    lastRefresh: number
    uploadTime?: number
}

export interface SyncedToken {
    accessToken: string
    refreshToken: string
    scope: string
    expiresAt: number | null
}

export interface SyncedData {
    accounts: SyncedAccount[]
    tokens: Record<string, SyncedToken>
}

/** What this browser and the saved copy last agreed on: tells "removed there" from "added here". */
export interface SyncBase {
    accounts: string[]
    /** Fingerprints, not the tokens themselves. */
    tokens: Record<string, string>
}

const whole = (value: unknown) => {
    const number = Math.round(Number(value))
    return Number.isSafeInteger(number) && number > 0 ? number : 0
}

export function tokenMark(token: SyncedToken): string {
    return `${token.expiresAt ?? 0}:${token.accessToken.slice(-8)}:${token.refreshToken.slice(-8)}`
}

/** Drops malformed entries, so one odd entry does not hold the others back. */
export function cleanData(accounts: readonly SyncedAccount[], tokens: Readonly<Record<string, SyncedToken>>): SyncedData {
    const data: SyncedData = { accounts: [], tokens: {} }
    const known = new Set<string>()
    for (const account of accounts) {
        const userId = String(account.userId)
        if (!/^\d{1,20}$/.test(userId) || known.has(userId)) continue
        known.add(userId)
        const uploadTime = whole(account.uploadTime)
        data.accounts.push({ userId, name: String(account.name ?? '').slice(0, 60), lastRefresh: whole(account.lastRefresh), ...(uploadTime ? { uploadTime } : {}) })
        const token = tokens[userId]
        if (token && (token.accessToken || token.refreshToken)) {
            data.tokens[userId] = { accessToken: token.accessToken, refreshToken: token.refreshToken, scope: token.scope, expiresAt: whole(token.expiresAt) || null }
        }
    }
    return data
}

export function baseOf(data: SyncedData): SyncBase {
    return {
        accounts: data.accounts.map((account) => account.userId),
        tokens: Object.fromEntries(Object.entries(data.tokens).map(([userId, token]) => [userId, tokenMark(token)])),
    }
}

/** Same content, whatever the order. */
export function sameData(a: SyncedData, b: SyncedData): boolean {
    const text = (data: SyncedData) => JSON.stringify([...data.accounts]
        .sort((x, y) => (x.userId < y.userId ? -1 : 1))
        .map((account) => [account.userId, account.name, account.lastRefresh, account.uploadTime ?? 0, data.tokens[account.userId] ? tokenMark(data.tokens[account.userId]!) : '']))
    return text(a) === text(b)
}

function mergeToken(local: SyncedToken | undefined, saved: SyncedToken | undefined, base: string | undefined): SyncedToken | undefined {
    // A refresh hands out a new pair and may end the old one: the later pair is the live one.
    if (local && saved) return (saved.expiresAt ?? 0) > (local.expiresAt ?? 0) ? saved : local
    const only = local ?? saved
    // Only one side has it. Unchanged since both had it: the other side dropped it (no longer valid).
    return only && base !== undefined && base === tokenMark(only) ? undefined : only
}

/** base is null when the two never agreed on anything: everything of both is kept. */
export function mergeData(local: SyncedData, saved: SyncedData, base: SyncBase | null): SyncedData {
    const agreed = new Set(base?.accounts)
    const here = new Map(local.accounts.map((account) => [account.userId, account]))
    const there = new Map(saved.accounts.map((account) => [account.userId, account]))
    const merged: SyncedData = { accounts: [], tokens: {} }
    for (const userId of new Set([...here.keys(), ...there.keys()])) {
        const a = here.get(userId)
        const b = there.get(userId)
        // Missing on one side although both had it: removed there.
        if ((!a || !b) && agreed.has(userId)) continue
        const newer = !a || (b && b.lastRefresh > a.lastRefresh) ? b! : a
        const uploadTime = Math.max(a?.uploadTime ?? 0, b?.uploadTime ?? 0)
        merged.accounts.push({ userId, name: newer.name, lastRefresh: newer.lastRefresh, ...(uploadTime ? { uploadTime } : {}) })
        const token = mergeToken(local.tokens[userId], saved.tokens[userId], base?.tokens[userId])
        if (token) merged.tokens[userId] = token
    }
    return merged
}
