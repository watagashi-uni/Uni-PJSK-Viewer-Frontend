<script setup lang="ts">
import type { ResultRank } from '@/utils/musicResults'

defineProps<{ rank: ResultRank | null | undefined }>()
const IMAGES: Record<ResultRank, [string, string]> = {
  AP: ['/img/icon_allPerfect.png', 'AP'],
  FC: ['/img/icon_fullCombo.png', 'FC'],
  C: ['/img/icon_clear.png', 'Clear'],
}
</script>

<template>
  <img v-if="rank" :src="IMAGES[rank][0]" :alt="IMAGES[rank][1]" class="h-4 w-auto" />
</template>
