<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Box, Loader2, X } from 'lucide-vue-next'
import { useWebAccountStore } from '@/stores/webAccount'
import { forgetMv3d, pendingMv3d, rememberMv3d } from '@/utils/mv3dReturn'

const props = defineProps<{
  musicId: number
  availability: 'loading' | 'song' | 'index' | 'missing' | 'vocal' | 'ready'
}>()
const emit = defineEmits<{ resume: []; retryList: []; changeVocal: []; dismiss: [] }>()
const account = useWebAccountStore()
const intent = ref(pendingMv3d(props.musicId))
const step = computed(() => {
  if (!intent.value || intent.value.musicId !== props.musicId) return 'idle'
  if (props.availability === 'loading' || account.busy) return 'loading'
  if (props.availability !== 'ready') return props.availability
  if (account.status === 'unreachable' || account.status === 'unknown') return 'account'
  if (!account.signedIn) return 'login'
  if (!account.qq) return 'bind'
  if (account.verified === false) return 'account'
  return 'ready'
})
const copy = {
  loading: '正在核对曲目和登录状态…',
  account: '暂时无法确认账号状态。稍后可在这里重试。',
  login: '还没有确认登录。登录后可继续观看。',
  bind: '登录已完成。看 3D MV 还需要绑定 QQ。',
  song: '当前无法播放这首歌的 3D MV。',
  index: '曲目列表暂时没加载成功。可以重新获取。',
  missing: '这首歌目前不在 3D MV 列表里。',
  vocal: 'Connect Live 的时间轴不同。请切换演唱版本再继续。',
}
let timer: ReturnType<typeof setTimeout> | undefined
function dismiss() {
  clearTimeout(timer)
  if (intent.value) forgetMv3d(intent.value)
  intent.value = null
  emit('dismiss')
}
function login() {
  rememberMv3d(props.musicId)
  account.login(true)
}
function refresh() {
  if (!account.busy) void account.refresh(true)
}

function check(back = false) {
  clearTimeout(timer)
  intent.value = pendingMv3d(props.musicId)
  if (!intent.value) {
    dismiss()
    return
  }
  timer = setTimeout(dismiss, Math.max(0, intent.value.until - Date.now()))
  if (back || account.status === 'unknown') refresh()
}
function onReturn(event: PageTransitionEvent) {
  if (event.persisted) check(true)
}
onMounted(() => {
  check()
  window.addEventListener('pageshow', onReturn)
})
onBeforeUnmount(() => {
  window.removeEventListener('pageshow', onReturn)
  clearTimeout(timer)
  if (intent.value) forgetMv3d(intent.value)
})
watch(step, (value) => {
  if (value !== 'ready') return
  const fresh = pendingMv3d(props.musicId)
  const matches = fresh && fresh.until === intent.value?.until
  dismiss()
  if (matches) emit('resume')
}, { flush: 'post', immediate: true })
</script>

<template>
  <aside v-if="step !== 'idle' && step !== 'ready'" class="relative z-10 mx-2 mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-base-100 px-4 py-3 shadow-sm"
    aria-label="继续观看 3D MV" :data-return="step">
    <div class="min-w-0 flex-1 basis-52" role="status">
      <p class="flex items-center gap-1.5 text-sm font-semibold text-primary">
        <Loader2 v-if="step === 'loading'" class="size-4 animate-spin" />
        <Box v-else class="size-4" /> 继续观看 3D MV
      </p>
      <p class="mt-1 text-sm text-base-content/75">{{ copy[step] }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <button v-if="step === 'login' || step === 'bind'" class="btn btn-primary btn-sm" @click="login">{{ step === 'login' ? '去登录' : '去绑定' }}</button>
      <button v-if="step === 'login' || step === 'bind' || step === 'account'" class="btn btn-sm" @click="refresh">刷新状态</button>
      <button v-else-if="step === 'index' || step === 'missing'" class="btn btn-sm" @click="emit('retryList')">刷新列表</button>
      <button v-else-if="step === 'vocal'" class="btn btn-sm" @click="emit('changeVocal')">切换演唱版本</button>
      <button class="btn btn-ghost btn-sm btn-circle" aria-label="取消继续观看" @click="dismiss"><X class="size-4" /></button>
    </div>
  </aside>
</template>
