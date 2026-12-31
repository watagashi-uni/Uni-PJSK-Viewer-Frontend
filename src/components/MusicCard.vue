<script setup lang="ts">
import { displayImageUrl } from '@/utils/derivedAssets'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ListFilter } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import PlayLevel from '@/components/PlayLevel.vue'
import MusicPlayButton from '@/components/player/MusicPlayButton.vue'
import MusicQueueButton from '@/components/player/MusicQueueButton.vue'
import { DIFFICULTY_LABELS, DIFFICULTY_ORDER, difficultyStyle } from '@/utils/difficulty'
import { formatPlayLevel } from '@/utils/playLevel'

const props = defineProps<{
  id: number
  songTrail?: string
  title: string
  translation?: string
  // 搜索时靠这个别名匹配到的
  matchedAlias?: string
  isLeak?: boolean
  isLimitedTime?: boolean
  isExpired?: boolean
  assetsHost: string
  composer: string
  assetbundleName: string
  difficulties: Record<string, number>
  // 带 + 的难度（如 26+）
  plusDifficulties?: Record<string, boolean>
  categories: string[]
  collaborationLabel?: string
  ownershipStatus?: 'owned' | 'locked'
  ownershipLabel?: string
  achievementClaimed?: number
  achievementTotal?: number
  // 成绩数据: difficulty -> 'AP' | 'FC' | 'C' | ''
  results?: Record<string, string>
}>()

const emit = defineEmits<{
  artistClick: [artist: string]
}>()

// 类别 -> 图标文件名映射
const categoryIconMap: Record<string, string> = {
  'mv_2d': 'mv_2d',
  'mv': 'mv_3d',
  'original': 'original',
}

const matchedIcons = computed(() => {
  return Object.entries(categoryIconMap)
    .filter(([cat]) => props.categories.includes(cat))
    .map(([, icon]) => icon)
})


// 成绩显示
function getResultLabel(diff: string): string {
  if (!props.results) return ''
  return props.results[diff] || ''
}

// 取消 getResultClass 因为不再使用CSS颜色背景

// 获取有效的难度列表
const availableDifficulties = computed(() => {
  return DIFFICULTY_ORDER.filter(diff => props.difficulties[diff] !== undefined)
})

function levelText(diff: string): string {
  return formatPlayLevel(props.difficulties[diff], props.plusDifficulties?.[diff] === true)
}

// 缩略图 URL
const coverUrl = computed(() => {
  return displayImageUrl(`${props.assetsHost}/startapp/music/jacket/${props.assetbundleName}/${props.assetbundleName}.png`)
})

function selectArtist() {
  if (!props.composer) return
  emit('artistClick', props.composer)
}
</script>

