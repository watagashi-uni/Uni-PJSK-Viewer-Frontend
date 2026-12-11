<script setup lang="ts">
// 难度等级：数字后面紧跟一个缩小的 "+"，和数字垂直居中对齐（游戏内的写法，如 28+）
defineProps<{
  level: number | string | null | undefined
  plus?: boolean | null
}>()
</script>

<template>
  <!-- 一行写完：数字和 + 之间不能有空白 -->
  <span v-if="level !== null && level !== undefined && level !== ''" class="play-level" :aria-label="plus === true ? `${level}+` : String(level)">{{ level }}<span v-if="plus === true" class="play-level-plus" aria-hidden="true">+</span></span>
</template>

<style scoped>
.play-level {
  white-space: nowrap;
}

.play-level-plus {
  margin-left: 0.02em;
  font-size: 0.6em;
  line-height: 1;
  vertical-align: 0.2em;
}
</style>
