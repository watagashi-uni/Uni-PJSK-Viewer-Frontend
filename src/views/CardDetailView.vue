<script setup lang="ts">
import { displayImageUrl } from '@/utils/derivedAssets'
import { ref, onMounted, computed } from 'vue'
import { useSeoMeta, useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import { useBackToList } from '@/composables/useBackToList'
import { useMasterStore } from '@/stores/master'
import { useSettingsStore } from '@/stores/settings'
import AssetImage from '@/components/AssetImage.vue'
import CardTrailNav from '@/components/CardTrailNav.vue'
import SekaiCard from '@/components/SekaiCard.vue'
import { BookOpen, ChevronLeft, ScrollText, Zap, Link2, Shirt, Calendar, Gift } from 'lucide-vue-next'
import { isTrainedOnlyCard } from '@/utils/card'
import ZhText from '@/components/ZhText.vue'
import { useCharacterName } from '@/composables/useCharacterName'
import { useZh } from '@/composables/useZh'
import StorySummaryPanel from '@/components/StorySummaryPanel.vue'
import SpoilerHidden from '@/components/SpoilerHidden.vue'
import { useSpoilerWatermark } from '@/composables/useSpoilerWatermark'

interface Card {
  id: number
  initialSpecialTrainingStatus?: string
  characterId: number
  cardRarityType: string
  attr: string
  prefix: string
  assetbundleName: string
  releaseAt: number
  skillId: number
  specialTrainingSkillId?: number
  cardSkillName: string
  gachaPhrase?: string
  specialTrainingSkillName?: string
  cardParameters: any
  specialTrainingPower1BonusFixed: number
  specialTrainingPower2BonusFixed: number
  specialTrainingPower3BonusFixed: number
}

interface ResourceBoxDetail {
  resourceType: string
  resourceId: number
}

interface ResourceBox {
  id: number
  resourceBoxPurpose: string
  details: ResourceBoxDetail[]
}

interface GachaCeilExchange {
  resourceBoxId: number
  gachaCeilExchangeLabelType: string
}

interface GachaCeilExchangeSummary {
  gachaCeilExchanges: GachaCeilExchange[]
}

interface Character {
  id: number
  firstName?: string
  givenName: string
}

interface CardCostumeLink {
  cardId: number
  costume3dId: number
}

interface EventCardLink {
  cardId: number
  eventId: number
}

interface RelatedEvent {
  id: number
  name: string
  assetbundleName: string
  startAt: number
  aggregateAt: number
}

interface RelatedGacha {
  id: number
  name: string
  assetbundleName: string
  startAt: number
  endAt: number
  gachaPickups?: { cardId: number }[]
}

interface SkillEffectDetail {
  level: number
  activateEffectDuration?: number
  activateEffectValue: number
}

interface SkillEnhance {
  activateEffectValue: number
}

interface SkillEffect {
  id: number
  activateCharacterRank?: number
  activateUnitCount?: number
  skillEffectDetails: SkillEffectDetail[]
  skillEnhance?: SkillEnhance
}

interface Skill {
  id: number
  descriptionSpriteName: string
  description: string
  skillEffects: SkillEffect[]
}

const { characterName } = useCharacterName()
const route = useRoute()
const masterStore = useMasterStore()
const settingsStore = useSettingsStore()
const zhSkills = useZh('skills')

const cardId = computed(() => Number(route.params.id))
const card = ref<Card | null>(null)
// 显示未公开内容时加剧透水印，判断与剧透过滤使用同一个时间
const spoilerHidden = useSpoilerWatermark(() => !!card.value && card.value.releaseAt > Date.now())
const character = ref<Character | null>(null)
const skill = ref<Skill | null>(null)
const trainedSkill = ref<Skill | null>(null)
const resourceBoxes = ref<ResourceBox[]>([])
const gachaCeilExchangeSummaries = ref<GachaCeilExchangeSummary[]>([])
const isLoading = ref(true)
const isCardTypeLoading = ref(true)
const showNormalCutout = ref(true)
const showTrainedCutout = ref(true)

const limitType = ref<false | 'limited' | 'fes'>(false)

// 关联内容：衣装 / 当期活动 / 出现卡池
const hasCostume = ref(false)
const relatedEvents = ref<RelatedEvent[]>([])
const relatedGachas = ref<RelatedGacha[]>([])
const showAllGachas = ref(false)

const displayedGachas = computed(() => {
  return showAllGachas.value ? relatedGachas.value : relatedGachas.value.slice(0, 6)
})

const assetsHost = computed(() => settingsStore.assetsHost)

// Sliders states
const skillLevel = ref(1)
const maxSkillLevel = ref(1)

const charaRank = ref(1)
const maxCharaRank = ref(1)

// Removed computed side-effects and replaced with separate reactive states
const charaRankNecessaryNormal = ref(false)
const unitCountNecessaryNormal = ref(false)
const charaRankNecessaryTrained = ref(false)
const unitCountNecessaryTrained = ref(false)

const unitCount = ref(2)
const unitCountMax = ref(4)
const cardLevel = ref(1)
const maxNormalLevel = ref(1)
const maxTrainedLevel = ref(1)
const masterRank = ref(0)
const cardEpisodes = ref<any[]>([])
// 剧情页只列出已实装（或打开了剧透）的卡，链接与它保持一致
const storyEpisodes = computed(() => {
  if (!card.value || !(settingsStore.showSpoilers || (card.value.releaseAt || 0) <= Date.now())) return []
  return cardEpisodes.value.filter((episode: any) => episode.scenarioId)
})

const masterRankRewards = [0, 50, 100, 150, 200]
const cardRarityTypeToRarity: Record<string, number> = {
  rarity_1: 0,
  rarity_2: 1,
  rarity_3: 2,
  rarity_4: 3,
  rarity_birthday: 4
}




const isTrainingType = computed(() => {
  return card.value?.cardRarityType === 'rarity_3' || card.value?.cardRarityType === 'rarity_4'
})

// 获得时即为特训后的卡：没有特训前的卡面、立绘和缩略图
const trainedOnly = computed(() => isTrainedOnlyCard(card.value))

function findResourceBoxIdByCardId(cardId: number): number | null {
  for (const box of resourceBoxes.value) {
    if (box.resourceBoxPurpose === 'gacha_ceil_exchange') {
      for (const detail of box.details || []) {
        if (detail.resourceType === 'card' && detail.resourceId === cardId) {
          return box.id
        }
      }
    }
  }
  return null
}

function getCardLimitType(cardId: number): false | 'limited' | 'fes' {
  const resourceBoxId = findResourceBoxIdByCardId(cardId)
  if (!resourceBoxId) return false
  
  for (const summary of gachaCeilExchangeSummaries.value) {
    for (const exchange of summary.gachaCeilExchanges || []) {
      if (exchange.resourceBoxId === resourceBoxId) {
        const labelType = exchange.gachaCeilExchangeLabelType
        if (labelType === 'limited' || labelType === 'fes') {
          return labelType
        }
      }
    }
  }
  return false
}

const cardTypeLabel = computed(() => {
  if (!card.value) return '普通卡'
  if (card.value.cardRarityType === 'rarity_birthday') return '生日限定卡'
  if (isCardTypeLoading.value) return '加载中...'
  
  if (limitType.value === 'fes') return 'FES限定卡'
  if (limitType.value === 'limited') return '限定卡'
  return '普通卡'
})

const getPowerElement = (paramType: string) => {
  if (!card.value) return 0
  let baseObj = card.value.cardParameters
  if (!baseObj) return 0
  let p = 0
  if (Array.isArray(baseObj)) {
    p = baseObj.find((elem: any) => elem.cardParameterType === paramType && elem.cardLevel === cardLevel.value)?.power || 0
  } else {
      if(baseObj[paramType] && baseObj[paramType][cardLevel.value - 1]) {
          p = baseObj[paramType][cardLevel.value - 1]
      }
  }
  let trainingBonus = 0
  if (cardLevel.value > maxNormalLevel.value) {
    if (paramType === 'param1') trainingBonus = card.value.specialTrainingPower1BonusFixed || 0
    if (paramType === 'param2') trainingBonus = card.value.specialTrainingPower2BonusFixed || 0
    if (paramType === 'param3') trainingBonus = card.value.specialTrainingPower3BonusFixed || 0
  }
  let episodeBonus = 0
  if (cardEpisodes.value[0]) {
    if (paramType === 'param1') episodeBonus += cardEpisodes.value[0].power1BonusFixed || 0
    if (paramType === 'param2') episodeBonus += cardEpisodes.value[0].power2BonusFixed || 0
    if (paramType === 'param3') episodeBonus += cardEpisodes.value[0].power3BonusFixed || 0
  }
  if (cardEpisodes.value[1]) {
    if (paramType === 'param1') episodeBonus += cardEpisodes.value[1].power1BonusFixed || 0
    if (paramType === 'param2') episodeBonus += cardEpisodes.value[1].power2BonusFixed || 0
    if (paramType === 'param3') episodeBonus += cardEpisodes.value[1].power3BonusFixed || 0
  }
  let masterBonus = masterRank.value * (masterRankRewards[cardRarityTypeToRarity[card.value.cardRarityType] || 0] || 0)
  return p + trainingBonus + episodeBonus + masterBonus
}

const totalPower = computed(() => {
  const perf = getPowerElement("param1")
  const tech = getPowerElement("param2")
  const stam = getPowerElement("param3")
  return { perf, tech, stam, total: perf + tech + stam }
})

// Unified parse skill function to avoid mutating reactive vars in computed
// 译文保留了 {{n;v}} 占位符，传入译文就能套用同样的数值
const parseSkill = (skillObj: Skill | null, isTrained: boolean, text?: string) => {
  if (!skillObj) return '-'
  
  const skillInfo = text ?? skillObj.description
  const singleRegExp = /\{\{(\d+);(\w+)\}\}/g
  const doubleRegExp = /\{\{(\d+),(\d+);(\w+)\}\}/g

  let newSkillInfo = String(skillInfo)
  let _charaRankNecessary = false
  let _unitCountNecessary = false

  newSkillInfo = newSkillInfo.replace(singleRegExp, (match, p1, p2) => {
    const effect = skillObj.skillEffects.find(elem => elem.id === Number(p1))
    if (effect) {
      const detail = effect.skillEffectDetails.find(d => d.level === skillLevel.value)
      if (detail) {
        switch (p2) {
          case 'd':
            return String(detail.activateEffectDuration || 0)
          case 'v':
            return String(detail.activateEffectValue)
          case 'e':
            if (effect.skillEnhance?.activateEffectValue)
              return String(effect.skillEnhance.activateEffectValue)
            break
          case 'm':
            if (effect.skillEnhance?.activateEffectValue)
              return String(effect.skillEnhance.activateEffectValue * 5 + detail.activateEffectValue)
            break
        }
      }
    } else if (p2 === 'c' && character.value) {
      return characterName(character.value)
    }
    return match
  })

  newSkillInfo = newSkillInfo.replace(doubleRegExp, (match, p1, p2, p3) => {
    switch (p3) {
      case 'r': {
        _charaRankNecessary = true
        const effectsInRange = skillObj.skillEffects.filter(elem => elem.id >= Number(p1) && elem.id <= Number(p2))
        const minRank = effectsInRange[0]?.activateCharacterRank
        if (minRank) {
          if (charaRank.value < minRank) {
            return '# 角色等级不足 #'
          }
          const targetEffect = [...effectsInRange].reverse().find(elem => elem.activateCharacterRank != null && elem.activateCharacterRank <= charaRank.value)
          
          if (targetEffect) {
            const detail = targetEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            return String(detail?.activateEffectValue || 0)
          } else {
            return '0'
          }
        }
        break
      }
      case 's': {
        _charaRankNecessary = true
        const baseSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p1))
        const effectsInRange = skillObj.skillEffects.filter(elem => elem.id > Number(p1) && elem.id <= Number(p2))
        const minRank = effectsInRange[0]?.activateCharacterRank
        
        if (minRank) {
          if (charaRank.value < minRank) {
            return '# 角色等级不足 #'
          }
          const targetEffect = [...effectsInRange].reverse().find(elem => elem.activateCharacterRank != null && elem.activateCharacterRank <= charaRank.value)
          
          if (baseSkillEffect && targetEffect) {
            const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            const currentDetail = targetEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            return String((baseDetail?.activateEffectValue || 0) + (currentDetail?.activateEffectValue || 0))
          } else if (baseSkillEffect) {
            const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            return String(baseDetail?.activateEffectValue || 0)
          } else {
            return '0'
          }
        }
        break
      }
      case 'v': {
        const baseSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p1))
        const maxRank = skillObj.skillEffects.find(elem => elem.id === Number(p2))?.activateCharacterRank
        if (maxRank) {
          const currentEffect = skillObj.skillEffects.find(elem => elem.activateCharacterRank === maxRank)
          if (baseSkillEffect && currentEffect) {
            const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            const currentDetail = currentEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            return String((baseDetail?.activateEffectValue || 0) + (currentDetail?.activateEffectValue || 0))
          }
        }
        break
      }
      case 'u': {
        _unitCountNecessary = true
        if (unitCount.value > 0) {
          const baseSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p1))
          const unitSkillEffect = skillObj.skillEffects.find(elem => elem.activateUnitCount === unitCount.value)
          if (baseSkillEffect && unitSkillEffect) {
            const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            const currentDetail = unitSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
            return String((baseDetail?.activateEffectValue || 0) + (currentDetail?.activateEffectValue || 0))
          }
        } else {
            const baseSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p1));
            if (baseSkillEffect) {
                const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value);
                return String(baseDetail?.activateEffectValue || 0);
            }
        }
        break
      }
      case 'o': {
        const baseSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p1))
        const enhanceSkillEffect = skillObj.skillEffects.find(elem => elem.id === Number(p2))
        if (baseSkillEffect && enhanceSkillEffect) {
          const baseDetail = baseSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
          const currentDetail = enhanceSkillEffect.skillEffectDetails.find(d => d.level === skillLevel.value)
          return String((baseDetail?.activateEffectValue || 0) + (currentDetail?.activateEffectValue || 0))
        }
        break
      }
    }
    return match
  })
  if (isTrained) {
    charaRankNecessaryTrained.value = _charaRankNecessary
    unitCountNecessaryTrained.value = _unitCountNecessary
  } else {
    charaRankNecessaryNormal.value = _charaRankNecessary
    unitCountNecessaryNormal.value = _unitCountNecessary
  }

  return newSkillInfo
}

