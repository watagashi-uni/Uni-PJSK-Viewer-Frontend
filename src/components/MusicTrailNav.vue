<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { useMasterStore } from '@/stores/master'
import { useSettingsStore } from '@/stores/settings'
import { useAccountStore } from '@/stores/account'
import { neighbors } from '@/utils/musicTrail'

const props = defineProps<{ id: number }>()
const settings = useSettingsStore()
const master = useMasterStore()
const account = useAccountStore()
const router = useRouter()
const { songTrail: key, back, songStep } = history.state ?? {}
const previous = ref<HTMLButtonElement | null>(null)
const next = ref<HTMLButtonElement | null>(null)
const pos = computed(() => neighbors(key, {
  revision: master.cacheRevision, spoilers: settings.showSpoilers, owner: account.currentUserId,
}, back, props.id))

// Replace the detail route only. Do not touch the live player, current time or queue.
function go(delta: number) {
  const id = delta < 0 ? pos.value?.prev : pos.value?.next
  if (!id) return
  void router.replace({path:'/musics/'+id,state:{songTrail:key,songStep:delta}})
}
onMounted(() => {
  if (!pos.value || !songStep || document.activeElement !== document.body) return
  const buttons = songStep === 1 ? [next, previous] : [previous, next]
  buttons.find(btn => btn.value && !btn.value.disabled)?.value?.focus({preventScroll:true})
})
</script>

<template>
  <nav
    v-if="pos" class="song-neighbors" aria-label="浏览筛选歌曲"
    @keydown.left.exact.stop.prevent="go(-1)" @keydown.right.exact.stop.prevent="go(1)"
  >
    <button ref="previous" type="button" aria-label="上一首详情" title="上一首详情，不切换播放" :disabled="!pos.prev" @click="go(-1)">
      <ChevronLeft class="size-4" />
    </button>
    <span aria-live="polite">{{ pos.at }} / {{ pos.total }}</span>
    <button ref="next" type="button" aria-label="下一首详情" title="下一首详情，不切换播放" :disabled="!pos.next" @click="go(1)">
      <ChevronRight class="size-4" />
    </button>
  </nav>
</template>

<style scoped>
.song-neighbors { display:inline-flex; align-items:center; gap:.3rem; padding:2px; border-radius:1rem;
  background:var(--color-base-100); border:1px solid var(--color-base-300); font-size:.8rem; font-variant-numeric:tabular-nums; }
button { display:grid; place-items:center; width:2.35rem; height:2.35rem; border-radius:.85rem; cursor:pointer; }
button:not(:disabled):hover { background:var(--color-base-200); }
button:disabled { opacity:.35; cursor:default; }
button:focus-visible { outline:2px solid var(--color-primary); }
</style>
