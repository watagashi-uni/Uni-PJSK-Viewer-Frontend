<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Loader2, Undo2 } from 'lucide-vue-next'
import { useCharacterName } from '@/composables/useCharacterName'
import { useSavedOutfits } from '@/composables/useSavedOutfits'
import { useLibraryStore } from '@/stores/library'
import { useMasterStore } from '@/stores/master'
import { useWebAccountStore } from '@/stores/webAccount'
import {
  castOf, MV3D_CAST, MV3D_OUTFITS, MV3D_ROLES, picksOf, roleKey, roleOf, sameRole, withCast, type OutfitPicks,
} from '@/utils/mv3dCast'
import type { OutfitRole } from '@/utils/savedOutfits'
import { characterIconUrl, getUnit, UNITS } from '@/utils/units'

/** Who takes each place of a 3D MV, and what they wear. Nothing changes until it is applied. */
const props = defineProps<{
  musicId: number
  /** The song's own performers, in order. */
  cast: OutfitRole[]
  /** Places whose stand-in could not be loaded, and performers whose outfit could not. */
  unfilled: OutfitRole[]
  undressed: OutfitRole[]
  busy: boolean
}>()
const emit = defineEmits<{ apply: [] }>()

const library = useLibraryStore()
const account = useWebAccountStore()
const master = useMasterStore()
const { outfits } = useSavedOutfits()
const { characterName } = useCharacterName()

const characters = ref<{ id: number; firstName?: string; givenName: string }[]>([])
onMounted(async () => {
  characters.value = await master.getMaster<{ id: number; firstName?: string; givenName: string }>('gameCharacters').catch(() => [])
})

function nameOf(role: OutfitRole): string {
  const name = characterName(characters.value.find((row) => row.id === role.characterId)) || `角色 ${role.characterId}`
  return role.characterId > 20 && role.unit !== 'piapro' ? `${name}（${getUnit(role.unit)?.short ?? role.unit}）` : name
}
const groups = UNITS.map((unit) => ({ label: unit.label, roles: MV3D_ROLES.filter((role) => role.unit === unit.value) }))

/** Original role → who takes the place. */
const draft = ref<Record<string, string>>({})
const picks = ref<OutfitPicks>({})
const stored = computed(() => {
  const recast = castOf(library.get(MV3D_CAST), props.musicId)
  return {
    cast: Object.fromEntries(props.cast.map((role) => [roleKey(role), roleKey(recast.find(({ from }) => sameRole(from, role))?.to ?? role)])),
    picks: picksOf(library.get(MV3D_OUTFITS)),
  }
})
watch(stored, (value) => {
  draft.value = { ...value.cast }
  picks.value = { ...value.picks }
}, { immediate: true })

const rows = computed(() => props.cast.map((original) => {
  const role = roleOf(draft.value[roleKey(original)] ?? '') ?? original
  return {
    original,
    key: roleKey(original),
    role,
    changed: !sameRole(role, original),
    outfits: outfits.value.filter((outfit) => outfit.characterId === role.characterId)
      .map((outfit) => ({ ...outfit, locked: outfit.publishedAt > Date.now() && !account.spoiler3d })),
  }
}))
const pickOf = (characterId: number) => (outfits.value.some((outfit) => outfit.id === picks.value[characterId] && outfit.characterId === characterId) ? picks.value[characterId] : '')
/** What this song would look like; other characters' outfits do not matter here. */
const look = (cast: Record<string, string>, chosen: OutfitPicks) => JSON.stringify(props.cast.map((role) => {
  const stand = cast[roleKey(role)] ?? roleKey(role)
  return [stand, chosen[roleOf(stand)?.characterId ?? 0] ?? '']
}))
const isChanged = computed(() => look(draft.value, picks.value) !== look(stored.value.cast, stored.value.picks))
const isOriginal = computed(() => rows.value.every((row) => !row.changed && !pickOf(row.role.characterId)))

function pick(characterId: number, id: string) {
  const next = { ...picks.value }
  if (id) next[characterId] = id
  else delete next[characterId]
  picks.value = next
}

function apply() {
  const recast = rows.value.filter((row) => row.changed).map((row) => ({ from: row.original, to: row.role }))
  library.put(MV3D_CAST, withCast(library.get(MV3D_CAST), props.musicId, recast))
  library.put(MV3D_OUTFITS, Object.keys(picks.value).length ? { ...picks.value } : null)
  emit('apply')
}

