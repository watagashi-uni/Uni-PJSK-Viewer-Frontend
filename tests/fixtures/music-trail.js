import {createApp,h} from 'vue'
import {createPinia} from 'pinia'
import {createHead} from '@unhead/vue/client'
import {RouterView} from 'vue-router'
import router from '../../src/router'
import {useSettingsStore} from '../../src/stores/settings'
import {useAccountStore} from '../../src/stores/account'
import {useMasterStore} from '../../src/stores/master'
import {usePlayerStore} from '../../src/stores/player'
import '../../src/style.css'

const pinia=createPinia()
const settings=useSettingsStore(pinia)
settings.translationMode='off'
const mode=location.search.slice(1)
const musics=Array.from({length:67},(_,i)=>({
  id:i+1, title:(i===64?'跳过':'晴空练习 ')+(i+1),composer:'Demo',arranger:'Demo',lyricist:'Demo',pronunciation:'demo',
  publishedAt:i===66?Date.now()+86400000:(i+1)*1000,assetbundleName:'example',releaseConditionId:0,
}))
const tables={musics,musicDifficulties:musics.map(m=>({id:m.id,musicId:m.id,musicDifficulty:'master',playLevel:26+m.id%2,totalNoteCount:1})),
  musicVocals:musics.map(m=>({id:m.id,musicId:m.id,musicVocalType:'original_music',caption:'原曲',characters:[],assetbundleName:'m'+m.id}))}
useMasterStore(pinia).getMaster=async key=>tables[key] || []
sessionStorage.setItem('musicsView_state',JSON.stringify({viewMode:mode,searchText:'晴空',sortKey:'id',sortOrder:'asc',selectedDiffType:'master'}))
const player=usePlayerStore(pinia)
window.trial={
  play:()=>player.playTracks([30,44].map(id=>({musicId:id,vocalId:id,title:'Test',caption:'Demo',composer:'Demo',vocalType:'original_music',
    singers:[],vocalAssetbundle:'m'+id,musicAssetbundle:'example',trimStart:0}))),
  snapshot:()=>({queue:player.queue.map(t=>t.uid),current:player.current?.musicId,time:player.sampleTime(),playing:player.isPlaying}),
  change:()=>{useAccountStore(pinia).currentUserId='fixture-2'},
}
await router.replace(mode==='direct'?'/musics/30':'/musics?page=1')
createApp({render:()=>h(RouterView,{key:router.currentRoute.value.path})}).use(pinia).use(createHead()).use(router).mount('#app')
