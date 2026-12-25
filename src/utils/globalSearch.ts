// 全站搜索的匹配逻辑：纯函数，不依赖 Vue 和网络，索引的加载在 useSearchIndex 里。

export type SearchKind = 'page' | 'action' | 'music' | 'card' | 'character' | 'event' | 'gacha' | 'vlive'

export interface SearchEntry {
  kind: SearchKind
  /** 同一类里唯一 */
  id: string
  title: string
  sub: string
  /** 行尾的补充信息：作曲者、角色、日期等 */
  meta: string
  /** 站内路径；操作类条目为空 */
  path: string
  /** 资源主机下的相对路径，或以 / 开头的站内静态文件；没有图时为空 */
  image: string
  /** 归一化后的名称（原文、译名、读音各占一行），用来判断完全匹配和前缀匹配 */
  keys: string
  /** 归一化后的全部可搜索文本 */
  hay: string
  /** 同分时数值大的排前面（一般是开始时间） */
  order: number
  /** 这个时间之前属于未公开内容；0 表示始终可见 */
  hiddenUntil: number
  /** 用于 #123 这样按编号查找；没有编号时为 -1 */
  num: number
  /** 玩家常用的别名，目前只有歌曲有 */
  aliases?: AliasList
  /** 只出现在搜索结果里：靠这个别名匹配到的 */
  matchedAlias?: string
}

export interface AliasList {
  /** 别名原文，用来显示 */
  names: readonly string[]
  /** 归一化后每行一个，行的顺序与 names 相同，首尾也各有一个换行 */
  text: string
}

export interface AliasMatch {
  name: string
  level: 'exact' | 'prefix' | 'inside'
}

export interface SearchOptions {
  limit: number
  now: number
  showSpoilers: boolean
}

export interface SearchResult {
  items: SearchEntry[]
  /** 匹配到的总数（items 只取前 limit 条） */
  total: number
}

const KATAKANA_START = 0x30a1
const KATAKANA_END = 0x30f6
const KANA_OFFSET = 0x60

/** 全角转半角、转小写、片假名转平假名：让「ミク」「みく」「ＭＩＫＵ」互相匹配 */
export function normalizeSearchText(value: string | null | undefined): string {
  if (!value) return ''
  const folded = value.normalize('NFKC').toLowerCase()
  let out = ''
  for (let i = 0; i < folded.length; i++) {
    const code = folded.charCodeAt(i)
    out += code >= KATAKANA_START && code <= KATAKANA_END ? String.fromCharCode(code - KANA_OFFSET) : folded[i]
  }
  return out.trim()
}

/** 把若干段文本归一化后按行拼起来，空值跳过 */
export function joinSearchText(parts: readonly (string | null | undefined)[]): string {
  const lines: string[] = []
  for (const part of parts) {
    const text = normalizeSearchText(part)
    if (text && !lines.includes(text)) lines.push(text)
  }
  return lines.join('\n')
}

export function buildAliasList(raw: readonly string[]): AliasList {
  const byText = new Map<string, string>()
  for (const name of raw) {
    const text = normalizeSearchText(name).replace(/\s+/g, ' ')
    if (text && !byText.has(text)) byText.set(text, name)
  }
  return { names: [...byText.values()], text: `\n${[...byText.keys()].join('\n')}\n` }
}

/**
 * 找出最贴近的一个别名；query 需要先归一化。
 * 别名数量多又短，只输入一个字时必须完全相同，否则几乎什么歌都会被匹配到。
 */
export function matchAlias(list: AliasList, query: string): AliasMatch | null {
  if (!query) return null
  const at = (needle: string, level: AliasMatch['level'], lineOffset: number): AliasMatch | null => {
    const found = list.text.indexOf(needle)
    if (found < 0) return null
    let line = lineOffset
    for (let i = 0; i < found; i++) if (list.text.charCodeAt(i) === 10) line++
    return { name: list.names[line] ?? '', level }
  }
  const exact = at(`\n${query}\n`, 'exact', 0)
  if (exact || [...query].length < 2) return exact
  return at(`\n${query}`, 'prefix', 0) ?? at(query, 'inside', -1)
}

/** 与 scoreEntry 的分数一起排序：完全相同的别名仅次于名称和编号，部分匹配排在名称之后 */
const ALIAS_SCORES: Record<AliasMatch['level'], number> = { exact: 90, prefix: 50, inside: 42 }

function scoreEntry(entry: SearchEntry, query: string, tokens: readonly string[], numeric: number): number {
  if (numeric >= 0 && entry.num === numeric) return 95
  const keys = entry.keys
  const at = keys.indexOf(query)
  if (at >= 0) {
    const startsLine = at === 0 || keys.charCodeAt(at - 1) === 10
    const end = at + query.length
    const endsLine = end === keys.length || keys.charCodeAt(end) === 10
    if (startsLine && endsLine) return 100
    if (startsLine) return 80
    return 60
  }
  const hay = entry.hay
  if (hay.includes(query)) return 45
  if (tokens.length > 1) {
    for (const token of tokens) {
      if (!hay.includes(token)) return 0
    }
    return 40
  }
  return 0
}

/**
 * 在一类条目里搜索。每个条目只做几次 indexOf，几千条数据也只要一两毫秒，
 * 所以直接在主线程同步执行；调用方负责防抖。
 */
export function searchEntries(entries: readonly SearchEntry[], rawQuery: string, options: SearchOptions): SearchResult {
  const query = normalizeSearchText(rawQuery)
  if (!query) return { items: [], total: 0 }

  const idMatch = /^#?(\d{1,7})$/.exec(query)
  const numeric = idMatch ? Number(idMatch[1]) : -1
  const tokens = query.split(/\s+/).filter(Boolean)
  // 「#123」只按编号找，去掉 # 后的数字仍可匹配名称里的数字
  const textQuery = query.startsWith('#') ? query.slice(1) : query
  if (!textQuery) return { items: [], total: 0 }

  const matched: { entry: SearchEntry; score: number; alias?: string }[] = []
  for (const entry of entries) {
    if (!options.showSpoilers && entry.hiddenUntil > options.now) continue
    const score = scoreEntry(entry, textQuery, tokens, numeric)
    // 「#123」只按编号找，不看别名
    const alias = entry.aliases && textQuery === query ? matchAlias(entry.aliases, query) : null
    if (alias && ALIAS_SCORES[alias.level] > score) matched.push({ entry, score: ALIAS_SCORES[alias.level], alias: alias.name })
    else if (score > 0) matched.push({ entry, score })
  }

  matched.sort((a, b) => b.score - a.score || b.entry.order - a.entry.order)
  const items = matched.slice(0, options.limit).map(({ entry, alias }) => (alias ? { ...entry, matchedAlias: alias } : entry))
  return { items, total: matched.length }
}
