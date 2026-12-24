import { ref } from 'vue'
import { SUBTITLE_EXTRAS, SUBTITLE_MODES, SUBTITLE_SIZES, useMvSettings, type MvSettings } from '@/composables/useMvSettings'
import { useLibraryStore } from '@/stores/library'
import { useSettingsStore, type TranslationMode } from '@/stores/settings'
import { cleanPositions, mergePositions, STORY_POSITIONS } from '@/utils/library'

/** Switches of the lyrics view. `null`: never touched, each keeps its own default. */
const LYRIC_SWITCHES = ['player_lyricsTranslation', 'player_lyricsRuby', 'player_lyricsRomaji'] as const
type LyricSwitches = Record<string, boolean>
const lyricSwitches = ref<LyricSwitches>({})

export function rememberLyricSwitch(key: string, value: boolean) {
  try { localStorage.setItem(key, value ? '1' : '0') } catch { /* The choice simply does not persist. */ }
  if (lyricSwitches.value[key] !== value) lyricSwitches.value = { ...lyricSwitches.value, [key]: value }
}

/**
 * Ties the settings that follow the person rather than the device to the library, and so to
 * their account. Left out on purpose: spoilers and their rules, the asset host, notifications,
 * and where the floating lyrics sit.
 */
export function bindPreferences() {
  const library = useLibraryStore()
  const settings = useSettingsStore()

  const text = (allowed: readonly string[] | null, set: (value: string) => void) => (value: unknown) => {
    if (typeof value === 'string' && value.length < 40 && (!allowed || allowed.includes(value))) set(value)
  }
  const flag = (set: (value: boolean) => void) => (value: unknown) => { if (typeof value === 'boolean') set(value) }

  library.bind('pref:theme', () => settings.theme, { apply: text(null, settings.setTheme), isDefault: (value) => value === 'auto' })
  library.bind('pref:translation', () => settings.translationMode, {
    apply: text(['off', 'both', 'zh-first'], (value) => { settings.translationMode = value as TranslationMode }),
    isDefault: (value) => value === 'both',
  })
  library.bind('pref:story-chinese', () => settings.storyTranslation, { apply: flag((value) => { settings.storyTranslation = value }), isDefault: (value) => value })
  library.bind('pref:hide-ai-chinese', () => settings.hideAiTranslation, { apply: flag((value) => { settings.hideAiTranslation = value }), isDefault: (value) => !value })
  library.bind('pref:vocal', () => settings.defaultVocal, { apply: text(['sekai', 'virtual_singer'], settings.setDefaultVocal), isDefault: (value) => value === 'sekai' })

  const { settings: subtitles } = useMvSettings()
  const defaults: MvSettings = { mode: 'ktv', extra: 'none', ruby: true, singerColors: true, size: 'm' }
  library.bind('pref:mv-subtitles', () => ({ ...subtitles }), {
    apply(value) {
      const next = (value ?? {}) as Partial<MvSettings>
      if (SUBTITLE_MODES.some((mode) => mode.value === next.mode)) subtitles.mode = next.mode!
      if (SUBTITLE_EXTRAS.some((extra) => extra.value === next.extra)) subtitles.extra = next.extra!
      if (SUBTITLE_SIZES.some((size) => size.value === next.size)) subtitles.size = next.size!
      if (typeof next.ruby === 'boolean') subtitles.ruby = next.ruby
      if (typeof next.singerColors === 'boolean') subtitles.singerColors = next.singerColors
    },
    isDefault: (value) => (Object.keys(defaults) as (keyof MvSettings)[]).every((key) => value[key] === defaults[key]),
  })

  for (const key of LYRIC_SWITCHES) {
    let saved: string | null = null
    try { saved = localStorage.getItem(key) } catch { /* Untouched. */ }
    if (saved !== null) lyricSwitches.value[key] = saved !== '0'
  }
  library.bind('pref:lyrics', () => ({ ...lyricSwitches.value }), {
    // Read by the lyrics view when it opens.
    apply(value) {
      for (const key of LYRIC_SWITCHES) {
        const next = (value as LyricSwitches | null)?.[key]
        if (typeof next === 'boolean') rememberLyricSwitch(key, next)
      }
    },
    isDefault: (value) => !Object.keys(value).length,
  })
}

/** Where the person stopped in a story, wherever they read it last. */
export function useStoryPositions() {
  const library = useLibraryStore()
  return {
    get: (scenarioId: string): number | undefined => cleanPositions(library.get(STORY_POSITIONS))[scenarioId]?.[0],
    set(scenarioId: string, snippet: number) {
      const positions = cleanPositions(library.get(STORY_POSITIONS))
      if ((positions[scenarioId]?.[0] ?? 0) === snippet) return
      library.put(STORY_POSITIONS, mergePositions(positions, { [scenarioId]: [snippet, Date.now()] }))
    },
  }
}
