<script setup lang="ts">
import { computed } from 'vue'
import { ChevronRight, LayoutGrid, Radar, Target } from 'lucide-vue-next'
import AssetImage from '@/components/AssetImage.vue'
import DifficultyBadge from '@/components/rating/DifficultyBadge.vue'
import { useSettingsStore } from '@/stores/settings'
import { displayImageUrl } from '@/utils/derivedAssets'

const settings = useSettingsStore()
const jacket = (id: number) => displayImageUrl(`${settings.assetsHost}/startapp/thumbnail/music_jacket/jacket_s_${String(id).padStart(3, '0')}.png`)

/** 背景的封面墙，四行 */
const wall = [
  [370, 315, 163, 176, 162, 164, 783],
  [49, 486, 135, 250, 755, 691, 671],
  [487, 668, 131, 62, 488, 814, 6],
  [543, 449, 328, 186, 315, 176, 49],
]

/** 示例谱「ヤミナベ!!!!」MASTER，首页不为它下载整份定数；点进去看到的是最新数据 */
const SAMPLE = { musicId: 329, official: 37.5, estimate: '37.87', link: '/chart-rating?chart=329-master' }
const SHAPE = [83, 62, 85, 53, 88, 94, 60, 74, 60, 67, 94, 88, 78, 78, 0, 88, 94, 78, 94, 99]
const RADIUS = 78
const point = (index: number, share: number) => {
  const turn = 2 * Math.PI * index / SHAPE.length
  const reach = RADIUS * (0.12 + 0.88 * share)
  return `${(reach * Math.sin(turn)).toFixed(1)},${(-reach * Math.cos(turn)).toFixed(1)}`
}
const shape = computed(() => SHAPE.map((value, i) => point(i, value / 100)).join(' '))
const ring = (share: number) => SHAPE.map((_, i) => point(i, share)).join(' ')
const labels = [
  { text: '手速', x: 0, y: -86 },
  { text: '双押', x: 95, y: 4 },
  { text: '小粒', x: 0, y: 95 },
  { text: '曲折长条', x: -104, y: 4 },
]

const features = [
  { icon: LayoutGrid, label: '拟合定数表', detail: '同级谱谁更难，一目了然' },
  { icon: Radar, label: '配置分析', detail: '看清每张谱难在哪' },
  { icon: Target, label: '成绩分析', detail: '找出擅长、待加强和推荐谱' },
]
</script>

<template>
  <section class="rating-promo rounded-box border border-base-300 bg-base-100" aria-labelledby="rating-promo-title">
    <!-- 与「看定数表」同一页面，读屏和键盘只保留按钮这一个入口 -->
    <RouterLink :to="SAMPLE.link" class="stage" tabindex="-1" aria-hidden="true">
      <span class="stage__wall">
        <span v-for="(row, i) in wall" :key="i" class="stage__row">
          <AssetImage v-for="id in row" :key="id" :src="jacket(id)" alt="" class="stage__tile" />
        </span>
      </span>
      <span class="stage__tint"></span>
      <span class="sample">
        <span class="sample__info">
          <AssetImage :src="jacket(SAMPLE.musicId)" alt="" class="sample__jacket" />
          <DifficultyBadge difficulty="master" :official="SAMPLE.official" />
          <span class="sample__label">拟合定数</span>
          <span class="num sample__value">{{ SAMPLE.estimate }}</span>
        </span>
        <svg viewBox="-130 -104 260 208" class="sample__radar">
          <polygon v-for="share in [0.25, 0.5, 0.75, 1]" :key="share" :points="ring(share)" class="sample__ring" />
          <polygon :points="shape" class="sample__shape" />
          <text v-for="label in labels" :key="label.text" :x="label.x" :y="label.y">{{ label.text }}</text>
        </svg>
      </span>
    </RouterLink>

    <div class="promo-copy">
      <div class="flex items-center gap-2">
        <h2 id="rating-promo-title" class="text-base font-bold sm:text-xl">谱面定数与成绩分析</h2>
        <span class="badge badge-xs badge-outline badge-primary font-semibold">NEW</span>
      </div>
      <ul class="promo-features">
        <li v-for="feature in features" :key="feature.label">
          <component :is="feature.icon" class="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span class="text-xs font-semibold sm:text-sm">{{ feature.label }}</span>
          <span class="promo-detail text-xs text-base-content/60">{{ feature.detail }}</span>
        </li>
      </ul>
      <div class="promo-actions">
        <RouterLink to="/chart-rating" class="btn btn-sm btn-primary">看定数表</RouterLink>
        <RouterLink to="/chart-rating?tab=me" class="btn btn-sm btn-ghost border-base-300">
          分析我的成绩 <ChevronRight class="h-4 w-4" aria-hidden="true" />
        </RouterLink>
        <span class="text-xs text-base-content/55">拟合定数仅供参考</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rating-promo {
  --cut: 2.75rem;
  --stage: 27rem;
  display: grid;
  grid-template-columns: var(--stage) minmax(0, 1fr);
  overflow: hidden;
  isolation: isolate;
  container-type: inline-size;
}

