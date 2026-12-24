<script setup lang="ts">
import { computed } from 'vue'
import { LogIn } from 'lucide-vue-next'
import { useModalDialog } from '@/composables/useModalDialog'
import { useMv3dTerms } from '@/composables/useMv3dTerms'
import { useWebAccountStore } from '@/stores/webAccount'

/** Pressing "3D MV" without a login, or with an account that has no QQ yet: says so, and leads there and back. */
const terms = useMv3dTerms()
const account = useWebAccountStore()
const unreachable = computed(() => account.status === 'unreachable')

const { onDialogClose } = useModalDialog('gateDialog', () => terms.gateOpen.value, terms.closeGate)
</script>

<template>
  <dialog ref="gateDialog" class="modal modal-bottom sm:modal-middle" aria-labelledby="mv3d-gate-title" @close="onDialogClose">
    <div class="modal-box max-w-md">
      <template v-if="unreachable">
        <h3 id="mv3d-gate-title" class="text-lg font-bold">暂时打不开 3D MV</h3>
        <p class="mt-3 text-sm leading-6 text-base-content/80">{{ account.message || '暂时连不上账号服务' }}</p>
      </template>
      <template v-else-if="account.signedIn">
        <h3 id="mv3d-gate-title" class="text-lg font-bold">看 3D MV 要先绑定 QQ</h3>
        <p class="mt-3 text-sm leading-6 text-base-content/80">账号「{{ account.username }}」还没有绑定 QQ。去账号网站绑定，完成后会回到这首歌。</p>
      </template>
      <template v-else>
        <h3 id="mv3d-gate-title" class="text-lg font-bold">看 3D MV 要先登录</h3>
        <p class="mt-3 text-sm leading-6 text-base-content/80">登录 UniPJSK 账号并绑定 QQ 后就能看，完成后会回到这首歌。没有账号可以在登录页注册。</p>
      </template>
      <div class="modal-action">
        <button type="button" class="btn btn-ghost" @click="terms.closeGate()">{{ unreachable ? '关闭' : '取消' }}</button>
        <button v-if="unreachable" type="button" class="btn btn-primary" :disabled="account.busy" @click="terms.retryGate()">重试</button>
        <button v-else type="button" class="btn btn-primary gap-1.5" @click="terms.goThroughGate()"><LogIn class="h-4 w-4" /> {{ account.signedIn ? '去绑定' : '去登录' }}</button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop"><button>关闭</button></form>
  </dialog>
</template>
