<script setup lang="ts">
import { computed } from 'vue'
import { CircleUserRound, ExternalLink, LogIn, LogOut, RefreshCw, ScrollText } from 'lucide-vue-next'
import AccountSyncPanel from '@/components/AccountSyncPanel.vue'
import { useMv3dTerms } from '@/composables/useMv3dTerms'
import { useWebAccountStore } from '@/stores/webAccount'
import { SERVICE_ORIGIN } from '@/utils/accountApi'

/** Logging in to the UniPJSK account, and what of this browser goes along with that account. Game accounts have a card of their own. */
const account = useWebAccountStore()
const terms = useMv3dTerms()
account.ensure()

const syncedAt = computed(() => (account.syncedAt ? new Date(account.syncedAt).toLocaleString('zh-CN') : ''))

function clearCloud() {
  if (confirm('确定要清除云端保存的衣装、歌单和偏好设置吗？这个浏览器里的内容不受影响，同步会关闭。')) void account.clearCloud()
}
</script>

<template>
  <section v-if="account.supported" class="card bg-base-100" aria-label="UniPJSK 账号">
    <div class="card-body gap-4">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/12 text-primary"><CircleUserRound class="h-6 w-6" /></span>
        <div class="min-w-0 flex-1 basis-56">
          <h2 class="font-semibold">{{ account.signedIn ? account.username : '登录 UniPJSK 账号' }}</h2>
          <p class="text-xs leading-5 text-base-content/60">
            <template v-if="account.signedIn">已登录 UniPJSK 账号</template>
            <template v-else-if="account.busy && account.status !== 'out'">正在检查登录状态…</template>
            <template v-else-if="account.status === 'unreachable'">{{ account.message || '暂时连不上账号服务' }}</template>
            <template v-else-if="account.link">已退出登录，重新登录后继续同步。这个浏览器里保存的内容都在。</template>
            <template v-else>和 kndbot 网站是同一个账号。登录后可以在不同设备上使用保存的衣装、歌单和偏好设置；不登录也能用，只保存在这个浏览器。</template>
          </p>
        </div>
        <a v-if="account.signedIn" class="btn btn-sm btn-ghost gap-1" :href="SERVICE_ORIGIN" target="_blank" rel="noopener"><ExternalLink class="h-3.5 w-3.5" /> 账号设置</a>
        <button v-if="account.signedIn" class="btn btn-sm btn-ghost gap-1" :disabled="account.busy" title="kndbot 网站也会一起退出，这个浏览器里保存的内容会保留" @click="account.logout()">
          <LogOut class="h-3.5 w-3.5" /> 退出登录
        </button>
        <button v-else-if="account.status === 'unreachable'" class="btn btn-sm btn-ghost gap-1" :disabled="account.busy" @click="account.refresh()">
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': account.busy }" /> 重试
        </button>
        <button v-else class="btn btn-sm btn-primary gap-1" :disabled="account.busy" :title="`前往 ${SERVICE_ORIGIN.replace('https://', '')} 登录，完成后自动回到这里`" @click="account.login()">
          <LogIn class="h-3.5 w-3.5" /> 登录
        </button>
      </div>

      <template v-if="account.signedIn">
        <div v-if="account.switchedFrom" class="alert alert-warning items-start py-3 text-sm" role="alert">
          <div class="min-w-0 flex-1">
            <p>这个浏览器之前和账号「{{ account.switchedFrom }}」同步，现在登录的是「{{ account.username }}」。要把这里的衣装、歌单和偏好设置合并到现在的账号吗？</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <button class="btn btn-xs" @click="account.setSync(true)">合并并同步</button>
              <button class="btn btn-xs btn-ghost" @click="account.setSync(false)">不同步</button>
            </div>
          </div>
        </div>
        <div v-else class="space-y-1 border-t border-base-200 pt-4">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label class="flex min-w-0 flex-1 basis-64 cursor-pointer items-start gap-3">
              <input type="checkbox" class="toggle toggle-primary toggle-sm mt-0.5" :checked="account.syncing" :disabled="account.busy" @change="account.setSync(($event.target as HTMLInputElement).checked)" />
              <span class="min-w-0">
                <span class="block text-sm font-medium">衣装、歌单和偏好设置</span>
                <span class="block text-xs leading-5 text-base-content/60">
                  还包括剧情看到的位置、歌词和字幕的显示方式。剧透开关和资源线路只跟这个浏览器走。
                </span>
              </span>
            </label>
            <div v-if="account.syncing" class="flex flex-wrap gap-1">
              <button class="btn btn-sm btn-ghost gap-1" :disabled="account.busy" @click="account.refresh()">
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': account.busy }" /> 立即同步
              </button>
              <button class="btn btn-sm btn-ghost text-error" :disabled="account.busy" @click="clearCloud">清除云端内容</button>
            </div>
          </div>
          <p v-if="account.syncing && syncedAt" class="text-xs text-base-content/50">上次同步 {{ syncedAt }}</p>
          <p v-if="account.message" class="text-xs text-warning" role="status">{{ account.message }}</p>
        </div>

        <AccountSyncPanel />

        <div class="border-t border-base-200 pt-3">
          <button class="btn btn-xs btn-ghost gap-1 text-base-content/70" @click="terms.view()"><ScrollText class="h-3.5 w-3.5" /> 3D MV 用户协议</button>
        </div>
      </template>
    </div>
  </section>
</template>
