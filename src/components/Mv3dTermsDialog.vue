<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ScrollText } from 'lucide-vue-next'
import { useModalDialog } from '@/composables/useModalDialog'
import { useMv3dTerms } from '@/composables/useMv3dTerms'
import { detectSpoilerLang, SPOILER_HTML_LANG, type SpoilerLang } from '@/utils/spoilerLocale'

// 3D MV 用户协议：第一次观看前必须勾选同意，之后可以随时打开查看。
// 五种语言的条款要保持一致；改动内容时把 useMv3dTerms 里的版本号加一。

interface TermsText {
  label: string
  title: string
  terms: string[]
  note: string
  agree: string
  confirm: string
  cancel: string
  close: string
}

const TEXTS: Record<SpoilerLang, TermsText> = {
  'zh-Hans': {
    label: '简体中文',
    title: '3D MV 用户协议',
    terms: [
      '你可以录制本站的 3D MV，并发布到中国国内的平台。',
      '发布时请不要宣传可以在本站观看 3D MV。',
      '不得在海外平台（X、YouTube 等）发布录制的内容，也不得在这些平台宣传。',
      '请不要在大群或社交媒体宣传“在本站注册登录后可以看 3D MV”。',
    ],
    note: '同意后才能观看。之后可以在播放器或「个人信息」页随时查看本协议。',
    agree: '我已阅读并同意以上内容',
    confirm: '同意并继续',
    cancel: '取消',
    close: '关闭',
  },
  'zh-Hant': {
    label: '繁體中文',
    title: '3D MV 使用者協議',
    terms: [
      '你可以錄製本站的 3D MV，並發布到中國國內的平台。',
      '發布時請不要宣傳可以在本站觀看 3D MV。',
      '不得在海外平台（X、YouTube 等）發布錄製的內容，也不得在這些平台宣傳。',
      '請不要在大型群組或社群媒體宣傳「在本站註冊登入後可以看 3D MV」。',
    ],
    note: '同意後才能觀看。之後可以在播放器或「個人資訊」頁隨時查看本協議。',
    agree: '我已閱讀並同意以上內容',
    confirm: '同意並繼續',
    cancel: '取消',
    close: '關閉',
  },
  ja: {
    label: '日本語',
    title: '3D MV 利用規約',
    terms: [
      '本サイトの 3D MV は録画して、中国国内のプラットフォームに投稿できます。',
      '投稿の際、本サイトで 3D MV が見られることを宣伝しないでください。',
      '中国国外のプラットフォーム（X、YouTube など）に録画を投稿すること、また、そこで宣伝することは禁止します。',
      '「本サイトに登録・ログインすると 3D MV が見られる」と、大人数のグループや SNS で宣伝しないでください。',
    ],
    note: '同意すると視聴できます。この規約は、プレーヤーまたは「个人信息」（プロフィール）ページからいつでも確認できます。',
    agree: '上記の内容を読み、同意します',
    confirm: '同意して続ける',
    cancel: 'キャンセル',
    close: '閉じる',
  },
  ko: {
    label: '한국어',
    title: '3D MV 이용 약관',
    terms: [
      '본 사이트의 3D MV는 녹화하여 중국 국내 플랫폼에 올릴 수 있습니다.',
      '올릴 때 본 사이트에서 3D MV를 볼 수 있다고 홍보하지 마세요.',
      '해외 플랫폼(X, YouTube 등)에 녹화 영상을 올리거나 그곳에서 홍보하는 것은 금지됩니다.',
      '“본 사이트에 가입하고 로그인하면 3D MV를 볼 수 있다”고 대규모 단체 채팅방이나 SNS에서 홍보하지 마세요.',
    ],
    note: '동의해야 볼 수 있습니다. 이 약관은 플레이어나 ‘个人信息’(프로필) 페이지에서 언제든지 다시 볼 수 있습니다.',
    agree: '위 내용을 읽었으며 동의합니다',
    confirm: '동의하고 계속',
    cancel: '취소',
    close: '닫기',
  },
  en: {
    label: 'English',
    title: '3D MV terms of use',
    terms: [
      'You may record the 3D MVs on this site and post the recordings on platforms in mainland China.',
      'When you post them, do not advertise that 3D MVs can be watched on this site.',
      'Do not post recordings on platforms outside mainland China (X, YouTube and so on), and do not promote them there.',
      'Do not advertise in large group chats or on social media that signing up and logging in here lets people watch 3D MVs.',
    ],
    note: 'You need to agree before you can watch. You can read these terms again at any time from the player or the “个人信息” (profile) page.',
    agree: 'I have read and agree to the above',
    confirm: 'Agree and continue',
    cancel: 'Cancel',
    close: 'Close',
  },
}
const LANGS = Object.keys(TEXTS) as SpoilerLang[]