/* 封面墙铺在斜切的舞台里，切口方向和站标一致 */
.stage {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 15.5rem;
  overflow: hidden;
  background-color: #12151f;
  clip-path: polygon(0 0, 100% 0, calc(100% - var(--cut)) 100%, 0 100%);
}

.stage__wall {
  position: absolute;
  inset: 50% auto auto 50%;
  display: grid;
  gap: 0.5rem;
  transform: translate(-50%, -50%) rotate(-10deg);
  transition: transform 0.6s ease;
}

.stage__row {
  display: flex;
  gap: 0.5rem;
}

.stage__row:nth-child(even) {
  transform: translateX(-2.25rem);
}

.stage :deep(.stage__tile) {
  flex: none;
  width: 4.75rem;
  height: 4.75rem;
  border-radius: 0.5rem;
  object-fit: cover;
}

.stage__tint {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, rgb(12 14 22 / 0.3), rgb(12 14 22 / 0.62));
}

.stage:hover .stage__wall {
  transform: translate(-50%, -50%) rotate(-10deg) scale(1.04);
}

.sample {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-right: 1.75rem;
  padding: 0.875rem 0.5rem 0.875rem 1rem;
  border: 1px solid var(--color-base-300);
  border-radius: 0.875rem;
  background-color: var(--color-base-100);
  box-shadow: 0 1rem 2.5rem rgb(0 0 0 / 0.42);
}

.sample__info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.sample :deep(.sample__jacket) {
  width: 4.5rem;
  height: 4.5rem;
  margin-bottom: 0.5rem;
  border-radius: 0.5rem;
  object-fit: cover;
}

.sample__label {
  margin-top: 0.5rem;
  color: color-mix(in oklab, var(--color-base-content) 60%, transparent);
  font-size: 0.6875rem;
  line-height: 1;
}

.sample__value {
  color: var(--color-primary);
  font-size: 2rem;
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.sample__radar {
  width: 13.5rem;
  height: auto;
}

.sample__radar text {
  fill: color-mix(in oklab, var(--color-base-content) 65%, transparent);
  font-size: 11px;
  text-anchor: middle;
}

.sample__ring {
  fill: none;
  stroke: var(--color-base-300);
}

.sample__shape {
  fill: color-mix(in oklab, var(--color-primary) 24%, transparent);
  stroke: var(--color-primary);
  stroke-width: 2;
  stroke-linejoin: round;
}

.promo-copy {
  align-self: center;
  padding: 1.25rem 1.5rem 1.25rem 1.25rem;
}

.promo-features {
  display: grid;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.promo-features li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 0.5rem;
}

.promo-detail {
  grid-column: 2;
}

.promo-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-top: 1rem;
}

/* 够宽时三个卖点横排 */
@container (min-width: 64rem) {
  .promo-features {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 1rem;
  }

  .promo-actions {
    margin-top: 1.25rem;
  }
}

@media (max-width: 1023px) {
  .rating-promo {
    --stage: 21rem;
  }

  .sample__radar {
    width: 10rem;
  }
}

/* 手机上舞台在上面占满宽度 */
@media (max-width: 767px) {
  .rating-promo {
    grid-template-columns: minmax(0, 1fr);
  }

  .stage {
    min-height: 12.5rem;
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 1.5rem), 0 100%);
  }

  .sample {
    margin: 0 0 0.75rem;
    padding-block: 0.625rem;
  }

  .sample :deep(.sample__jacket) {
    width: 3.5rem;
    height: 3.5rem;
  }

  .promo-copy {
    padding: 0.5rem 0.875rem 0.875rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage__wall {
    transition: none;
  }
}
</style>
