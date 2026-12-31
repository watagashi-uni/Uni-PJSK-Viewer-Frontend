<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useMasterStore } from '@/stores/master'
import { useSettingsStore } from '@/stores/settings'
import { useAccountStore } from '@/stores/account'
import { cardNeighbors } from '@/utils/cardTrail'

const props = defineProps<{ id: number }>()
const master = useMasterStore()
const settings = useSettingsStore()
const account = useAccountStore()
const router = useRouter()
const key = history.state?.cardTrail
const pos = computed(() => cardNeighbors(key, props.id, master.cacheRevision, settings.showSpoilers, account.currentUserId))

const previous = ref<HTMLButtonElement>()
const next = ref<HTMLButtonElement>()

function go(id?: number) {
  if (id) void router.replace({ path: '/cards/' + id, state: { cardTrail: key, cardDirection: id === pos.value?.next ? 1 : -1 } })
}

function arrow(event: KeyboardEvent) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (!pos.value || event.defaultPrevented || event.repeat || event.isComposing ||
      event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return
  const target = event.target
  if (target instanceof Element && target.closest(
    'input,textarea,select,[contenteditable],[role="slider"],video,audio,[aria-expanded="true"],' +
    '[role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"],[role="tablist"]'
  )) return
  // The player queue uses a non-modal dialog. Focus can stay on the opener.
  const dialogs = document.querySelectorAll('dialog[open],[aria-modal="true"],[role="dialog"],[role="alertdialog"]')
  for (const dialog of dialogs) {
    if (dialog.getClientRects().length && getComputedStyle(dialog).visibility === 'visible') return
  }
  event.preventDefault()
  go(event.key === 'ArrowLeft' ? pos.value.prev : pos.value.next)
}

onMounted(() => {
  window.addEventListener('keydown', arrow)
  const direction = history.state?.cardDirection
  if (!pos.value || !direction || document.activeElement !== document.body) return
  const order = direction === 1 ? [next, previous] : [previous, next]
  order.find(b => b.value && !b.value.disabled)?.value?.focus({ preventScroll: true })
})
onUnmounted(() => window.removeEventListener('keydown', arrow))
</script>

<template>
  <nav v-if="pos" aria-label="浏览筛选结果" class="flex items-center gap-1 rounded-xl border border-base-300 bg-base-100 p-1">
    <button
      ref="previous" type="button" aria-label="上一张" aria-keyshortcuts="ArrowLeft" title="上一张（←）"
      class="btn btn-ghost btn-sm px-2" :disabled="!pos.prev" @click="go(pos.prev)"
    >
      <ChevronLeft class="size-4" /><span class="hidden sm:inline">上一张</span>
    </button>
    <span aria-live="polite" class="px-1 text-xs tabular-nums whitespace-nowrap">
      <strong class="text-primary">{{ pos.index }}</strong> / {{ pos.total }}
    </span>
    <button
      ref="next" type="button" aria-label="下一张" aria-keyshortcuts="ArrowRight" title="下一张（→）"
      class="btn btn-ghost btn-sm px-2" :disabled="!pos.next" @click="go(pos.next)"
    >
      <span class="hidden sm:inline">下一张</span><ChevronRight class="size-4" />
    </button>
  </nav>
</template>