const parsedDescription = computed(() => parseSkill(skill.value, false))
const parsedTrainedDescription = computed(() => parseSkill(trainedSkill.value, true))
const parsedDescriptionZh = computed(() => {
  const zh = zhSkills.t('description', skill.value?.description)
  return zh ? parseSkill(skill.value, false, zh) : null
})
const parsedTrainedDescriptionZh = computed(() => {
  const zh = zhSkills.t('description', trainedSkill.value?.description)
  return zh ? parseSkill(trainedSkill.value, true, zh) : null
})

// Show sliders if normal OR trained skill needs it
const showCharaRankSlider = computed(() => charaRankNecessaryNormal.value || charaRankNecessaryTrained.value)
const showUnitCountSlider = computed(() => unitCountNecessaryNormal.value || unitCountNecessaryTrained.value)

const coverUrl = computed(() => {
  if (!card.value) return ''
  return `${assetsHost.value}/startapp/character/member/${card.value.assetbundleName}/card_normal.jpg`
})

const trainedCoverUrl = computed(() => {
  if (!card.value) return ''
  return `${assetsHost.value}/startapp/character/member/${card.value.assetbundleName}/card_after_training.jpg`
})

function formatDate(timestamp: number): string {
  const date = new Date(timestamp)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
}

function formatDateShort(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
}

