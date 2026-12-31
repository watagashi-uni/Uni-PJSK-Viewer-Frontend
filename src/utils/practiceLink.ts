export type PracticeInput = 'auto' | 'touch' | 'keyboard'

interface PracticeTarget {
  musicId: number | null
  difficulty: string
  title: string
  start: number
  end: number
  duration?: number
  input?: PracticeInput
  assetsHost: string
  vocalBundle?: string
  trim?: number
}

const difficulties = ['easy', 'normal', 'hard', 'expert', 'master', 'append']
const origins = ['https://assets.unipjsk.com', 'https://assets-esa.unipjsk.com', 'https://assets-direct.unipjsk.com']

/** A deliberate seek selects a window. Playback ticks only move the cursor. */
export function curveSection(at: number, duration: number) {
  if (!Number.isFinite(at) || !Number.isFinite(duration) || duration < .5) return null
  const from = Math.min(Math.max(0, Math.round(at)), Math.max(0, duration - 2))
  return { from, to: Math.min(duration, from + 2) }
}

/** Convert exactly once. The displayed range and the link share these millisecond bounds. */
export function practiceRange(start: number, end: number, duration = 86400) {
  if (![start, end, duration].every(Number.isFinite) || start < 0 || end <= start ||
      end - start > 116 || end > 86400 || start >= duration) return null
  const from = Math.round(start * 1000)
  const to = Math.round(Math.min(duration, end) * 1000)
  const a = Math.max(0, from - 2000)
  const b = Math.min(Math.round(duration * 1000), to + 2000)
  if (b - a < 500 || b - a > 120000 || to <= from) return null
  return { from, to, a, b }
}

export function practiceTime(ms: number) {
  const s = Math.floor(ms / 1000)
  const rest = String(ms % 1000).padStart(3, '0').replace(/0+$/, '')
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + (rest ? '.' + rest : '')
}

export function practiceBundle(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]+$/.test(value)
}

/** Only official charts. Never send a local file or the active page URL. */
export function chartPracticeLink(target: PracticeTarget) {
  const { musicId, difficulty, title, start, end, duration, assetsHost, vocalBundle, trim, input } = target
  const index = difficulties.indexOf(difficulty)
  const bounds = practiceRange(start, end, duration)
  if (!musicId || musicId < 1 || !Number.isSafeInteger(musicId) || index < 0 || !bounds) return null
  const base = origins.includes(assetsHost) ? assetsHost : origins[0]!
  const id = String(musicId).padStart(4, '0')
  const query = new URLSearchParams({
    sus: base + '/startapp/music/music_score/' + id + '_01/' + difficulty,
    musicId: String(musicId), difficulty: String(index), title,
    mode: input === 'keyboard' ? 'keyboard' : 'play', ui: 'tools',
    practice: bounds.a + '-' + bounds.b,
    practiceFocus: bounds.from + '-' + bounds.to,
  })
  if (input === 'touch') query.set('practiceInput', 'touch')
  if (practiceBundle(vocalBundle)) {
    query.set('bgm', base + '/ondemand/music/long/' + vocalBundle + '/' + vocalBundle + '.mp3')
    if (typeof trim === 'number' && Number.isFinite(trim) && trim >= 0) {
      query.set('offset', String(Math.round(trim * 1000)))
    }
  }
  return 'https://chartview.unipjsk.com/preview?' + query
}
