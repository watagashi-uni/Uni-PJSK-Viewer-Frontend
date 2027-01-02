/**
 * The site does not run in app browsers (QQ, WeChat, ...) nor in the browsers that brought many error
 * reports: this page takes its place and leads to Chrome or Safari. The other UniPJSK sites have the
 * same rules. Loaded by index.html before the application, so it imports none of it.
 */
import './blockedBrowser.css'

type Kind = 'app' | 'browser'
export interface Blocked { name: string; kind: Kind }

const UNNAMED = 'App 内置浏览器'

// The first match counts: an app's web view may also name another browser's core (TBS, MQQBrowser).
// Those without a kind are let in.
const BROWSERS: [RegExp, string, Kind?][] = [
  [/MicroMessenger|MMWEBSDK/i, '微信内置浏览器', 'app'],
  [/\bQQ\/\d|\bTIM\/\d|\bV1_(?:AND|IPH)_SQ/i, 'QQ 内置浏览器', 'app'],
  [/DingTalk/i, '钉钉内置浏览器', 'app'],
  [/AlipayClient|AliApp/i, '支付宝 / 淘宝内置浏览器', 'app'],
  [/Weibo/i, '微博内置浏览器', 'app'],
  // Before ByteDance's other apps, whose web view it uses.
  [/doubao|nova_ai/i, '豆包内置浏览器', 'app'],
  [/aweme|BytedanceWebview|NewsArticle|ByteLocale|Lark|Feishu/i, '抖音 / 头条 / 飞书内置浏览器', 'app'],
  [/BiliApp|bili-universal|bilibili/i, '哔哩哔哩内置浏览器', 'app'],
  [/xhsdiscover|XiaoHongShu/i, '小红书内置浏览器', 'app'],
  [/ZhihuHybrid|\bzhihu\b/i, '知乎内置浏览器', 'app'],
  [/\bKwai(?:_\w+)?\/|\bksNebula\//i, '快手内置浏览器', 'app'],
  [/baiduboxapp/i, '百度 App 内置浏览器', 'app'],
  [/baidubrowser|BIDUBrowser|bdbrowser/i, '百度浏览器'],
  [/HuaweiBrowser|HBPC\/|ArkWeb/i, '华为浏览器'],
  [/HonorBrowser/i, '荣耀浏览器', 'browser'],
  [/MiuiBrowser|XiaoMiBrowser|MIUI\//i, '小米浏览器'],
  [/HeyTapBrowser|OppoBrowser/i, 'OPPO / 一加 / realme 浏览器', 'browser'],
  [/VivoBrowser/i, 'vivo 浏览器'],
  [/MZBrowser|MeizuBrowser/i, '魅族浏览器'],
  [/MQQBrowser|QQBrowser/i, 'QQ 浏览器', 'browser'],
  [/UCBrowser|UCWEB|UBrowser/i, 'UC 浏览器'],
  // On phones and tablets, also when it claims to be a computer; on computers it is QuarkPC.
  [/Quark\//i, '夸克浏览器', 'browser'],
]

const openedFromHomeScreen = () => (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches

/** The browser the site refuses to run in, or null. */
export function blockedBrowser(ua = navigator.userAgent, homeScreen = openedFromHomeScreen): Blocked | null {
  for (const [pattern, name, kind] of BROWSERS) if (pattern.test(ua)) return kind ? { name, kind } : null
  // Apps that do not say which they are: Android marks their web views "; wv)", and on iOS they lack
  // Safari's token. So does a page opened from the home screen, which is Safari.
  const android = /Android/.test(ua) && /; wv\)/.test(ua)
  const ios = /iPhone|iPad|iPod/.test(ua) && !/Safari\/|CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) && !homeScreen()
  return android || ios ? { name: UNNAMED, kind: 'app' } : null
}

export interface Way { name: string; downloads: [label: string, href: string][]; note: string }

/** Where to go instead: Safari on iPhone and iPad, where every browser is Safari inside; Chrome elsewhere. */
export function wayOut(ua = navigator.userAgent, platform = navigator.platform, touchPoints = navigator.maxTouchPoints): Way {
  // 夸克 on phones may claim to be a computer; then the platform tells.
  const quark = /Quark\//i.test(ua)
  if (/iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touchPoints > 1) || (quark && /iPhone|iPad/.test(platform))) {
    return { name: 'Safari', downloads: [['下载 Safari（App Store）', 'https://apps.apple.com/cn/app/safari/id1146562112']], note: 'Safari 是 iPhone 和 iPad 自带的浏览器，找不到它时再下载。' }
  }
  // HarmonyOS without Android has no Chrome; its own browser works.
  if (/OpenHarmony|ArkWeb/.test(ua)) return { name: '系统自带的浏览器', downloads: [], note: '' }
  if (/Android/.test(ua) || quark) {
    return {
      name: 'Chrome',
      downloads: [['下载 Chrome', 'https://www.google.cn/chrome/'], ['下载 Edge（应用宝）', 'https://sj.qq.com/appdetail/com.microsoft.emmx']],
      note: '安卓版 Chrome 要通过 Google Play 安装。手机上没有 Google Play 的话，用 Edge 也可以，或者在自带的应用商店里搜。',
    }
  }
  return {
    name: 'Chrome',
    downloads: [['下载 Chrome', 'https://www.google.cn/chrome/'], ['下载 Edge', 'https://www.microsoft.com/zh-cn/edge/download']],
    note: /Macintosh/.test(ua) ? 'Mac 自带的 Safari 也可以直接用。' : 'Windows 10 和 11 自带的 Edge 也可以直接用。',
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Apps often refuse the clipboard; a selected field still works in most.
    const field = document.createElement('textarea')
    field.value = text
    field.readOnly = true
    field.className = 'blocked-browser-copy'
    document.body.append(field)
    field.select()
    field.setSelectionRange(0, text.length)
    let copied = false
    try { copied = document.execCommand('copy') } catch { /* not there either */ }
    field.remove()
    return copied
  }
}

export interface BlockedPage {
  site: string
  icon?: string
  /** What goes wrong here, a full sentence. */
  why: string
  /** What the copied link is, when it is more than the address of the page. */
  link?: string
  /** Said under the button. */
  about?: string
}

export function showBlockedPage(root: HTMLElement, blocked: Blocked, page: BlockedPage) {
  const way = wayOut()
  const spaced = (name: string) => (/^[A-Za-z]/.test(name) ? ' ' : '') + name + (/[A-Za-z]$/.test(name) ? ' ' : '')
  const title = `请换用${spaced(way.name)}打开`
  const paste = `复制本页链接，粘贴到${spaced(way.name)}的地址栏打开`
  document.title = `${title} - ${page.site}`
  root.innerHTML = `<main class="blocked-browser"><section>
    <p class="blocked-browser-site"><img alt="" width="28" height="28"><span></span></p>
    <h1></h1>
    <p data-why></p>
    <p data-how></p>
    <button type="button">复制本页链接</button>
    <p class="blocked-browser-url" hidden></p>
    <p class="blocked-browser-note" data-about></p>
    <div class="blocked-browser-downloads"></div>
    <p class="blocked-browser-note" data-note></p>
    <p class="blocked-browser-note" data-unnamed></p>
  </section></main>`
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const say = (selector: string, text: string) => { q(selector).textContent = text; q(selector).hidden = !text }
  if (page.icon) q<HTMLImageElement>('img').src = page.icon
  else q<HTMLImageElement>('img').remove()
  say('.blocked-browser-site span', page.site)
  say('h1', title)
  say('[data-why]', `你正在用${spaced(blocked.name)}，本站已不支持。${page.why}`)
  say('[data-how]', blocked.kind === 'app' ? `点右上角的菜单，选「用浏览器打开」。没有这一项，或者打开的还是这个页面，就${paste}。` : `${paste}。`)
  say('[data-about]', page.about ?? '')
  say('[data-note]', way.note)
  say('[data-unnamed]', blocked.name === UNNAMED ? `如果你用的本来就是独立的浏览器，是它没有报出自己的名字。可以在它的设置里把「浏览器标识（UA）」改成${spaced(way.name)}再打开。` : '')
  for (const [label, href] of way.downloads) {
    const link = document.createElement('a')
    Object.assign(link, { href, target: '_blank', rel: 'noopener noreferrer', textContent: label })
    q('.blocked-browser-downloads').append(link)
  }
  const link = page.link ?? location.href
  const button = q<HTMLButtonElement>('button')
  button.addEventListener('click', async () => {
    const copied = await copyText(link)
    button.textContent = copied ? `已复制，去${spaced(way.name)}粘贴打开` : '复制失败，请长按下面的网址复制'
    if (!copied) say('.blocked-browser-url', link)
  })
}