function reset() {
  for (const row of rows.value) pick(row.role.characterId, '')
  for (const role of props.cast) pick(role.characterId, '')
  draft.value = Object.fromEntries(props.cast.map((role) => [roleKey(role), roleKey(role)]))
  apply()
}
</script>

<template>
  <section class="cast" aria-label="角色和衣装">
    <ul class="cast-list">
      <li v-for="row in rows" :key="row.key" class="cast-row">
        <img class="cast-icon" :src="characterIconUrl(row.role.characterId)" alt="" />
        <label class="cast-field">
          <span class="cast-label">{{ row.changed ? `替 ${nameOf(row.original)}` : '原角色' }}</span>
          <select v-model="draft[row.key]" class="cast-select" :aria-label="`${nameOf(row.original)}的位置由谁来演`">
            <optgroup v-for="group in groups" :key="group.label" :label="group.label">
              <option v-for="role in group.roles" :key="roleKey(role)" :value="roleKey(role)">{{ nameOf(role) }}</option>
            </optgroup>
          </select>
        </label>
        <label class="cast-field">
          <span class="cast-label">衣装</span>
          <select
            class="cast-select"
            :value="pickOf(row.role.characterId)"
            :disabled="!row.outfits.length"
            :aria-label="`${nameOf(row.role)}的衣装`"
            @change="pick(row.role.characterId, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">{{ row.changed ? '默认衣装' : '这首歌原来的' }}</option>
            <option v-for="outfit in row.outfits" :key="outfit.id" :value="outfit.id" :disabled="outfit.locked">{{ outfit.name }}{{ outfit.locked ? '（尚未公开）' : '' }}</option>
          </select>
        </label>
      </li>
    </ul>
    <p v-if="unfilled.length" class="cast-note" role="status">{{ unfilled.map(nameOf).join('、') }}的位置没能换人，模型没有下载成功。</p>
    <p v-if="undressed.length" class="cast-note" role="status">{{ undressed.map(nameOf).join('、') }}的衣装没能换上，找不到对应的模型。</p>
    <footer class="cast-foot">
      <p class="cast-hint">
        角色只在这首歌里换，衣装按角色记住。更多衣装可以在
        <RouterLink to="/costumes/custom">衣装自由搭配</RouterLink> 的 3D 预览里保存。
      </p>
      <button class="cast-button" :disabled="busy || isOriginal" @click="reset"><Undo2 class="h-3.5 w-3.5" /> 恢复原样</button>
      <button class="cast-button cast-button--main" :disabled="busy || !isChanged" @click="apply"><Loader2 v-if="busy" class="h-3.5 w-3.5 animate-spin" /> 应用</button>
    </footer>
  </section>
</template>

<style scoped>
.cast {
  display: flex;
  flex-direction: column;
  padding: 0.75rem;
  background: rgb(24 26 32);
  color: #fff;
  font-size: 0.8125rem;
}

.cast-list {
  display: grid;
  min-height: 0;
  max-height: min(18rem, 45vh);
  overflow-y: auto;
  gap: 0.5rem;
}

.cast-row {
  display: grid;
  align-items: end;
  gap: 0.5rem;
  grid-template-columns: 2.25rem minmax(0, 1fr) minmax(0, 1fr);
}

.cast-icon {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 999px;
}

.cast-field {
  display: block;
  min-width: 0;
}

.cast-label {
  display: block;
  overflow: hidden;
  margin-bottom: 0.15rem;
  font-size: 0.6875rem;
  opacity: 0.6;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cast-select {
  width: 100%;
  height: 2rem;
  padding: 0 0.5rem;
  border: 1px solid rgb(255 255 255 / 0.18);
  border-radius: 0.5rem;
  background: rgb(44 47 56);
  color: #fff;
  color-scheme: dark;
}

.cast-select:disabled {
  opacity: 0.45;
}

.cast-select option,
.cast-select optgroup {
  background: rgb(44 47 56);
  color: #fff;
}

.cast-note {
  margin-top: 0.5rem;
  color: #ffc46b;
  font-size: 0.75rem;
}

.cast-foot {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.75rem;
}

.cast-hint {
  min-width: 12rem;
  flex: 1;
  font-size: 0.6875rem;
  line-height: 1.5;
  opacity: 0.65;
}

.cast-hint a {
  text-decoration: underline;
}

.cast-button {
  display: inline-flex;
  height: 2rem;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.8rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.14);
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.cast-button:disabled {
  opacity: 0.4;
  cursor: default;
}

.cast-button--main {
  background: #fff;
  color: #16181d;
}
</style>
