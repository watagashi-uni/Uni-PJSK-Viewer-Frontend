import { loadCostumeContent } from '@/utils/haruki3d'
import { describeOutfit, type OutfitChoice, type SavedOutfit } from '@/utils/savedOutfits'

/** Looks up everything that is kept about an outfit. Throws when a part has no model. */
export async function completeOutfit(choice: OutfitChoice): Promise<SavedOutfit> {
  const content = await loadCostumeContent()
  const [rows, bodyRows] = await Promise.all([choice.characterId, choice.bodyFrom?.characterId ?? choice.characterId].map((id) => content.provideMasterData(id)))
  const described = describeOutfit(choice, rows!, bodyRows!)
  if (!described) throw new Error('这套衣装缺少模型资料，无法保存')
  const { costumeName, ...outfit } = described
  return { ...outfit, name: costumeName || '未命名衣装' }
}
