<script setup lang="ts">
import { computed, watch } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import { useAccountSyncStore } from '@/stores/accountSync'
import { useWebAccountStore } from '@/stores/webAccount'

/** Saving the game accounts of this browser in the person's web account; part of WebAccountPanel, for people who are logged in. */
const sync = useAccountSyncStore()
const account = useWebAccountStore()
// The login ended meanwhile: the card around this one offers to log in again.
watch(() => sync.state, (state) => { if (state === 'signed-out') void account.refresh() })

const working = computed(() => sync.state === 'working')
const syncedAt = computed(() => (sync.saved?.syncedAt ? new Date(sync.saved.syncedAt).toLocaleString('zh-CN') : ''))

function toggle(event: Event) {
  if ((event.target as HTMLInputElement).checked) void sync.enable(false)
  else sync.disable()
}

function removeSaved() {
  if (confirm('确定要删除云端保存的游戏账号和 Haruki 授权吗？各设备上已有的账号不受影响，同步会关闭。')) void sync.removeSaved()
}
</script>

<template>
  <div v-if="sync.supported" class="space-y-1 border-t border-base-200 pt-4">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <label class="flex min-w-0 flex-1 basis-64 cursor-pointer items-start gap-3">
        <input type="checkbox" class="toggle toggle-primary toggle-sm mt-0.5" :checked="sync.enabled" :disabled="working" @change="toggle" />
        <span class="min-w-0">
          <span class="block text-sm font-medium">游戏账号和 Haruki 授权</span>
          <span class="block text-xs leading-5 text-base-content/60">下面添加的游戏账号加密保存到云端，换设备不用重新添加和授权。开启后，在一台设备上添加或删除，其他设备也会跟着变。</span>
        </span>
      </label>
      <div v-if="sync.enabled" class="flex flex-wrap gap-1">
        <button class="btn btn-sm btn-ghost gap-1" :disabled="working" @click="sync.sync()">
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': working }" /> 立即同步
        </button>
        <button class="btn btn-sm btn-ghost text-error" :disabled="working" @click="removeSaved">删除云端账号</button>
      </div>
    </div>
    <p v-if="sync.enabled && syncedAt" class="text-xs text-base-content/50">上次同步 {{ syncedAt }}</p>
    <p v-if="sync.message" class="text-xs" :class="sync.state === 'error' ? 'text-error' : 'text-base-content/70'" role="status">{{ sync.message }}</p>
  </div>
</template>