<template>
  <div
    class="card bg-base-100 overflow-hidden relative has-[a:focus-visible]:outline has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary"
    :class="results ? 'hover:border-primary/30 border border-transparent transition-colors' : 'hover:shadow-md transition-shadow'"
  >
    <!-- 封面 -->
    <figure class="relative aspect-square">
      <AssetImage 
        :src="coverUrl" 
        :alt="title"
        class="w-full h-full object-cover"
      />
      <!-- 简单角标 (替代之前的内部遮罩) -->
      <div v-if="isLeak" class="absolute top-2 right-2 badge badge-warning shadow-md z-20 pointer-events-none">
        剧透
      </div>
      <div v-if="isLimitedTime" class="absolute top-2 left-2 badge badge-warning text-warning-content font-bold shadow-md z-20 pointer-events-none">
        期间限定
      </div>
      <div v-else-if="isExpired" class="absolute top-2 left-2 badge border-none bg-base-300 text-base-content/60 font-bold shadow-md z-20 pointer-events-none">
        已过期
      </div>
      <!-- 类别图标 -->
      <div v-if="matchedIcons.length" class="absolute bottom-1.5 left-1.5 flex gap-1 z-20 pointer-events-none">
        <img
          v-for="cat in matchedIcons"
          :key="cat"
          :src="`/img/${cat}.png`"
          :alt="cat"
          class="w-6 h-6 drop-shadow-md"
        />
      </div>
      <!-- 直接在全站播放器里播放；位于整卡链接之上 -->
      <MusicQueueButton :music-id="id" :title="title" class="card-queue absolute bottom-3 right-14 z-30" />
      <MusicPlayButton :music-id="id" :title="title" class="card-play absolute bottom-2 right-2 z-30" />
    </figure>

    <div class="card-body p-3 gap-2">
      <!-- 标题 -->
      <div class="min-h-[3rem]">
        <h3 class="font-bold text-sm leading-tight line-clamp-2" :title="title">
          <!-- 拉伸链接: 覆盖整张卡片, 作曲者筛选按钮作为兄弟元素置于其上 -->
          <RouterLink
            :to="songTrail ? { path: '/musics/'+id, state:{songTrail} } : '/musics/'+id"
            :data-song-id="songTrail ? id : undefined"
            class="outline-none after:absolute after:inset-0 after:z-10 after:content-['']"
          >
            {{ title }}
          </RouterLink>
        </h3>
        <p v-if="translation" class="text-xs text-base-content/60 mt-0.5 line-clamp-1" :title="translation">
          {{ translation }}
        </p>
        <p v-if="matchedAlias" class="text-xs text-primary mt-0.5 line-clamp-1" :title="matchedAlias">
          别名：{{ matchedAlias }}
        </p>
      </div>

      <!-- ID 和 作者 -->
      <div class="flex justify-between items-center text-xs text-base-content/60 mb-1">
        <span>#{{ id }}</span>
        <button
          type="button"
          class="relative z-30 inline-flex max-w-[68%] items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-primary transition-colors hover:border-primary/50 hover:bg-primary/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          :title="`筛选 ${composer}`"
          @click="selectArtist"
        >
          <ListFilter class="h-3 w-3 shrink-0" />
          <span class="truncate">{{ composer }}</span>
        </button>
      </div>

      <div v-if="collaborationLabel" class="-mt-1 flex min-w-0">
        <span class="badge badge-xs badge-secondary badge-outline max-w-full truncate" :title="collaborationLabel">{{ collaborationLabel }}</span>
      </div>

      <div v-if="ownershipStatus || achievementClaimed !== undefined" class="flex items-center justify-between gap-2 text-[10px]">
        <span v-if="ownershipStatus" class="badge badge-xs" :class="ownershipStatus === 'owned' ? 'badge-success badge-outline' : 'badge-ghost'">
          {{ ownershipLabel || (ownershipStatus === 'owned' ? '已持有' : '未持有') }}
        </span>
        <span v-if="achievementClaimed !== undefined && achievementTotal" class="ml-auto text-base-content/50">
          成就 {{ achievementClaimed }}/{{ achievementTotal }}
        </span>
      </div>

      <!-- 难度条 -->
      <div class="flex gap-1 justify-between mt-auto">
        <div 
          v-for="diff in availableDifficulties" 
          :key="diff"
          class="flex-1 flex flex-col items-center justify-center rounded py-0.5 min-w-[1.2rem]"
          :style="difficultyStyle(diff)"
          :title="`${DIFFICULTY_LABELS[diff]}: ${levelText(diff)}`"
        >
          <span class="text-xs font-black leading-none"><PlayLevel :level="difficulties[diff]" :plus="plusDifficulties?.[diff] === true" /></span>
        </div>
      </div>

      <!-- 成绩行 -->
      <div v-if="results" class="flex gap-1 justify-between mt-1.5 h-[20px]">
        <div 
          v-for="diff in availableDifficulties" 
          :key="`r-${diff}`"
          class="flex-1 flex items-center justify-center min-w-[1.2rem]"
        >
          <img
            v-if="getResultLabel(diff) === 'AP'"
            src="/img/icon_allPerfect.png"
            alt="AP"
            class="h-full w-auto object-contain drop-shadow-sm"
          />
          <img
            v-else-if="getResultLabel(diff) === 'FC'"
            src="/img/icon_fullCombo.png"
            alt="FC"
            class="h-full w-auto object-contain drop-shadow-sm"
          />
          <img
            v-else-if="getResultLabel(diff) === 'C'"
            src="/img/icon_clear.png"
            alt="C"
            class="h-full w-auto object-contain drop-shadow-sm"
          />
          <img
            v-else
            src="/img/icon_notClear.png"
            alt="NC"
            class="h-full w-auto object-contain drop-shadow-sm opacity-50"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.card {
  contain: layout style paint;
}

/* 有鼠标时悬停才出现，触屏设备始终可见；正在播放的那首一直显示 */
@media (hover: hover) {
  .card .card-play,
  .card .card-queue {
    opacity: 0;
  }

  .card:hover .card-play,
  .card:hover .card-queue,
  .card .card-play:focus-visible,
  .card .card-queue:focus-visible,
  .card .card-queue.done,
  .card .card-play.active {
    opacity: 1;
  }
}
</style>
