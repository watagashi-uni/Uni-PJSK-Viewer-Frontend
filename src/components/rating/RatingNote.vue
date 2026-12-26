<script setup lang="ts">
import { computed } from 'vue'
import { Github } from 'lucide-vue-next'
import { RATING_REPOSITORY } from '@/utils/chartRating'

const props = defineProps<{ updatedAt?: number }>()
const date = computed(() => props.updatedAt ? new Date(props.updatedAt).toLocaleDateString('zh-CN') : '')
</script>

<template>
  <p class="text-xs leading-relaxed text-base-content/60">
    拟合定数由程序只看谱面算出，<strong class="font-semibold text-base-content/80">仅供参考</strong>，不是官方数据，也不代表每个人的实际体感。
    <a :href="RATING_REPOSITORY" target="_blank" rel="noopener noreferrer" class="link link-hover inline-flex items-center gap-1 align-bottom font-medium text-primary">
      <Github class="h-3 w-3" />watagashi-uni/pjsk-rating
    </a>
    <span v-if="date"> · 数据更新于 {{ date }}</span>
  </p>
</template>