// 卡池小图直接用首页 banner（老卡池没有 logo）；banner 也没有的显示占位
// banner 缺失时回退 logo（logo 按 assetbundleName 必然存在）；复用他池 assetbundleName 的池必无 banner
const gachaImgStage = ref<Record<number, number>>({})

function gachaImgSrc(gacha: RelatedGacha): string | undefined {
  const urls: string[] = []
  if (gacha.assetbundleName === `ab_gacha_${gacha.id}`) {
    urls.push(`${assetsHost.value}/startapp/home/banner/banner_gacha${gacha.id}/banner_gacha${gacha.id}.png`)
  }
  urls.push(`${assetsHost.value}/ondemand/gacha/${gacha.assetbundleName}/logo/logo.png`)
  return urls[gachaImgStage.value[gacha.id] ?? 0]
}

function eventBannerUrl(event: RelatedEvent): string {
  return `${assetsHost.value}/startapp/home/banner/${event.assetbundleName}/${event.assetbundleName}.png`
}

async function loadRelatedData() {
  if (!card.value) return
  const id = card.value.id
  try {
    const [cardCostumesData, eventCardsData, eventsData, gachasData] = await Promise.all([
      masterStore.getMaster<CardCostumeLink>('cardCostume3ds'),
      masterStore.getMaster<EventCardLink>('eventCards'),
      masterStore.getMaster<RelatedEvent>('events'),
      masterStore.getMaster<RelatedGacha>('gachas'),
    ])
    hasCostume.value = cardCostumesData.some(l => l.cardId === id)

    const eventIds = new Set(eventCardsData.filter(l => l.cardId === id).map(l => l.eventId))
    relatedEvents.value = eventsData
      .filter(e => eventIds.has(e.id))
      .sort((a, b) => a.startAt - b.startAt)

    relatedGachas.value = gachasData
      .filter(g => g.gachaPickups?.some(p => p.cardId === id))
      .sort((a, b) => a.startAt - b.startAt)
  } catch (error) {
    console.error('加载卡片关联内容失败:', error)
  }
}

