import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { createHead } from '@unhead/vue/client'
import { RouterView } from 'vue-router'
import router from '../../src/router'
import { useMasterStore } from '../../src/stores/master'
import { useSettingsStore } from '../../src/stores/settings'
import '../../src/style.css'
import PlayerBar from '../../src/components/player/PlayerBar.vue'
import { usePlayerStore } from '../../src/stores/player'

const pinia = createPinia()
const withQueue = new URLSearchParams(location.search).has('queue')
if (withQueue) {
  const player = usePlayerStore(pinia)
  player.queue = [1,2].map(id => ({
    musicId:id, vocalId:id, uid:'demo'+id, title:'Demo '+id, composer:'Demo', caption:'Demo',
    vocalType:'original_music', singers:[], vocalAssetbundle:'m'+id, musicAssetbundle:'example', trimStart:0,
  }))
  player.index = 0
}
const store = useMasterStore(pinia)
useSettingsStore(pinia).translationMode = 'off'
const tables = {
  cards: Array.from({ length: 64 }, (_, i) => ({
    id: i+1, characterId: 1, prefix: '晴空速写 ' + (i+1), attr: i%2 ? 'cute' : 'cool',
    assetbundleName: 'example', cardRarityType: 'rarity_2', releaseAt: i===63 ? Date.now()+86400000 : Date.UTC(2025, 6, 1),
    cardParameters: {param1:[1000],param2:[800],param3:[1200]},
  })),
  gameCharacters: [{ id: 1, givenName: '测试角色', unit: 'light_sound' }],
}
store.getMaster = async key => tables[key] || []
await router.replace('/cards?attrs=cute&page=1')
createApp({ render: () => h('div', [h(RouterView,{ key:router.currentRoute.value.path }), withQueue && h(PlayerBar)]) })
  .use(pinia).use(createHead()).use(router).mount('#app')
