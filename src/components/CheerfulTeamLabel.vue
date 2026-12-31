<script setup lang="ts">
import AssetImage from '@/components/AssetImage.vue'
import ZhText from '@/components/ZhText.vue'
import type { CheerfulCarnivalTeam } from '@/types/master'

// 5v5 玩家所选的队伍；没有 team 表示未选。compact 只显示一种语言的队名
defineProps<{ team?: CheerfulCarnivalTeam; image?: string; compact?: boolean }>()
</script>

<template>
  <span v-if="team" class="inline-flex min-w-0 items-center" :class="compact ? 'gap-1 text-xs' : 'gap-2 text-sm font-medium'">
    <AssetImage v-if="image" :src="image" alt="" class="shrink-0 object-contain" :class="compact ? 'h-5 w-5' : 'h-9 w-9'" />
    <span class="min-w-0" :class="compact ? 'truncate' : 'break-words'">
      <ZhText :text="team.teamName" table="cheerfulCarnivalTeams" path="teamName" :layout="compact ? 'inline' : 'stack'" :sub-class="compact ? 'hidden' : 'text-xs font-normal'" />
    </span>
  </span>
  <span v-else class="whitespace-nowrap text-base-content/50" :class="compact ? 'text-xs' : 'text-sm'">未选队伍</span>
</template>