async function loadCardTypeData() {
  isCardTypeLoading.value = true
  try {
    const [resourceBoxesData, gachaCeilExchangeSummariesData] = await Promise.all([
      masterStore.getMaster<ResourceBox>('resourceBoxes'),
      masterStore.getMaster<GachaCeilExchangeSummary>('gachaCeilExchangeSummaries'),
    ])
    resourceBoxes.value = resourceBoxesData
    gachaCeilExchangeSummaries.value = gachaCeilExchangeSummariesData
    
    if (card.value) {
      limitType.value = getCardLimitType(card.value.id)
    }
  } catch (error) {
    console.error('加载卡片类型数据失败:', error)
  } finally {
    isCardTypeLoading.value = false
  }
}

async function loadData() {
  isLoading.value = true
  showNormalCutout.value = true
  showTrainedCutout.value = true
  try {
    const [cardsData, charactersData, skillsData, raritiesData, charaRanksData, cardEpisodesData] = await Promise.all([
      masterStore.getMaster<Card>('cards'),
      masterStore.getMaster<Character>('gameCharacters'),
      masterStore.getMaster<Skill>('skills'),
      masterStore.getMaster<any>('cardRarities'),
      masterStore.getMaster<any>('characterRanks'),
      masterStore.getMaster<any>('cardEpisodes'),
    ])
    
    card.value = cardsData.find(c => c.id === cardId.value) || null
    
    if (card.value) {
      character.value = charactersData.find(c => c.id === card.value!.characterId) || null
      skill.value = skillsData.find(s => s.id === card.value!.skillId) || null
      
      if (card.value.specialTrainingSkillId) {
          trainedSkill.value = skillsData.find(s => s.id === card.value!.specialTrainingSkillId!) || null
      }
      
      const rarityInfo = raritiesData.find((r: any) => r.cardRarityType === card.value!.cardRarityType)
      if (rarityInfo) {
        maxNormalLevel.value = rarityInfo.maxLevel
        maxTrainedLevel.value = rarityInfo.trainingMaxLevel || rarityInfo.maxLevel
        cardLevel.value = maxTrainedLevel.value
        maxSkillLevel.value = skill.value?.skillEffects[0]?.skillEffectDetails[skill.value.skillEffects[0].skillEffectDetails.length - 1]?.level || rarityInfo.maxSkillLevel || 1
        skillLevel.value = maxSkillLevel.value
      }

      const ranks = charaRanksData.filter((c: any) => c.characterId === card.value!.characterId)
      maxCharaRank.value = ranks.length > 0 ? Math.max(...ranks.map((r: any) => r.characterRank)) : 1
      charaRank.value = maxCharaRank.value

      cardEpisodes.value = cardEpisodesData.filter((e: any) => e.cardId === card.value!.id)
    }
  } catch (error) {
    console.error('加载卡片详情失败:', error)
  } finally {
    isLoading.value = false
  }
  // Initialize parsing correctly with Watcher effect to avoid computed side effects

  loadCardTypeData()
  loadRelatedData()
}

