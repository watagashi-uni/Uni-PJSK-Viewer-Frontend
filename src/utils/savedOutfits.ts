// An outfit saved from the 3D costume preview. It keeps the costume ids, to open it there again,
// and the model names behind them, so the 3D MV can put it on without any master data.

export interface OutfitRole { characterId: number; unit: string }

/** Model names, the way the 3D MV player takes them. A part left out stays as the song has it. */
export interface OutfitModels {
  body?: { asset: string; color?: string }
  /** `set`: a whole head with its accessories. `hat`: hair made to go under this kind of accessory. */
  face?: { asset: string; set?: boolean; hat?: string }
  /** null: nothing on the head. */
  head?: { asset: string; part: string; color?: string } | null
}

export interface SavedOutfit extends OutfitRole {
  name: string
  /** costume3dIds */
  body: number
  head: number
  hair: number
  /** The body is another character's. */
  bodyFrom?: OutfitRole
  /** Pictures of the body, the head and the hair. */
  thumb: string
  headThumb?: string
  hairThumb?: string
  models: OutfitModels
  /** When the last of its parts came out. */
  publishedAt: number
}

export const MAX_OUTFITS = 200
export const MAX_NAME_LENGTH = 60

export interface OutfitCostumeRow { id: number; name?: string | null; colorName?: string | null; assetbundleName?: string | null; publishedAt?: number | null; archivePublishedAt?: number | null }
export interface OutfitModelRow {
  costume3dId: number
  unit?: string | null
  assetbundleName?: string | null
  colorAssetbundleName?: string | null
  headCostume3dAssetbundleType?: string | null
  part?: string | null
}
export interface OutfitRows { costume3ds: OutfitCostumeRow[]; costume3dModels: OutfitModelRow[] }

export type OutfitChoice = Pick<SavedOutfit, 'characterId' | 'unit' | 'body' | 'head' | 'hair' | 'bodyFrom'>

function modelRow(rows: OutfitRows, id: number, unit: string): OutfitModelRow | undefined {
  const all = rows.costume3dModels.filter((row) => row.costume3dId === id)
  return all.find((row) => row.unit === unit) ?? all.find((row) => !row.unit) ?? all[0]
}

/** Looks an outfit's parts up. `bodyRows` are those of the character the body is from. Null when a part has no model. */
export function describeOutfit(choice: OutfitChoice, rows: OutfitRows, bodyRows: OutfitRows = rows): Omit<SavedOutfit, 'name'> & { costumeName: string } | null {
  const body = modelRow(bodyRows, choice.body, choice.bodyFrom?.unit ?? choice.unit)
  const head = modelRow(rows, choice.head, choice.unit)
  const hair = modelRow(rows, choice.hair, choice.unit)
  if (!body?.assetbundleName || !head) return null
  const colour = (row: OutfitModelRow) => (row.colorAssetbundleName ? { color: row.colorAssetbundleName } : {})
  const models: OutfitModels = { body: { asset: body.assetbundleName, ...colour(body) } }
  const kind = head.headCostume3dAssetbundleType
  if (kind === 'head_and_hair' && head.assetbundleName) {
    models.face = { asset: head.assetbundleName, set: true }
    models.head = null
  } else {
    if (!hair?.assetbundleName) return null
    models.face = { asset: hair.assetbundleName, ...(head.assetbundleName && kind && kind !== 'head_only' ? { hat: kind } : {}) }
    models.head = head.assetbundleName
      ? { asset: head.assetbundleName, part: head.part || head.assetbundleName.split('/')[1] || '', ...colour(head) }
      : null
  }
  const costume = bodyRows.costume3ds.find((row) => row.id === choice.body)
  const [headCostume, hairCostume] = [choice.head, choice.hair].map((id) => rows.costume3ds.find((row) => row.id === id))
  const parts = [costume, headCostume, hairCostume]
  return {
    characterId: choice.characterId,
    unit: choice.unit,
    body: choice.body,
    head: choice.head,
    hair: choice.hair,
    ...(choice.bodyFrom ? { bodyFrom: choice.bodyFrom } : {}),
    thumb: costume?.assetbundleName ?? '',
    headThumb: headCostume?.assetbundleName ?? '',
    hairThumb: hairCostume?.assetbundleName ?? '',
    models,
    publishedAt: Math.max(0, ...parts.map((row) => row?.publishedAt ?? row?.archivePublishedAt ?? 0)),
    costumeName: [costume?.name, ['オリジナル', 'ノーマル'].includes(costume?.colorName ?? '') ? '' : costume?.colorName].filter(Boolean).join(' '),
  }
}

/** The pictures of an outfit: body, head, hair. */
export const outfitThumbs = (outfit: SavedOutfit) => [outfit.thumb, outfit.headThumb ?? '', outfit.hairThumb ?? '']

export function sameChoice(a: OutfitChoice, b: OutfitChoice): boolean {
  return a.characterId === b.characterId && a.unit === b.unit && a.body === b.body && a.head === b.head && a.hair === b.hair
    && a.bodyFrom?.characterId === b.bodyFrom?.characterId && a.bodyFrom?.unit === b.bodyFrom?.unit
}

const isId = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0
const isName = (value: unknown): value is string => typeof value === 'string' && /^[\w/-]{1,64}$/.test(value)
function isRole<T>(value: T): value is T & OutfitRole {
  const role = value as Partial<OutfitRole> | null | undefined
  return !!role && isId(role.characterId) && role.characterId <= 26 && isName(role.unit)
}

function cleanPart<T extends object>(value: unknown, extra: (part: Record<string, unknown>) => T): ({ asset: string } & T) | undefined {
  const part = value as Record<string, unknown> | null | undefined
  return part && isName(part.asset) ? { asset: part.asset, ...extra(part) } : undefined
}

/** A saved outfit as read back from storage, or null when it is not one. */
export function cleanOutfit(value: unknown): SavedOutfit | null {
  const outfit = value as Partial<SavedOutfit> | null | undefined
  if (!outfit || typeof outfit !== 'object' || !isRole(outfit) || typeof outfit.name !== 'string' || !isId(outfit.body) || !isId(outfit.head) || !isId(outfit.hair)) return null
  if (outfit.bodyFrom !== undefined && !isRole(outfit.bodyFrom)) return null
  const models = (outfit.models ?? {}) as OutfitModels
  const colour = (part: Record<string, unknown>) => (isName(part.color) ? { color: part.color } : {})
  const body = cleanPart(models.body, colour)
  const face = cleanPart(models.face, (part) => ({ ...(part.set === true ? { set: true } : {}), ...(isName(part.hat) ? { hat: part.hat } : {}) }))
  const head = models.head ? cleanPart(models.head, (part) => ({ part: isName(part.part) ? part.part : '', ...colour(part) })) : null
  if (!body || !face || head === undefined) return null
  return {
    name: outfit.name.slice(0, MAX_NAME_LENGTH),
    characterId: outfit.characterId,
    unit: outfit.unit,
    body: outfit.body,
    head: outfit.head,
    hair: outfit.hair,
    ...(outfit.bodyFrom ? { bodyFrom: { characterId: outfit.bodyFrom.characterId, unit: outfit.bodyFrom.unit } } : {}),
    thumb: isName(outfit.thumb) ? outfit.thumb : '',
    ...(isName(outfit.headThumb) ? { headThumb: outfit.headThumb } : {}),
    ...(isName(outfit.hairThumb) ? { hairThumb: outfit.hairThumb } : {}),
    models: { body, face, head },
    publishedAt: Number(outfit.publishedAt) || 0,
  }
}
