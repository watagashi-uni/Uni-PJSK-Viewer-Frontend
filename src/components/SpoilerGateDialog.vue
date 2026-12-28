<script setup lang="ts">
import { computed } from 'vue'
import { LogIn } from 'lucide-vue-next'
import { useModalDialog } from '@/composables/useModalDialog'
import { useSettingsStore } from '@/stores/settings'
import { useWebAccountStore } from '@/stores/webAccount'
import { detectSpoilerLang, SPOILER_HTML_LANG, type SpoilerLang } from '@/utils/spoilerLocale'

/** 没登录或没绑定 QQ 时想开剧透：说明原因，带去账号网站，完成后回到这一页。 */
interface GateText {
  loginTitle: string; login: string; goLogin: string
  linkTitle: string; link: (name: string) => string; goLink: string
  failedTitle: string; failed: string; retry: string
  elsewhere: string
  cancel: string; close: string
}
const TEXTS: Record<SpoilerLang, GateText> = {
  'zh-Hans': {
    loginTitle: '看剧透内容要先登录', login: '登录 UniPJSK 账号并绑定 QQ 后就能开启，完成后会回到这一页。没有账号可以在登录页注册。', goLogin: '去登录',
    linkTitle: '看剧透内容要先绑定 QQ', link: (name) => `账号「${name}」还没有绑定 QQ。去账号网站绑定，完成后会回到这一页。`, goLink: '去绑定',
    failedTitle: '暂时开不了剧透', failed: '暂时连不上账号服务', retry: '重试',
    elsewhere: '当前网址不支持登录账号，不能查看剧透内容。',
    cancel: '取消', close: '关闭',
  },
  'zh-Hant': {
    loginTitle: '看劇透內容要先登入', login: '登入 UniPJSK 帳號並綁定 QQ 後就能開啟，完成後會回到這一頁。沒有帳號可以在登入頁註冊。', goLogin: '去登入',
    linkTitle: '看劇透內容要先綁定 QQ', link: (name) => `帳號「${name}」還沒有綁定 QQ。去帳號網站綁定，完成後會回到這一頁。`, goLink: '去綁定',
    failedTitle: '暫時開不了劇透', failed: '暫時連不上帳號服務', retry: '重試',
    elsewhere: '目前的網址不支援登入帳號，不能查看劇透內容。',
    cancel: '取消', close: '關閉',
  },
  ja: {
    loginTitle: 'ネタバレ表示にはログインが必要です', login: 'UniPJSK アカウントにログインし、QQ を連携すると有効にできます。完了するとこのページに戻ります。アカウントはログインページで作成できます。', goLogin: 'ログイン',
    linkTitle: 'ネタバレ表示には QQ の連携が必要です', link: (name) => `アカウント「${name}」には QQ が連携されていません。アカウントサイトで連携すると、このページに戻ります。`, goLink: '連携する',
    failedTitle: 'ネタバレ表示を有効にできません', failed: 'アカウントサービスに接続できません', retry: '再試行',
    elsewhere: 'この URL ではログインできないため、ネタバレ内容は表示できません。',
    cancel: 'キャンセル', close: '閉じる',
  },
  ko: {
    loginTitle: '스포일러를 보려면 로그인이 필요합니다', login: 'UniPJSK 계정으로 로그인하고 QQ를 연결하면 켤 수 있습니다. 완료하면 이 페이지로 돌아옵니다. 계정은 로그인 페이지에서 만들 수 있습니다.', goLogin: '로그인',
    linkTitle: '스포일러를 보려면 QQ 연결이 필요합니다', link: (name) => `계정 ‘${name}’에 연결된 QQ가 없습니다. 계정 사이트에서 연결하면 이 페이지로 돌아옵니다.`, goLink: '연결하기',
    failedTitle: '지금은 스포일러를 켤 수 없습니다', failed: '계정 서비스에 연결할 수 없습니다', retry: '다시 시도',
    elsewhere: '이 주소에서는 로그인할 수 없어 스포일러를 볼 수 없습니다.',
    cancel: '취소', close: '닫기',
  },
  en: {
    loginTitle: 'Log in to see spoilers', login: 'Log in to your UniPJSK account and link a QQ to turn spoilers on. You will come back to this page afterwards. You can sign up on the login page.', goLogin: 'Log in',
    linkTitle: 'Link a QQ to see spoilers', link: (name) => `The account “${name}” has no QQ linked. Link one on the account site and you will come back to this page.`, goLink: 'Link QQ',
    failedTitle: 'Spoilers cannot be turned on right now', failed: 'The account service cannot be reached', retry: 'Try again',
    elsewhere: 'Logging in is not possible at this address, so spoilers cannot be shown.',
    cancel: 'Cancel', close: 'Close',
  },
}

const settings = useSettingsStore()
const account = useWebAccountStore()
const lang = detectSpoilerLang()
const text = TEXTS[lang]
const failed = computed(() => !account.supported || (!account.signedIn && account.status !== 'out'))
const title = computed(() => (failed.value ? text.failedTitle : account.signedIn ? text.linkTitle : text.loginTitle))
const body = computed(() => {
  if (!account.supported) return text.elsewhere
  // The account's own message says more, but only in Chinese.
  if (failed.value) return (lang === 'zh-Hans' && account.message) || text.failed
  return account.signedIn ? text.link(account.username) : text.login
})

const { onDialogClose } = useModalDialog('gateDialog', () => settings.spoilerGateOpen, () => settings.closeSpoilerGate())
</script>

<template>
  <dialog ref="gateDialog" class="modal modal-bottom sm:modal-middle" :lang="SPOILER_HTML_LANG[lang]" aria-labelledby="spoiler-gate-title" @close="onDialogClose">
    <div class="modal-box max-w-md">
      <h3 id="spoiler-gate-title" class="text-lg font-bold">{{ title }}</h3>
      <p class="mt-3 text-sm leading-6 text-base-content/80">{{ body }}</p>
      <div class="modal-action">
        <button type="button" class="btn btn-ghost" @click="settings.closeSpoilerGate()">{{ failed ? text.close : text.cancel }}</button>
        <button v-if="failed && account.supported" type="button" class="btn btn-primary" :disabled="settings.spoilerChecking" @click="settings.setSpoilers(true)">{{ text.retry }}</button>
        <button v-else-if="!failed" type="button" class="btn btn-primary gap-1.5" @click="settings.goThroughSpoilerGate()"><LogIn class="h-4 w-4" /> {{ account.signedIn ? text.goLink : text.goLogin }}</button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop"><button>{{ text.close }}</button></form>
  </dialog>
</template>
