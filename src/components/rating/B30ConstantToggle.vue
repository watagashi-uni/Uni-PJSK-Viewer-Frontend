<script setup lang="ts">
import { useB30Constant, type B30Constant } from '@/composables/useChartRatings'

const constant = useB30Constant()
const options: { value: B30Constant; label: string }[] = [
  { value: 'official', label: '官方等级' },
  { value: 'fitted', label: '拟合定数' },
]
</script>

<template>
  <div class="join" role="group" aria-label="B30 使用的定数">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="btn btn-sm join-item"
      :class="{ 'btn-primary': constant === option.value }"
      :aria-pressed="constant === option.value"
      @click="constant = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