const defaultTitle = 'Uni PJSK Viewer'

const pageTitle = computed(() => {
  if (!spoilerHidden.value && card.value && character.value) {
    const charName = (character.value.firstName || '') + character.value.givenName
    return `[${card.value.prefix}] ${charName} - Uni PJSK Viewer`
  } else if (!spoilerHidden.value && card.value) {
    return `[${card.value.prefix}] - Uni PJSK Viewer`
  }
  return defaultTitle
})

const pageDescription = computed(() => {
  if (!spoilerHidden.value && card.value && character.value) {
    let rarityLabel = card.value.cardRarityType.replace('rarity_', '')
    if (rarityLabel === 'birthday') rarityLabel = '生日限定'
    else rarityLabel = rarityLabel + '星'

    const charName = (character.value.firstName || '') + character.value.givenName
    return `世界计划（PJSK / Project SEKAI）卡牌 [${card.value.prefix}] ${charName}。稀有度：${rarityLabel}。此页面提供详细的满级属性、技能和卡面插画资源。`
  }
  return '查看世界计划（PJSK / Project SEKAI）的卡牌详细数据，包括插画和技能等。'
})

const pageImage = computed(() => {
  if (!spoilerHidden.value && card.value) {
    return trainedOnly.value ? trainedCoverUrl.value : coverUrl.value
  }
  return ''
})

useSeoMeta({
  title: pageTitle,
  description: pageDescription,
  ogTitle: pageTitle,
  ogDescription: pageDescription,
  ogImage: pageImage,
  twitterCard: 'summary_large_image',
})

const pageKeywords = computed(() => {
  if (!spoilerHidden.value && card.value && character.value) {
    const charName = (character.value.firstName || '') + character.value.givenName
    return `世界计划, PJSK, Project SEKAI, ${charName}, ${card.value.prefix}, 卡面插画, 属性技能, 初音未来`
  }
  return '世界计划, PJSK, Project SEKAI, 游戏卡牌, 资源'
})

useHead({
  meta: [
    { name: 'keywords', content: pageKeywords }
  ]
})

// 上一页是列表时后退以保留筛选与页码，否则打开列表
const goBack = useBackToList('/cards')

onMounted(loadData)
</script>

