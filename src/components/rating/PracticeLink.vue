<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { ArrowUpRight, Repeat } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { useMasterStore } from '@/stores/master'
import { usePlayerStore } from '@/stores/player'
import { chartPracticeLink, practiceBundle, practiceRange, practiceTime, type PracticeInput } from '@/utils/practiceLink'
import type { PlayerTrackInfo } from '@/utils/playerTracks'

const props = defineProps<{ musicId: number; difficulty: string; title: string; from: number; to: number; duration?: number }>()
const emit = defineEmits<{ open: [] }>()
const player = usePlayerStore()
const settings = useSettingsStore()
const master = useMasterStore()
const input = ref<PracticeInput>('auto')
const track = shallowRef<PlayerTrackInfo | null>()
watch(() => [props.musicId, settings.defaultVocal, master.cacheRevision] as const, async ([id], _, onCleanup) => {
  track.value = undefined
  let valid = true
  onCleanup(() => { valid = false })
  const found = await player.trackOf(id).catch(() => null)
  if (!valid) return
  // Live recordings can use a different timeline. Some master rows describe
  // them by vocal type alone, without the player-specific connectLive data.
  const suitable = (item: PlayerTrackInfo) => item.musicId === id && !item.connectLive &&
    (!item.archivePublishedAt || item.archivePublishedAt <= Date.now()) &&
    item.vocalType !== 'connect_live' && practiceBundle(item.vocalAssetbundle)
  if (!found || found.musicId !== id) {
    track.value = null
  } else if (suitable(found)) {
    track.value = found
  } else {
    const versions = await player.renditionsOf(id).catch(() => [])
    if (valid) track.value = versions.find(suitable) ?? null
  }
}, { immediate: true })

const bounds = computed(() => practiceRange(props.from, props.to, props.duration))
const link = computed(() => chartPracticeLink({
  ...props, start: props.from, end: props.to, assetsHost: settings.assetsHost, input: input.value,
  vocalBundle: track.value?.vocalAssetbundle, trim: track.value?.trimStart,
}))
const withAudio = computed(() => !!link.value && new URL(link.value).searchParams.has('bgm'))
</script>

<template>
  <section v-if="link && bounds" aria-label="分段练习" class="mt-3 rounded-xl bg-primary/5 p-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div aria-live="polite" class="flex items-center gap-2 text-sm">
        <Repeat class="size-4 text-primary" />
        <span class="tabular-nums font-semibold">难段 {{ practiceTime(bounds.from) }}–{{ practiceTime(bounds.to) }}</span>
      </div>
      <select v-model="input" aria-label="练习操作方式" class="select select-sm w-auto">
        <option value="auto">沿用播放器设置</option>
        <option value="touch">触控</option>
        <option value="keyboard">键盘</option>
      </select>
    </div>
    <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
      <span class="text-xs tabular-nums text-base-content/75">从 {{ practiceTime(Math.max(0, bounds.a - 2000)) }} 预读 · 不计分</span>
      <a :href="link" target="_blank" rel="noopener" class="btn btn-primary btn-sm h-auto min-h-10 py-2" @click="emit('open')">
        {{ track === undefined ? '静音打开' : withAudio ? '去练这段' : '静音练习' }}
        <span class="tabular-nums">{{ practiceTime(bounds.a) }}–{{ practiceTime(bounds.b) }}</span>
        <ArrowUpRight class="size-4" />
      </a>
    </div>
  </section>
</template>
