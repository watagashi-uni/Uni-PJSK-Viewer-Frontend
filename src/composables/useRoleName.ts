import { onMounted, ref } from 'vue'
import { useCharacterName } from '@/composables/useCharacterName'
import { useMasterStore } from '@/stores/master'
import type { OutfitRole } from '@/utils/savedOutfits'
import { getUnit } from '@/utils/units'

interface CharacterRow { id: number; firstName?: string; givenName: string }

/** A performer's name; virtual singers get their unit added, as one may be there in several versions. */
export function useRoleName() {
  const master = useMasterStore()
  const { characterName } = useCharacterName()
  const characters = ref<CharacterRow[]>([])
  onMounted(async () => {
    characters.value = await master.getMaster<CharacterRow>('gameCharacters').catch(() => [])
  })
  return (role: OutfitRole): string => {
    const name = characterName(characters.value.find((row) => row.id === role.characterId)) || `角色 ${role.characterId}`
    return role.characterId > 20 && role.unit !== 'piapro' ? `${name}（${getUnit(role.unit)?.short ?? role.unit}）` : name
  }
}
