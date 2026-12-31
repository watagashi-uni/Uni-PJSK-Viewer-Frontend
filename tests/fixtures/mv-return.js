import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { createHead } from '@unhead/vue/client'
import { RouterView } from 'vue-router'
import router from '../../src/router'
import { useMasterStore } from '../../src/stores/master'
import { useWebAccountStore } from '../../src/stores/webAccount'
import { useSettingsStore } from '../../src/stores/settings'
import { rememberMv3d } from '../../src/utils/mv3dReturn'
import Mv3dTermsDialog from '../../src/components/Mv3dTermsDialog.vue'
import Mv3dGateDialog from '../../src/components/Mv3dGateDialog.vue'
import '../../src/style.css'

const mode = location.search.slice(1)
const pinia = createPinia()
const settings = useSettingsStore(pinia)
settings.translationMode = 'off'
settings.defaultVocal = 'original_music'
settings.showSpoilers = false
const store = useMasterStore(pinia)
const account = useWebAccountStore(pinia)
account.status = mode === 'offline' ? 'unreachable' : mode === 'login' ? 'out' : 'in'
account.qq = account.signedIn && mode !== 'bind'
account.accountId = 1
account.login = () => { document.body.dataset.login = '1' }
account.refresh = async () => {
  account.busy = true
  await new Promise(resolve => setTimeout(resolve, 40))
  account.status = 'in'
  account.qq = true
  account.busy = false
}
const music = { id: 7, title: '雨后航线', composer: 'Demo', artist: 'Demo', arranger: 'Demo', lyricist: 'Demo',
  assetbundleName: 'example', releaseConditionId: 0, publishedAt: mode === 'early' ? Date.now() + 86400000 : 0 }
const vocal = {id: 2, musicId: 7, musicVocalType: 'original_music', caption: '原曲', characters: [], assetbundleName: 'example'}
const tables = {
  musics: mode === 'gone' ? [] : [music],
  limitedTimeMusics: mode === 'expired' ? [{musicId: 7, startAt: 1, endAt: 2}] : [],
  musicVocals: mode === 'live' ? [{...vocal, id: 1, musicVocalType: 'connect_live', caption: 'Connect Live'}, vocal] : [vocal],
}
store.getMaster = async key => tables[key] || []
sessionStorage.removeItem('mv3dReturn')
if (mode !== 'plain') rememberMv3d(mode === 'different' ? 8 : 7)
if (mode === 'missing') localStorage.setItem('mv3dSongs',JSON.stringify({7:123}))
await router.replace('/musics/7')
createApp({ render: () => [h(RouterView, {key: router.currentRoute.value.path}),h(Mv3dTermsDialog),h(Mv3dGateDialog)] })
  .use(pinia).use(createHead()).use(router).mount('#app')
