<script setup lang="ts">
import { computed } from 'vue'
import AssetImage from '@/components/AssetImage.vue'
import CostumeThumb from '@/components/CostumeThumb.vue'
import { useCharacterName } from '@/composables/useCharacterName'
import { useWornOutfits } from '@/composables/useWornOutfits'
import { useSettingsStore } from '@/stores/settings'
import { COSTUME_PART_LABELS } from '@/utils/costume'
import { outfitThumbs } from '@/utils/savedOutfits'
import { characterSelectUrl, UNITS, unitOfCharacter } from '@/utils/units'

/** 每个角色现在穿着什么：立牌旁边是衣服、头饰和发型，点进去更换。 */
const props = defineProps<{ characters: { id: number; firstName?: string | null; givenName: string }[] }>()
const emit = defineEmits<{ open: [characterId: number] }>()

const settings = useSettingsStore()
const { characterName } = useCharacterName()
const { wornBy } = useWornOutfits()

const PARTS = ['body', 'head', 'hair'] as const
const groups = computed(() => UNITS.map(unit => ({
  unit,
  members: props.characters.filter(character => unitOfCharacter(character.id) === unit.value).map((character) => {
    const { outfit, isDefault } = wornBy(character.id, worn => settings.showSpoilers || worn.publishedAt <= Date.now())
    return { id: character.id, name: characterName(character), isDefault, outfitName: outfit.name, thumbs: outfitThumbs(outfit) }
  }),
})))
</script>

<template>
  <div class="space-y-6">
    <section v-for="{ unit, members } in groups" :key="unit.value" class="min-w-0 space-y-2.5">
      <div class="flex items-center gap-2.5">
        <span class="h-6 w-1.5 rounded-full" :style="{ backgroundColor: unit.color }"></span>
        <h2 class="text-lg font-bold">{{ unit.label }}</h2>
      </div>
      <div class="wear-grid" :class="{ 'is-wide': members.length > 4 }">
        <button
          v-for="member in members"
          :key="member.id"
          type="button"
          class="wear-card group"
          :class="{ 'is-chosen': !member.isDefault }"
          :aria-label="`更换${member.name}的衣装，现在是${member.outfitName}`"
          @click="emit('open', member.id)"
        >
          <span class="wear-card__art" :style="{ backgroundColor: `${unit.color}22` }">
            <AssetImage
              :src="characterSelectUrl(member.id, settings.assetsHost)"
              alt=""
              class="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </span>
          <span class="wear-card__info">
            <span class="block truncate text-xs font-semibold sm:text-sm">{{ member.name }}</span>
            <span class="wear-card__parts">
              <CostumeThumb v-for="(thumb, index) in member.thumbs" :key="PARTS[index]" :assetbundle-name="thumb" :alt="COSTUME_PART_LABELS[PARTS[index]!]" class="wear-card__part" />
            </span>
            <span class="block truncate text-[10px] sm:text-[11px]" :class="member.isDefault ? 'text-base-content/45' : 'font-medium text-primary'" :title="member.outfitName">{{ member.outfitName }}</span>
          </span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.wear-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
}

@media (min-width: 640px) {
  .wear-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.625rem;
  }
}

@media (min-width: 1024px) {
  .wear-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .wear-grid.is-wide {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.wear-card {
  display: flex;
  min-width: 0;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-box);
  background-color: var(--color-base-100);
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.wear-card.is-chosen {
  border-color: color-mix(in oklab, var(--color-primary) 45%, var(--color-base-300));
}

.wear-card:hover {
  border-color: color-mix(in oklab, var(--color-primary) 55%, var(--color-base-300));
  box-shadow: 0 8px 22px -12px rgb(var(--shadow-rgb) / 0.4);
}

/* 立牌很高：卡片高度跟着右边走，这里只取脸和上身 */
.wear-card__art {
  position: relative;
  display: block;
  flex: none;
  width: 34%;
  max-width: 6.5rem;
  overflow: hidden;
}

.wear-card__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem;
}

/* 衣服大一些，头饰和发型叠在右边 */
.wear-card__parts {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 0.25rem;
}

.wear-card__part {
  aspect-ratio: 1;
  padding: 0.125rem;
  border-radius: 0.375rem;
  background-color: var(--color-base-200);
}

.wear-card__part:first-child {
  grid-row: span 2;
  aspect-ratio: auto;
}
</style>
