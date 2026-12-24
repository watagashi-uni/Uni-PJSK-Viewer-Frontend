<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Loader2, Undo2 } from 'lucide-vue-next'
import CostumeThumb from '@/components/CostumeThumb.vue'
import { useRoleName } from '@/composables/useRoleName'
import { useWornOutfits } from '@/composables/useWornOutfits'
import { useLibraryStore } from '@/stores/library'
import { useWebAccountStore } from '@/stores/webAccount'
import { castOf, MV3D_CAST, MV3D_ROLES, roleKey, roleOf, sameRole, withCast, type Mv3dSolo } from '@/utils/mv3dCast'
import { outfitThumbs, type OutfitRole } from '@/utils/savedOutfits'
import { characterIconUrl, UNITS } from '@/utils/units'

/** Who takes each place of a 3D MV, which waits to be applied, and what they wear, which is chosen in the free-mix page. */
const props = defineProps<{
  musicId: number
  /** The song's own performers, in order. */
  cast: OutfitRole[]
  /** Places whose stand-in could not be loaded, and performers whose outfit could not. */
  unfilled: OutfitRole[]
  undressed: OutfitRole[]
  busy: boolean
  /** Who can be alone on stage, and the one who sings this rendition alone. */
  leads: OutfitRole[]
  singer: OutfitRole | null
}>()
const solo = defineModel<Mv3dSolo | null>('solo', { required: true })

const library = useLibraryStore()
const account = useWebAccountStore()
const { wornBy } = useWornOutfits()
const nameOf = useRoleName()

const groups = UNITS.map((unit) => ({ label: unit.label, roles: MV3D_ROLES.filter((role) => role.unit === unit.value) }))

/** Original role → who takes the place. */
const draft = ref<Record<string, string>>({})
const stored = computed(() => {
  const recast = castOf(library.get(MV3D_CAST), props.musicId)
  return Object.fromEntries(props.cast.map((role) => [roleKey(role), roleKey(recast.find(({ from }) => sameRole(from, role))?.to ?? role)]))
})
watch(stored, (value) => { draft.value = { ...value } }, { immediate: true })

const rows = computed(() => props.cast.map((original) => {
  const role = roleOf(draft.value[roleKey(original)] ?? '') ?? original
  const { outfit, isDefault } = wornBy(role.characterId, (worn) => worn.publishedAt <= Date.now() || account.spoiler3d, role.unit)
  return { original, key: roleKey(original), role, changed: !sameRole(role, original), thumbs: outfitThumbs(outfit), outfitName: isDefault ? '默认衣装' : outfit.name }
}))
const isChanged = computed(() => rows.value.some((row) => roleKey(row.role) !== stored.value[row.key]))
const isOriginal = computed(() => rows.value.every((row) => !row.changed))

function apply() {
  const recast = rows.value.filter((row) => row.changed).map((row) => ({ from: row.original, to: row.role }))
  library.put(MV3D_CAST, withCast(library.get(MV3D_CAST), props.musicId, recast))
}

/** Named after who takes the place now, not after who is asked for in the list below. */
const standIn = (role: OutfitRole) => roleOf(stored.value[roleKey(role)] ?? '') ?? role
const stages = computed<{ key: string; label: string; solo: Mv3dSolo | null }[]>(() => [
  { key: 'all', label: '全员', solo: null },
  ...(props.singer ? [{ key: 'closeUp', label: `${nameOf(standIn(props.singer))}独唱`, solo: { ...props.singer, closeUp: true } }] : []),
  ...props.leads.map((role) => ({ key: roleKey(role), label: nameOf(standIn(role)), solo: { ...role, closeUp: false } })),
])
const stage = computed(() => (!solo.value ? 'all' : solo.value.closeUp ? 'closeUp' : roleKey(solo.value)))

function reset() {
  draft.value = Object.fromEntries(props.cast.map((role) => [roleKey(role), roleKey(role)]))
  apply()
}
</script>

<template>
  <section class="cast" aria-label="角色和衣装">
    <div v-if="leads.length > 1 || singer" class="cast-stage">
      <span class="cast-label">谁上台</span>
      <div class="cast-stages" role="group" aria-label="谁上台">
        <button v-for="item in stages" :key="item.key" class="cast-button" :class="{ 'cast-button--main': stage === item.key }" :aria-pressed="stage === item.key" :disabled="busy && stage !== item.key" @click="solo = item.solo">{{ item.label }}</button>
      </div>
      <p v-if="solo" class="cast-hint">{{ solo.closeUp ? '台上只留这一位，镜头没拍到人时改拍特写。' : '台上只留这一位，跟着原镜头换站位。' }}</p>
    </div>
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
        <RouterLink
          class="cast-outfit"
          :to="`/costumes/custom?character=${row.role.characterId}`"
          target="_blank"
          :title="`${row.outfitName}，点开更换`"
          :aria-label="`更换${nameOf(row.role)}的衣装，现在是${row.outfitName}`"
        >
          <CostumeThumb v-for="(thumb, index) in row.thumbs" :key="index" :assetbundle-name="thumb" class="cast-thumb" />
        </RouterLink>
      </li>
    </ul>
    <p v-if="unfilled.length" class="cast-note" role="status">{{ unfilled.map(nameOf).join('、') }}的位置没能换人，模型没有下载成功。</p>
    <p v-if="undressed.length" class="cast-note" role="status">{{ undressed.map(nameOf).join('、') }}的衣装没能换上，找不到对应的模型。</p>
    <footer class="cast-foot">
      <p class="cast-hint">角色只在这首歌里换。衣装用「衣装自由搭配」里给每个角色选好的，点图片就能去换，换好后这里会跟着更新。</p>
      <button class="cast-button" :disabled="busy || isOriginal" @click="reset"><Undo2 class="h-3.5 w-3.5" /> 恢复原角色</button>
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

.cast-stage {
  flex-shrink: 0;
  margin-bottom: 0.75rem;
}

.cast-stages {
  display: flex;
  overflow-x: auto;
  gap: 0.375rem;
}

.cast-stages .cast-button {
  flex-shrink: 0;
}

.cast-stage .cast-hint {
  margin-top: 0.375rem;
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
  grid-template-columns: 2.25rem minmax(0, 1fr) auto;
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

.cast-outfit {
  display: flex;
  gap: 0.25rem;
}

.cast-thumb {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0.125rem;
  border-radius: 0.5rem;
  background: rgb(255 255 255 / 0.1);
}

.cast-outfit:hover .cast-thumb {
  background: rgb(255 255 255 / 0.2);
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
