// 被拦下的浏览器里存的歌单、衣装和设置，没登录账号就只有那一份。拦截页复制的链接把它们放在
// # 后面带走（不会发给服务器），在新浏览器里打开时问过本人再合并。
import { cleanItems, type LibraryItems } from '@/utils/library'

const MARK = '#library='
/** 地址栏粘贴得下的长度；放不下时留最近改过的。 */
const MAX_LINK = 60_000

const toBase64Url = (text: string) => {
  let binary = ''
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromBase64Url = (text: string) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))

/** 这一页的网址加上这里存的内容；什么都没存时是 undefined。 */
export function linkWithLibrary(href = location.href, stored = readStored()): string | undefined {
  const kept: LibraryItems = {}
  const page = href.split('#')[0] + MARK
  let length = page.length + 4
  const newestFirst = Object.entries(cleanItems(stored)).filter(([, item]) => item.data !== null).sort((a, b) => b[1].at - a[1].at)
  for (const [key, item] of newestFirst) {
    const size = Math.ceil(new TextEncoder().encode(JSON.stringify({ [key]: item })).length * 4 / 3) + 2
    if (length + size > MAX_LINK) continue
    length += size
    kept[key] = item
  }
  return Object.keys(kept).length ? page + toBase64Url(JSON.stringify(kept)) : undefined
}

function readStored(): unknown {
  try {
    return JSON.parse(localStorage.getItem('library') || 'null')
  } catch {
    return null
  }
}

/** 链接里带来的内容；没有或读不懂时是 null。 */
export function libraryIn(hash: string): LibraryItems | null {
  if (!hash.startsWith(MARK)) return null
  try {
    const items = cleanItems(JSON.parse(fromBase64Url(hash.slice(MARK.length))))
    return Object.keys(items).length ? items : null
  } catch {
    return null
  }
}

let received: LibraryItems | null = null

/** 把带来的内容从网址里取走，不留在地址栏和历史记录里。 */
export function receiveLibrary() {
  if (!location.hash.startsWith(MARK)) return
  received = libraryIn(location.hash)
  history.replaceState(history.state, '', location.pathname + location.search)
}

/** 取走一次。链接可能是别人给的，所以由本人决定要不要。 */
export function takeReceivedLibrary(): LibraryItems | null {
  const items = received
  received = null
  return items && window.confirm('要把原来浏览器里的歌单、衣装和设置存到这里吗？两边都有的，保留较新的那份。\n如果这个链接是别人发给你的，请点取消。') ? items : null
}
