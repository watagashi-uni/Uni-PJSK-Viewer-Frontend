import { computed, onScopeDispose, ref, watchEffect } from 'vue'
import { useSettingsStore } from '@/stores/settings'

// 当前页面上正在显示的未公开内容数量（详情页、剧情阅读器各自登记）
export const unreleasedOnScreen = ref(0)

/**
 * 页面内容未公开时登记，用于决定是否显示剧透水印。
 * 返回是否要隐藏：没开剧透的人不能看，详情页用 SpoilerHidden 代替内容。
 */
export function useSpoilerWatermark(active: () => boolean) {
  const settings = useSettingsStore()
  let registered = false
  const set = (value: boolean) => {
    if (value === registered) return
    registered = value
    unreleasedOnScreen.value += value ? 1 : -1
  }
  watchEffect(() => set(active()))
  onScopeDispose(() => set(false))
  return computed(() => !settings.showSpoilers && active())
}
