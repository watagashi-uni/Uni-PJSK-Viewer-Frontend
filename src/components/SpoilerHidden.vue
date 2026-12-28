<script setup lang="ts">
import { ChevronLeft, EyeOff } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'

/** 详情页的内容还没公开、又没开剧透时，代替内容显示。 */
defineProps<{ text: string }>()
defineEmits<{ back: [] }>()
const settings = useSettingsStore()
</script>

<template>
  <div class="panel flex flex-col items-center gap-3 px-6 py-10 text-center">
    <EyeOff class="h-12 w-12 text-warning opacity-60" />
    <h1 class="text-lg font-bold">涉及剧透内容</h1>
    <p class="text-sm text-base-content/60">{{ text }}根据你的设置，剧透内容已隐藏。</p>
    <div class="flex flex-wrap justify-center gap-2">
      <button type="button" class="btn btn-ghost btn-sm gap-1" @click="$emit('back')"><ChevronLeft class="h-4 w-4" /> 返回</button>
      <button type="button" class="btn btn-primary btn-outline btn-sm" :disabled="settings.spoilerChecking" @click="settings.setSpoilers(true)">允许显示剧透</button>
    </div>
  </div>
</template>
