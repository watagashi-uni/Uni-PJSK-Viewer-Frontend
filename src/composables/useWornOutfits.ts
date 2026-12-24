import { computed } from 'vue'
import { defaultOutfitOf } from '@/data/defaultOutfits'
import { useLibraryStore } from '@/stores/library'
import { cleanOutfit, type SavedOutfit } from '@/utils/savedOutfits'

/** What each character wears: the outfit put together for them, or else their default one. */
export function useWornOutfits() {
  const library = useLibraryStore()
  const chosen = computed(() => new Map(library.list('wear').flatMap(({ id, data }): [number, SavedOutfit][] => {
    const outfit = cleanOutfit(data)
    return outfit && String(outfit.characterId) === id ? [[outfit.characterId, outfit]] : []
  })))

  return {
    chosen,
    /** `mayShow` keeps out what is not released. */
    wornBy(characterId: number, mayShow: (outfit: SavedOutfit) => boolean, unit?: string): { outfit: SavedOutfit; isDefault: boolean } {
      const outfit = chosen.value.get(characterId)
      return outfit && mayShow(outfit) ? { outfit, isDefault: false } : { outfit: defaultOutfitOf(characterId, unit), isDefault: true }
    },
    /** False when the browser would not store it. */
    wear: (outfit: SavedOutfit) => library.put(`wear:${outfit.characterId}`, outfit),
    wearDefault: (characterId: number) => library.put(`wear:${characterId}`, null),
  }
}
