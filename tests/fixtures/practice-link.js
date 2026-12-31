import {createApp, h, reactive} from 'vue'
import {createPinia} from 'pinia'
import { useMasterStore } from '../../src/stores/master'
import PracticeLink from '../../src/components/rating/PracticeLink.vue'
import '../../src/style.css'

const pinia = createPinia()
const vocal = (musicId,assetbundleName,musicVocalType='sekai',id=musicId*10) =>
  ({musicId,assetbundleName,musicVocalType,id,caption:'模拟',characters:[]})
const tables = {
  musics:[1,3,4,5,6,7,8].map(id=>({id,title:'练习样本',composer:'Demo',filterSec:1.7,assetbundleName:'demo'})),
  musicVocals:[
    vocal(1,'0001_01'), vocal(4,''), vocal(5,'live_recording','connect_live'),
    vocal(6,'bad name'), vocal(6,'alternate','original_song',61), vocal(7,'bad/source'),
    {...vocal(8,'future'),archivePublishedAt:Date.now()+86400000},
  ],
}
useMasterStore(pinia).getMaster=async key=>tables[key]||[]
window.practice = reactive({musicId:1, difficulty:'master', title:'练习示例', from:7, to:9})
createApp({render:()=>h(PracticeLink,window.practice)}).use(pinia).mount('#test')
