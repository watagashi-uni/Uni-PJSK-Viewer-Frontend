// Who performs a 3D MV and what they wear. Kept as two items of the library: the stand-ins of each
// song, and the outfit of each character, which goes for every song.
import type { OutfitModels, OutfitRole, SavedOutfit } from '@/utils/savedOutfits'

export const MV3D_CAST = 'mv3d-cast'
export const MV3D_OUTFITS = 'mv3d-outfits'
const MAX_SONGS = 200

export interface Mv3dRecast { from: OutfitRole; to: OutfitRole }
export interface Mv3dOutfit extends OutfitRole, OutfitModels {}

/** "21:school_refusal" */
export const roleKey = (role: OutfitRole) => `${role.characterId}:${role.unit}`
export function roleOf(key: string): OutfitRole | null {
  const [, id, unit] = /^(\d{1,2}):(\w{1,32})$/.exec(key) ?? []
  return id && unit ? { characterId: Number(id), unit } : null
}
export const sameRole = (a: OutfitRole, b: OutfitRole) => a.characterId === b.characterId && a.unit === b.unit

/** Song → { original role: stand-in }. */
type StoredCast = Record<string, Record<string, string>>
/** Character → outfit id. */
export type OutfitPicks = Record<string, string>

const isMap = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

export function castOf(stored: unknown, musicId: number): Mv3dRecast[] {
  const song = isMap(stored) ? stored[musicId] : undefined
  if (!isMap(song)) return []
  return Object.entries(song).flatMap(([from, to]) => {
    const [a, b] = [roleOf(from), typeof to === 'string' ? roleOf(to) : null]
    return a && b && !sameRole(a, b) ? [{ from: a, to: b }] : []
  })
}

/** The stored value with this song's stand-ins changed; null when none are left at all. */
export function withCast(stored: unknown, musicId: number, recast: Mv3dRecast[]): StoredCast | null {
  const songs = Object.entries(isMap(stored) ? stored : {}).filter(([id, song]) => id !== String(musicId) && isMap(song)) as [string, Record<string, string>][]
  const changed = recast.filter(({ from, to }) => !sameRole(from, to))
  if (changed.length) songs.push([String(musicId), Object.fromEntries(changed.map(({ from, to }) => [roleKey(from), roleKey(to)]))])
  return songs.length ? Object.fromEntries(songs.slice(-MAX_SONGS)) : null
}

export function picksOf(stored: unknown): OutfitPicks {
  return Object.fromEntries(Object.entries(isMap(stored) ? stored : {}).filter((entry): entry is [string, string] => /^\d{1,2}$/.test(entry[0]) && typeof entry[1] === 'string'))
}

/**
 * What to send along when a song is loaded. The cast is not known before that, so every picked
 * outfit goes in, for each unit its character has. `mayWear` keeps out what is not released.
 */
export function outfitsFor(picks: OutfitPicks, outfits: readonly (SavedOutfit & { id: string })[], roles: readonly OutfitRole[], mayWear: (outfit: SavedOutfit) => boolean): Mv3dOutfit[] {
  return Object.entries(picks).flatMap(([character, id]) => {
    const outfit = outfits.find((entry) => entry.id === id)
    if (!outfit || outfit.characterId !== Number(character) || !mayWear(outfit)) return []
    return roles.filter((role) => role.characterId === outfit.characterId).map(({ characterId, unit }) => ({ characterId, unit, ...outfit.models }))
  })
}

const UNITS = ['light_sound', 'idol', 'street', 'theme_park', 'school_refusal']
/** Every role that can take a place: members in their own unit, virtual singers in each. */
export const MV3D_ROLES: readonly OutfitRole[] = [
  ...Array.from({ length: 20 }, (_, i) => ({ characterId: i + 1, unit: UNITS[Math.floor(i / 4)]! })),
  ...[21, 22, 23, 24, 25, 26].flatMap((characterId) => ['piapro', ...UNITS].map((unit) => ({ characterId, unit }))),
]
