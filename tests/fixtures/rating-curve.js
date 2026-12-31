import { createApp, h, reactive } from 'vue'
import { createPinia } from 'pinia'
import Analysis from '../../src/components/rating/RatingAnalysis.vue'
import { usePlayerStore } from '../../src/stores/player'
import '../../src/style.css'
const pinia = createPinia()
usePlayerStore(pinia).trackOf = async musicId => ({musicId,vocalAssetbundle:'0001_01',trimStart:1.7})
const props = window.analysis = reactive({
  source:{key:'local-fixture', musicId:1, load:()=>new Promise(()=>{})},
  title:'练习示例', tags:[],
  chart:{difficulty:'master', relative:[], official:29, combo:10, seconds:100, fcBand:null, ap:null, load:null, hands:0, tags:[], estimate:29.1},
  detail:{start:0, curve:Array.from({length:100},(_,i)=>.3+.2*Math.sin(i/3)+.15*Math.cos(i*1.6)+(i === 7 || i === 55 ? .3 : 0)), windows:[{time:7,tags:[]},{time:55,tags:[]}], peaks:[]},
})
createApp({ render: () => h(Analysis,props) }).use(pinia).mount('#test')
