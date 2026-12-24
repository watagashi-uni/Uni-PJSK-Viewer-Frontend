<script setup lang="ts">
import { computed } from 'vue'
import { Pencil, Shirt, Trash2 } from 'lucide-vue-next'
import CostumeThumb from '@/components/CostumeThumb.vue'
import { useSavedOutfits, type SavedOutfitEntry } from '@/composables/useSavedOutfits'
import { useSettingsStore } from '@/stores/settings'
import { characterIconUrl } from '@/utils/units'

/** The outfits saved from the 3D preview; picking one puts it on its character in the free-mix page. */
const props = defineProps<{ characterId?: number }>()
const emit = defineEmits<{ open: [outfit: SavedOutfitEntry] }>()
const settings = useSettingsStore()
const { outfits, rename, remove } = useSavedOutfits()
/** Follows the page around it: nothing unreleased is shown while spoilers are off. */
const shown = computed(() => outfits.value.filter((outfit) => (settings.showSpoilers || outfit.publishedAt <= Date.now()) && (!props.characterId || outfit.characterId === props.characterId)))

function askName(outfit: SavedOutfitEntry) {
  const name = prompt('衣装名称', outfit.name)
  if (name !== null) rename(outfit.id, name)
}
function askRemove(outfit: SavedOutfitEntry) {
  if (confirm(`确定要删除保存的衣装「${outfit.name}」吗？`)) remove(outfit.id)
}
</script>

<template>
  <section v-if="shown.length" class="card bg-base-100" aria-label="保存的衣装">
    <div class="card-body gap-3 p-4">
      <h2 class="flex items-center gap-2 text-sm font-bold text-base-content/65"><Shirt class="h-4 w-4" /> 保存的衣装 <span class="badge badge-ghost badge-sm">{{ shown.length }}</span></h2>
      <ul class="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 overflow-y-auto">
        <li v-for="outfit in shown" :key="outfit.id" class="min-w-0 rounded-lg border border-base-300 bg-base-100 p-1.5">
          <button type="button" class="block w-full cursor-pointer text-left" :title="`换上「${outfit.name}」`" @click="emit('open', outfit)">
            <span class="relative block">
              <CostumeThumb :assetbundle-name="outfit.thumb" class="aspect-square w-full rounded-md bg-base-200 p-0.5" />
              <img :src="characterIconUrl(outfit.characterId)" alt="" class="absolute -bottom-1 -right-1 h-7 w-7 rounded-full ring-2 ring-base-100" />
            </span>
            <span class="mt-1.5 block truncate text-xs font-medium">{{ outfit.name }}</span>
          </button>
          <div class="mt-1 flex justify-end gap-0.5">
            <button type="button" class="btn btn-ghost btn-xs btn-square" :aria-label="`给「${outfit.name}」改名`" title="改名" @click="askName(outfit)"><Pencil class="h-3 w-3" /></button>
            <button type="button" class="btn btn-ghost btn-xs btn-square text-error" :aria-label="`删除「${outfit.name}」`" title="删除" @click="askRemove(outfit)"><Trash2 class="h-3 w-3" /></button>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
