import { computed } from 'vue'
import { useLibraryStore } from '@/stores/library'
import { cleanOutfit, MAX_NAME_LENGTH, MAX_OUTFITS, sameChoice, type OutfitChoice, type SavedOutfit } from '@/utils/savedOutfits'

export interface SavedOutfitEntry extends SavedOutfit { id: string }

export const newId = () => crypto.getRandomValues(new Uint32Array(2)).reduce((text, part) => text + part.toString(36), '')

/** The outfits saved from the 3D costume preview. */
export function useSavedOutfits() {
  const library = useLibraryStore()
  const outfits = computed<SavedOutfitEntry[]>(() => library.list('outfit').flatMap(({ id, data }) => {
    const outfit = cleanOutfit(data)
    return outfit ? [{ ...outfit, id }] : []
  }))

  /** Returns why it could not be saved, or null. */
  function save(outfit: SavedOutfit): string | null {
    if (outfits.value.length >= MAX_OUTFITS) return `最多保存 ${MAX_OUTFITS} 套，请先删除一些`
    return library.put(`outfit:${newId()}`, outfit) ? null : '浏览器不允许保存数据，关闭页面后这套衣装会丢失'
  }

  function rename(id: string, name: string) {
    const outfit = cleanOutfit(library.get(`outfit:${id}`))
    if (outfit && name.trim()) library.put(`outfit:${id}`, { ...outfit, name: name.trim().slice(0, MAX_NAME_LENGTH) })
  }

  return {
    outfits,
    save,
    rename,
    remove: (id: string) => library.put(`outfit:${id}`, null),
    find: (choice: OutfitChoice) => outfits.value.find((entry) => sameChoice(entry, choice)),
  }
}
