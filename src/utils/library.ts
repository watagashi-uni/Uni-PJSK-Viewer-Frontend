// What a visitor keeps on this site (outfits, playlists, preferences…) is a set of small items,
// each with the time it was last edited. The same shape is what the web account stores, so
// putting two copies together is only ever "the later edit wins".

export interface LibraryItem {
  key: string
  /** When it was edited, in ms. */
  at: number
  /** null marks a removed item, so the other copies remove it too. */
  data: unknown
}

export type LibraryItems = Record<string, Omit<LibraryItem, 'key'>>

export const MAX_ITEM_BYTES = 16 * 1024
export const MAX_ITEMS_PER_WRITE = 200
const MAX_WRITE_BYTES = 200 * 1024
const KEY = /^[a-z0-9][A-Za-z0-9._:-]{0,95}$/
const REMOVED_KEPT_MS = 90 * 24 * 3600_000

export const byteLength = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length

/** Items read back from storage or the network; anything malformed is left out. */
export function cleanItems(value: unknown): LibraryItems {
  const items: LibraryItems = {}
  if (!value || typeof value !== 'object') return items
  const rows: unknown[] = Array.isArray(value) ? value : Object.entries(value).map(([key, item]) => ({ ...(item as object), key }))
  for (const row of rows) {
    const { key, at, data } = (row ?? {}) as Partial<LibraryItem>
    if (typeof key === 'string' && KEY.test(key) && typeof at === 'number' && at > 0 && data !== undefined) items[key] = { at, data }
  }
  return items
}

/** Reading progress is one item with many entries, so it is put together entry by entry. */
export const STORY_POSITIONS = 'story-positions'
export const MAX_STORY_POSITIONS = 100
/** Scenario → [place in the story, when]. */
export type StoryPositions = Record<string, [number, number]>

export function cleanPositions(value: unknown): StoryPositions {
  const entries = value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : []
  return Object.fromEntries(entries.filter((entry): entry is [string, [number, number]] => Array.isArray(entry[1]) && entry[1].length === 2 && entry[1].every((n) => Number.isFinite(n) && n >= 0)))
}

export function mergePositions(a: unknown, b: unknown): StoryPositions {
  const merged = cleanPositions(a)
  for (const [id, entry] of Object.entries(cleanPositions(b))) if (!merged[id] || entry[1] > merged[id][1]) merged[id] = entry
  return Object.fromEntries(Object.entries(merged).sort((x, y) => y[1][1] - x[1][1]).slice(0, MAX_STORY_POSITIONS))
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Takes in what the account sent. `now` dates an item that had to be put together from both. */
export function mergeItems(local: LibraryItems, incoming: LibraryItems, now: number): LibraryItems {
  const items = { ...local }
  for (const [key, item] of Object.entries(incoming)) {
    const mine = local[key]
    if (mine && key === STORY_POSITIONS && mine.data !== null && item.data !== null) {
      const data = mergePositions(mine.data, item.data)
      const known = same(data, mergePositions(item.data, null))
      items[key] = known ? { at: item.at, data } : { at: Math.max(now, item.at + 1, mine.at), data }
      continue
    }
    // The same value with another time is this edit, dated by another clock. Two edits of
    // one moment: what the account has is what every browser gets.
    if (!mine || item.at >= mine.at || same(mine.data, item.data)) items[key] = item
  }
  return items
}

/** Which edit of each item the account is known to have. */
export type SentTimes = Record<string, number>

export function unsent(items: LibraryItems, sent: SentTimes): string[] {
  return Object.keys(items).filter((key) => items[key]!.at !== sent[key])
}

/** Splits what has to be sent into writes. Items that are too large stay here. */
export function writesOf(items: LibraryItems, keys: Iterable<string>): LibraryItem[][] {
  const writes: LibraryItem[][] = []
  let write: LibraryItem[] = []
  let size = 0
  for (const key of new Set(keys)) {
    const item = items[key]
    if (!item) continue
    const bytes = byteLength(item.data)
    if (bytes > MAX_ITEM_BYTES) continue
    if (!write.length || size + bytes > MAX_WRITE_BYTES || write.length >= MAX_ITEMS_PER_WRITE) {
      write = []
      writes.push(write)
      size = 0
    }
    write.push({ key, ...item })
    size += bytes + key.length + 48
  }
  return writes
}

/** Forgets removed items once every browser has had time to hear of it. */
export function dropOldRemovals(items: LibraryItems, now: number): LibraryItems {
  return Object.fromEntries(Object.entries(items).filter(([, item]) => item.data !== null || item.at > now - REMOVED_KEPT_MS))
}