<template>
  <div>
    <!-- 加载中 -->
    <div v-if="isLoading" class="flex justify-center py-20">
      <span class="loading loading-spinner loading-lg text-primary"></span>
    </div>

    <SpoilerHidden v-else-if="spoilerHidden" text="这张卡面还没有公开。" @back="goBack" />

    <!-- 卡片详情 -->
    <template v-else-if="card">
      <!-- 顶部导航 -->
      <div class="mb-4 max-w-4xl mx-auto flex flex-wrap gap-2 items-center justify-between">
        <button type="button" class="back-link" @click="goBack">
          <ChevronLeft class="w-4 h-4" /> 返回卡片列表
        </button>
        <CardTrailNav :id="card.id" />
      </div>

      <div class="card bg-base-100 max-w-4xl mx-auto animate-fade-in-up overflow-hidden">
        <div class="card-body">
          <!-- 标题区域 -->
          <div class="text-center pb-4 mb-4">
            <h1 class="text-2xl font-bold flex items-center justify-center gap-3">
              <img 
                :src="`/newcard/attr_icon_${card.attr}.png`" 
                :alt="card.attr"
                class="w-9 h-9"
                @error="($event.target as HTMLImageElement).style.display = 'none'"
              />
              <span class="min-w-0"><ZhText :text="card.prefix" table="cards" path="prefix" sub-class="text-base mt-1" /></span>
            </h1>
            <p class="text-lg text-base-content/70 mt-1 mb-4 border-b border-base-200 pb-4">
              {{ characterName(character) }}
            </p>
            
            <div class="flex justify-center gap-6 mt-4 opacity-90">
              <div v-if="!trainedOnly" class="w-20 hover:shadow-xl transition-all duration-300 rounded-lg overflow-hidden shrink-0 mt-2">
                <SekaiCard :card="card" :trained="false" />
              </div>
              <div v-if="isTrainingType" class="w-20 hover:shadow-xl transition-all duration-300 rounded-lg overflow-hidden shrink-0 mt-2">
                <SekaiCard :card="card" :trained="true" />
              </div>
            </div>
          </div>



          <!-- 信息区域 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <!-- 卡片信息 -->
            <div class="bg-base-200 rounded-xl p-5">
              <h3 class="font-semibold text-primary mb-4 flex items-center gap-2">
                <ScrollText class="w-5 h-5 text-primary" /> 技能信息
              </h3>
              <!-- 技能滑块 -->
              <div class="space-y-4 mb-6">
                <div class="flex items-center">
                  <span class="w-24 text-sm font-medium">技能等级</span>
                  <input v-model.number="skillLevel" type="range" :min="1" :max="maxSkillLevel" class="range range-xs range-primary flex-1" />
                  <span class="ml-2 w-8 text-sm">{{ skillLevel }}</span>
                </div>
                <div v-if="showCharaRankSlider" class="flex items-center">
                  <span class="w-24 text-sm font-medium">角色等级</span>
                  <input v-model.number="charaRank" type="range" :min="1" :max="maxCharaRank" class="range range-xs range-primary flex-1" />
                  <span class="ml-2 w-8 text-sm">{{ charaRank }}</span>
                </div>
                <div v-if="showUnitCountSlider" class="flex items-center">
                  <span class="w-24 text-sm font-medium">同队人数</span>
                  <input v-model.number="unitCount" type="range" :min="0" :max="unitCountMax" class="range range-xs range-primary flex-1" />
                  <span class="ml-2 w-8 text-sm">{{ unitCount }}</span>
                </div>
              </div>



              <!-- 普通技能 -->
              <div class="space-y-2 text-sm border-t border-base-300 pt-4 mt-4">
                <p><span class="font-medium">技能名{{ !!card?.specialTrainingSkillId ? ' (特训前)' : '' }}：</span><ZhText v-if="card?.cardSkillName" :text="card.cardSkillName" table="cards" path="cardSkillName" layout="inline" /><template v-else>-</template></p>
                <div class="flex mt-1">
                  <span class="font-medium whitespace-nowrap">技能效果{{ !!card?.specialTrainingSkillId ? ' (特训前)' : '' }}：</span>
                  <span><ZhText :text="parsedDescription" :zh="parsedDescriptionZh" /></span>
                </div>
              </div>

              <!-- 特训技能 -->
              <div v-if="!!card?.specialTrainingSkillId" class="space-y-2 text-sm border-t border-base-300 pt-4 mt-4">
                <p><span class="font-medium">技能名 (特训后)：</span><ZhText v-if="card?.specialTrainingSkillName" :text="card.specialTrainingSkillName" table="cards" path="specialTrainingSkillName" layout="inline" /><template v-else>-</template></p>
                <div class="flex mt-1">
                  <span class="font-medium whitespace-nowrap">技能效果 (特训后)：</span>
                  <span><ZhText :text="parsedTrainedDescription" :zh="parsedTrainedDescriptionZh" /></span>
                </div>
              </div>

              <!-- 卡片类型 & 实装时间 -->
              <div class="space-y-2 text-sm border-t border-base-300 pt-4 mt-4 text-base-content/80">
                <p v-if="card?.gachaPhrase && card.gachaPhrase !== '-'"><span class="font-medium text-base-content">招募台词：</span><ZhText :text="card.gachaPhrase" table="cards" path="gachaPhrase" /></p>
                <p><span class="font-medium text-base-content">卡片类型：</span>{{ cardTypeLabel }}</p>
                <p v-if="trainedOnly"><span class="font-medium text-base-content">特训：</span>获得时即为特训后，没有特训前形态</p>
                <p><span class="font-medium text-base-content">实装时间：</span>{{ card?.releaseAt ? formatDate(card.releaseAt) : '-' }}</p>
              </div>

              <!-- 卡面剧情：剧情页的卡面标签支持直接打开某一话 -->
              <div v-if="storyEpisodes.length" class="border-t border-base-300 pt-4 mt-4">
                <p class="font-medium text-sm mb-2 flex items-center gap-1.5"><BookOpen class="w-4 h-4 text-primary" aria-hidden="true" />卡面剧情</p>
                <div class="flex flex-wrap gap-2">
                  <RouterLink
                    v-for="episode in storyEpisodes"
                    :key="episode.id"
                    :to="{ path: '/stories', query: { tab: 'card', story: String(card.id), episode: String(episode.id) } }"
                    class="btn btn-sm btn-outline btn-primary h-auto min-h-8 py-1 text-left font-normal"
                  >
                    <span class="flex flex-col items-start leading-tight"><ZhText :text="episode.title" table="cardEpisodes" path="title" sub-class="text-[11px]" /></span>
                  </RouterLink>
                </div>
                <StorySummaryPanel :story-key="`card_${card.id}`" heading="卡面剧情梗概" :to="`/stories?tab=card&story=${card.id}`" link-text="阅读卡面剧情" class="mt-3" />
              </div>
            </div>
            
            <!-- 能力值 -->
            <div class="bg-base-200 rounded-xl p-5">
              <h3 class="font-semibold text-primary mb-4 flex items-center gap-2">
                <Zap class="w-5 h-5 text-primary" /> 综合力
              </h3>
              <!-- 综合力滑块 -->
              <div class="space-y-6 mb-6">
                <div class="flex items-center">
                  <span class="w-24 text-sm font-medium">卡牌等级</span>
                  <input v-model.number="cardLevel" type="range" :min="1" :max="maxTrainedLevel" class="range range-xs range-secondary flex-1" />
                  <span class="ml-2 w-8 text-sm">{{ cardLevel }}</span>
                </div>
                <div class="flex items-center">
                  <span class="w-24 text-sm font-medium">突破</span>
                  <input v-model.number="masterRank" type="range" :min="0" :max="5" class="range range-xs range-secondary flex-1" />
                  <span class="ml-2 w-8 text-sm">{{ masterRank }}</span>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2 sm:gap-3 mt-4 border-t border-base-300 pt-4">
                <div class="bg-base-100 rounded-lg p-2 sm:p-3 text-center min-w-0">
                  <div class="text-[11px] sm:text-xs text-base-content/60 truncate">Performance</div>
                  <div class="text-base sm:text-lg font-bold text-primary truncate">{{ totalPower.perf }}</div>
                </div>
                <div class="bg-base-100 rounded-lg p-2 sm:p-3 text-center min-w-0">
                  <div class="text-[11px] sm:text-xs text-base-content/60 truncate">Technique</div>
                  <div class="text-base sm:text-lg font-bold text-primary truncate">{{ totalPower.tech }}</div>
                </div>
                <div class="bg-base-100 rounded-lg p-2 sm:p-3 text-center min-w-0">
                  <div class="text-[11px] sm:text-xs text-base-content/60 truncate">Stamina</div>
                  <div class="text-base sm:text-lg font-bold text-primary truncate">{{ totalPower.stam }}</div>
                </div>
              </div>
              <div class="bg-base-100 rounded-lg p-3 text-center mt-3 w-full">
                <div class="text-xs text-base-content/60">总综合力</div>
                <div class="text-xl font-bold">{{ totalPower.total }}</div>
              </div>
              <p class="text-xs text-base-content/60 mt-3 flex items-center gap-1 justify-center">注：前篇和后篇看完的值</p>
            </div>
          </div>

          <!-- 关联内容 -->
          <div v-if="hasCostume || relatedEvents.length > 0 || relatedGachas.length > 0" class="bg-base-200 rounded-xl p-5 mt-6">
            <h3 class="font-semibold text-primary mb-4 flex items-center gap-2">
              <Link2 class="w-5 h-5" /> 关联内容
            </h3>

            <!-- 关联衣装 -->
            <div v-if="hasCostume" class="mb-4">
              <RouterLink :to="`/costumes/card/${card.id}`" class="btn btn-sm btn-primary btn-outline gap-2">
                <Shirt class="w-4 h-4" /> 查看关联衣装
              </RouterLink>
            </div>

            <!-- 当期活动 -->
            <div v-if="relatedEvents.length > 0" class="space-y-2 mb-4">
              <p class="text-sm font-medium flex items-center gap-1.5">
                <Calendar class="w-4 h-4" /> 当期活动
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <RouterLink
                  v-for="event in relatedEvents"
                  :key="event.id"
                  :to="`/events/${event.id}`"
                  class="flex min-w-0 items-center gap-3 bg-base-100 rounded-lg p-2 hover:shadow-md transition-all group"
                >
                  <AssetImage
                    :src="eventBannerUrl(event)"
                    :alt="event.name"
                    class="h-12 rounded object-contain shrink-0 group-hover:scale-[1.02] transition-transform"
                  />
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium truncate"><ZhText :text="event.name" table="events" path="name" main-class="block truncate" sub-class="text-xs" /></p>
                    <p class="text-xs text-base-content/60">
                      {{ formatDateShort(event.startAt) }} ~ {{ formatDateShort(event.aggregateAt) }}
                    </p>
                  </div>
                </RouterLink>
              </div>
            </div>

            <!-- 出现卡池 -->
            <div v-if="relatedGachas.length > 0" class="space-y-2">
              <p class="text-sm font-medium flex items-center gap-1.5">
                <Gift class="w-4 h-4" /> 出现卡池
                <span class="text-xs text-base-content/50">共 {{ relatedGachas.length }} 个</span>
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <RouterLink
                  v-for="(gacha, index) in displayedGachas"
                  :key="gacha.id"
                  :to="`/gachas/${gacha.id}`"
                  class="flex min-w-0 items-center gap-3 bg-base-100 rounded-lg p-2 hover:shadow-md transition-all"
                >
                  <AssetImage
                    v-if="gachaImgSrc(gacha)"
                    :src="gachaImgSrc(gacha)!"
                    :alt="gacha.name"
                    class="h-10 w-24 object-contain shrink-0"
                    @error="gachaImgStage[gacha.id] = (gachaImgStage[gacha.id] ?? 0) + 1"
                  />
                  <div v-else class="h-10 w-24 shrink-0 flex items-center justify-center">
                    <Gift class="w-5 h-5 text-base-content/20" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium truncate"><ZhText :text="gacha.name" table="gachas" path="name" main-class="block truncate" sub-class="text-xs" /></p>
                    <p class="text-xs text-base-content/60">
                      {{ formatDateShort(gacha.startAt) }} ~ {{ formatDateShort(gacha.endAt) }}
                    </p>
                  </div>
                  <span v-if="index === 0" class="badge badge-primary badge-sm shrink-0">初出</span>
                </RouterLink>
              </div>
              <button
                v-if="relatedGachas.length > 6"
                class="btn btn-ghost btn-xs"
                @click="showAllGachas = !showAllGachas"
              >
                {{ showAllGachas ? '收起' : `展开全部 ${relatedGachas.length} 个卡池` }}
              </button>
            </div>
          </div>

          <!-- 卡面图片 -->
          <div class="mt-8 space-y-8">
            <!-- 普通卡面 + 头像（只有特训后形态的卡没有这一组） -->
            <div v-if="!trainedOnly" class="flex justify-center items-center gap-4 flex-wrap flex-col">
              <div class="flex justify-center items-end gap-4 max-w-full">
                <a 
                  :href="coverUrl.replace('.jpg', '.png')" 
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 min-w-0 flex-shrink"
                >
                  <AssetImage 
                    :src="displayImageUrl(coverUrl)"
                    :alt="card.prefix"
                    class="max-h-[300px] md:max-h-[400px] w-auto max-w-full object-contain"
                  />
                </a>
                  
                <!-- 普通立绘 (cutout) -->
                <a 
                  v-if="showNormalCutout"
                  :href="`${assetsHost}/startapp/character/member_cutout_trm/${card.assetbundleName}/normal.png`" 
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 min-w-0 flex-shrink"
                >
                  <AssetImage 
                    :src="`${assetsHost}/startapp/character/member_cutout_trm/${card.assetbundleName}/normal.png`"
                    alt="立绘"
                    class="max-h-[300px] md:max-h-[400px] w-auto max-w-full object-contain"
                    @error="showNormalCutout = false"
                  />
                </a>
              </div>
            </div>
            
            <!-- 觉醒卡面 + 立绘 -->
            <div v-if="isTrainingType || trainedOnly" class="flex justify-center items-center gap-4 flex-wrap flex-col" :class="{ 'border-t border-base-200 pt-8': !trainedOnly }">
              <div class="flex justify-center items-end gap-4 max-w-full">
                <a 
                  :href="trainedCoverUrl.replace('.jpg', '.png')" 
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 min-w-0 flex-shrink"
                >
                  <AssetImage 
                    :src="displayImageUrl(trainedCoverUrl)"
                    :alt="card.prefix + ' (觉醒)'"
                    class="max-h-[300px] md:max-h-[400px] w-auto max-w-full object-contain"
                  />
                </a>
                  
                <!-- 觉醒立绘 (cutout) -->
                <a 
                  v-if="showTrainedCutout"
                  :href="`${assetsHost}/startapp/character/member_cutout_trm/${card.assetbundleName}/after_training.png`" 
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 min-w-0 flex-shrink"
                >
                  <AssetImage 
                    :src="`${assetsHost}/startapp/character/member_cutout_trm/${card.assetbundleName}/after_training.png`"
                    alt="觉醒立绘"
                    class="max-h-[300px] md:max-h-[400px] w-auto max-w-full object-contain"
                    @error="showTrainedCutout = false"
                  />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- 404 -->
    <div v-else class="text-center py-20">
      <p class="text-base-content/60 text-lg">未找到该卡片</p>
    </div>
  </div>
</template>
