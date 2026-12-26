import { computed, ref, shallowRef } from 'vue'
import { useMasterStore } from '@/stores/master'
import { useSettingsStore } from '@/stores/settings'
import { displayImageUrl } from '@/utils/derivedAssets'

export interface RatingMusic {
  id: number
  title: string
  pronunciation?: string
  composer?: string
  publishedAt: number
}

interface LimitedTimeMusic { musicId: number; startAt: number; endAt: number }

/** 谱面定数页用到的歌曲资料；未公开和已下架的歌按剧透设置隐藏，和歌曲列表一致 */
export function useRatingMusics() {
  const masterStore = useMasterStore()
  const settings = useSettingsStore()
  const musics = shallowRef<Map<number, RatingMusic>>(new Map())
  const limited = shallowRef<Map<number, LimitedTimeMusic>>(new Map())
  const isLoading = ref(true)
  const error = ref('')

  async function load(): Promise<void> {
    isLoading.value = true
    error.value = ''
    try {
      const [musicRows, limitedRows] = await Promise.all([
        masterStore.getMaster<RatingMusic>('musics'),
        masterStore.getMaster<LimitedTimeMusic>('limitedTimeMusics'),
      ])
      musics.value = new Map(musicRows.map(music => [music.id, music]))
      limited.value = new Map(limitedRows.map(row => [row.musicId, row]))
    } catch (e) {
      console.error('加载歌曲资料失败:', e)
      error.value = '歌曲资料加载失败，请稍后重试'
    } finally {
      isLoading.value = false
    }
  }

  const now = Date.now()
  /** 现在能打的歌 */
  const playable = computed(() => {
    const ids = new Set<number>()
    for (const music of musics.value.values()) {
      const limit = limited.value.get(music.id)
      if (music.publishedAt <= now && (!limit || (limit.startAt <= now && now < limit.endAt))) ids.add(music.id)
    }
    return ids
  })
  const visible = computed(() => settings.showSpoilers ? new Set(musics.value.keys()) : playable.value)

  function jacket(musicId: number): string {
    return displayImageUrl(`${settings.assetsHost}/startapp/thumbnail/music_jacket/jacket_s_${String(musicId).padStart(3, '0')}.png`)
  }

  return { musics, playable, visible, isLoading, error, load, jacket }
}
