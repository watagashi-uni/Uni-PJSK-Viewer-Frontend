export type DevicePlatform = 'android' | 'ios' | 'mac' | 'other'

export function detectPlatform(userAgent = '', maxTouchPoints = 0): DevicePlatform {
  if (/Android/i.test(userAgent)) return 'android'
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios'
  // iPadOS 13 起默认请求桌面网站，UA 和 Mac 一样，只能靠触点数区分
  if (/Macintosh/i.test(userAgent)) return maxTouchPoints > 1 ? 'ios' : 'mac'
  return 'other'
}

/**
 * 页面样式（Tailwind CSS 4 / daisyUI 5）大量依赖 color-mix()：Chrome 111、Safari 16.2、Firefox 113 起才支持。
 * 更旧的浏览器会退回到不透明的纯色，按钮文字、半透明背景等会糊成一块，属于无法逐一修补的问题。
 */
export function isLegacyBrowser(): boolean {
  try {
    return !window.CSS?.supports?.('color', 'color-mix(in lab, red, red)')
  } catch {
    return true
  }
}

/** 从 UA 里读出浏览器和版本，只用于提示文字 */
export function describeBrowser(userAgent = ''): string {
  const match = (pattern: RegExp) => userAgent.match(pattern)?.[1]
  const edge = match(/\bEdg(?:e|A|iOS)?\/([\d.]+)/)
  if (edge) return `Edge ${edge.split('.')[0]}`
  const firefox = match(/\b(?:Firefox|FxiOS)\/([\d.]+)/)
  if (firefox) return `Firefox ${firefox.split('.')[0]}`
  const chrome = match(/\b(?:Chrome|CriOS)\/([\d.]+)/)
  if (chrome) return `Chromium 内核 ${chrome.split('.')[0]}`
  const safari = match(/\bVersion\/([\d.]+).*Safari\//)
  if (safari) return `Safari ${safari}`
  const ios = match(/\bOS (\d+[_\d]*) like Mac OS X/)
  if (ios) return `iOS ${ios.replace(/_/g, '.')}`
  return ''
}

export function legacyBrowserAdvice(platform: DevicePlatform): string {
  switch (platform) {
    case 'android':
      return '建议下载并使用最新版 Chrome 浏览器访问。'
    case 'ios':
      return 'iPhone / iPad 上的浏览器都使用系统自带的 Safari 内核，换浏览器也无法解决，请将系统更新到 iOS / iPadOS 16.4 或更高版本。'
    case 'mac':
      return '请更新 macOS 和 Safari，或改用最新版 Chrome、Edge、Firefox。'
    default:
      return '请将浏览器更新到最新版，或改用最新版 Chrome、Edge、Firefox。'
  }
}