const terms = useMv3dTerms()
const lang = ref<SpoilerLang>(detectSpoilerLang())
const text = computed(() => TEXTS[lang.value])
const agreed = ref(false)
const asking = computed(() => terms.mode.value === 'agree')

const { onDialogClose } = useModalDialog('termsDialog', () => terms.isOpen.value, terms.close)
// 每次打开都要重新勾选
watch(terms.isOpen, (open) => { if (open) agreed.value = false })
</script>

<template>
  <dialog ref="termsDialog" class="modal modal-bottom sm:modal-middle" :lang="SPOILER_HTML_LANG[lang]" @close="onDialogClose">
    <div class="modal-box max-w-lg">
      <div class="flex items-start gap-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><ScrollText class="h-5 w-5" /></span>
        <h3 class="flex-1 pt-1.5 text-lg font-bold leading-snug">{{ text.title }}</h3>
        <select v-model="lang" class="terms-lang select select-bordered select-xs w-auto shrink-0 bg-base-100" aria-label="Language">
          <option v-for="code in LANGS" :key="code" :value="code">{{ TEXTS[code].label }}</option>
        </select>
      </div>
      <ol class="terms mt-4 space-y-2.5 text-sm leading-6 text-base-content/80">
        <li v-for="(term, index) in text.terms" :key="index"><span class="term-no">{{ index + 1 }}</span><span>{{ term }}</span></li>
      </ol>
      <p class="mt-4 text-xs leading-5 text-base-content/60">{{ text.note }}</p>
      <label v-if="asking" class="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-base-300 bg-base-200/50 p-3">
        <input v-model="agreed" type="checkbox" class="checkbox checkbox-primary checkbox-sm mt-0.5" />
        <span class="text-sm font-medium">{{ text.agree }}</span>
      </label>
      <div class="modal-action">
        <template v-if="asking">
          <button type="button" class="btn btn-ghost" @click="terms.close()">{{ text.cancel }}</button>
          <button type="button" class="btn btn-primary" :disabled="!agreed" @click="terms.agree()">{{ text.confirm }}</button>
        </template>
        <button v-else type="button" class="btn" @click="terms.close()">{{ text.close }}</button>
      </div>
    </div>
    <form method="dialog" class="modal-backdrop"><button>{{ text.cancel }}</button></form>
  </dialog>
</template>

<style scoped>
/* 支持自定义下拉面板的浏览器里，弹出的选项列表要有自己的底色 */
.terms-lang, .terms-lang option { background-color: var(--color-base-100); color: var(--color-base-content); }
.terms-lang::picker(select) { background-color: var(--color-base-100); color: var(--color-base-content); border: 1px solid var(--color-base-300); border-radius: var(--radius-field, .5rem); box-shadow: 0 8px 24px rgb(0 0 0 / .18); }

.terms li { display: grid; grid-template-columns: 1.5rem 1fr; gap: 0.5rem; }
.term-no { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 700; color: var(--color-primary); background: color-mix(in oklab, var(--color-primary) 12%, transparent); }
</style>
