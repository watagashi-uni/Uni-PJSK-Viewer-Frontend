<script setup lang="ts">
import { computed } from 'vue'
import PlayLevel from '@/components/PlayLevel.vue'
import { DIFFICULTY_LABELS, difficultyStyle } from '@/utils/difficulty'

const props = defineProps<{ difficulty: string; official: number }>()
const style = computed(() => difficultyStyle(props.difficulty))
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-bold leading-none" :style="style">
    {{ DIFFICULTY_LABELS[difficulty] }} <PlayLevel :level="Math.floor(official)" :plus="official % 1 !== 0" />
  </span>
</template>
