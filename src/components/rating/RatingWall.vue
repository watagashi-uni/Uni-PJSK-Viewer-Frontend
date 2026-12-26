<script setup lang="ts">
import { computed } from 'vue'
import { TrendingDown, TrendingUp } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import RankBadge from './RankBadge.vue'
import { useZh } from '@/composables/useZh'
import { officialText, type ChartRating } from '@/utils/chartRating'
import { DIFFICULTY_LABELS, difficultyStyle } from '@/utils/difficulty'
import type { MusicResults } from '@/utils/musicResults'
import { tenthOf } from '@/utils/ratingLibrary'

/** 封面墙：整数分大段，每 0.1 一行 */
const props = defineProps<{
  charts: readonly ChartRating[]
  results: MusicResults
  titleOf: (chart: ChartRating) => string
  jacket: (musicId: number) => string
}>()
const emit = defineEmits<{ open: [chart: ChartRating] }>()

/** 与官方等级相差这么多时在封面上标出来 */
const NOTABLE = 0.75
const zhMusics = useZh('musics')

const sections = computed(() => {
  const tenths = new Map<number, ChartRating[]>()
  for (const chart of [...props.charts].sort((a, b) => b.estimate - a.estimate || a.musicId - b.musicId)) {
    const key = tenthOf(chart)
    const row = tenths.get(key)
    if (row) row.push(chart)
    else tenths.set(key, [chart])
  }
  const out: { whole: number; count: number; rows: { key: number; text: string; charts: ChartRating[] }[] }[] = []
  for (const [key, charts] of tenths) {
    const whole = Math.floor(key / 10)
    let section = out[out.length - 1]
    if (section?.whole !== whole) out.push(section = { whole, count: 0, rows: [] })
    section.count += charts.length
    section.rows.push({ key, text: (key / 10).toFixed(1), charts })
  }
  return out
})

const rankOf = (chart: ChartRating) => props.results[chart.musicId]?.[chart.difficulty]
const delta = (chart: ChartRating) => chart.estimate - chart.official
const tooltip = (chart: ChartRating) => `${zhMusics.inline('title', props.titleOf(chart))}\n${DIFFICULTY_LABELS[chart.difficulty]} ${officialText(chart.official)} · 拟合 ${chart.estimate.toFixed(2)}`
</script>

<template>
  <div class="space-y-4">
    <p class="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-base-content/60">
      <span class="inline-flex items-center gap-1"><span class="mark is-up"><TrendingUp /></span>比官方等级高 {{ NOTABLE }} 以上</span>
      <span class="inline-flex items-center gap-1"><span class="mark is-down"><TrendingDown /></span>低 {{ NOTABLE }} 以上</span>
    </p>
    <section v-for="section in sections" :key="section.whole" class="panel wall">
      <header class="wall__head">
        <span class="num wall__whole">{{ section.whole }}</span>
        <span class="text-xs text-base-content/55">{{ section.count }} 张</span>
      </header>
      <div class="wall__rows">
        <div v-for="row in section.rows" :key="row.key" class="wall__row">
          <span class="num wall__tenth">{{ row.text }}</span>
          <div class="wall__charts">
            <button v-for="chart in row.charts" :key="chart.key" type="button" class="cover" :title="tooltip(chart)" :aria-label="tooltip(chart)" @click="emit('open', chart)">
              <AssetImage :src="jacket(chart.musicId)" alt="" class="cover__image" />
              <span v-if="Math.abs(delta(chart)) >= NOTABLE" class="mark cover__mark" :class="delta(chart) > 0 ? 'is-up' : 'is-down'"><TrendingUp v-if="delta(chart) > 0" /><TrendingDown v-else /></span>
              <RankBadge :rank="rankOf(chart)" class="cover__rank" />
              <span class="num cover__level" :style="difficultyStyle(chart.difficulty)">{{ officialText(chart.official) }}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.wall {
  display: flex;
  flex-direction: column;
  content-visibility: auto;
  contain-intrinsic-size: auto 480px;
}

.wall__head {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
  padding: 0.625rem 0.875rem 0;
}

.wall__whole {
  color: var(--color-primary);
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1;
}

.wall__rows {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0.875rem 1.125rem;
  min-width: 0;
  padding: 0.75rem 0.875rem 1rem;
}

/* 定数写在一条细线上，下面是这一档的封面；谱少的几档并排，多的自己占满一行 */
.wall__row {
  min-width: 0;
}

.wall__tenth {
  display: block;
  margin-bottom: 0.4375rem;
  border-bottom: 1px solid var(--color-base-300);
  color: color-mix(in oklab, var(--color-base-content) 78%, transparent);
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.5rem;
}

.wall__charts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.cover {
  position: relative;
  width: 3.25rem;
  height: 3.25rem;
  border-radius: 0.5rem;
  background-color: var(--color-base-300);
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.cover:hover {
  z-index: 1;
  box-shadow: 0 0 0 2px var(--color-primary);
  transform: scale(1.06);
}

.cover__image {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  object-fit: cover;
}

.cover__level {
  position: absolute;
  right: 0.1875rem;
  bottom: 0.1875rem;
  padding: 0 0.25rem;
  border-radius: 0.25rem;
  font-size: 0.625rem;
  font-weight: 700;
  line-height: 0.9375rem;
}

.cover__rank {
  position: absolute;
  top: 0.125rem;
  right: 0.125rem;
  height: 0.9375rem;
  filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.5));
}

.mark {
  display: inline-grid;
  place-items: center;
  width: 1rem;
  height: 1rem;
  border-radius: 0.25rem;
}

.mark :deep(svg) {
  width: 0.75rem;
  height: 0.75rem;
  stroke-width: 3;
}

.mark.is-up {
  background-color: #c2410c;
  color: #fff;
}

.mark.is-down {
  background-color: #0369a1;
  color: #fff;
}

.cover__mark {
  position: absolute;
  bottom: 0.1875rem;
  left: 0.1875rem;
}

@media (min-width: 768px) {
  .wall {
    flex-direction: row;
  }

  .wall__head {
    flex: none;
    flex-direction: column;
    gap: 0.25rem;
    width: 5.5rem;
    padding: 1rem 0 1rem 1.125rem;
    border-right: 1px solid var(--color-base-300);
  }

  .wall__whole {
    font-size: 2.75rem;
  }

  .cover {
    width: 3.875rem;
    height: 3.875rem;
  }
}
</style>
