// Who performs a 3D MV, kept per song, and what they wear, which goes for every song.
import { defaultOutfitOf } from '@/data/defaultOutfits'
import type { OutfitModels, OutfitRole, SavedOutfit } from '@/utils/savedOutfits'

export const MV3D_CAST = 'mv3d-cast'
const MAX_SONGS = 200

export interface Mv3dRecast { from: OutfitRole; to: OutfitRole }
/** Only this one of the song's own performers on stage; `closeUp` for a song sung alone, with close-ups between the shots. */
export interface Mv3dSolo extends OutfitRole { closeUp: boolean }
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

const UNITS = ['light_sound', 'idol', 'street', 'theme_park', 'school_refusal']
/** Every role that can take a place: members in their own unit, virtual singers in each. */
export const MV3D_ROLES: readonly OutfitRole[] = [
  ...Array.from({ length: 20 }, (_, i) => ({ characterId: i + 1, unit: UNITS[Math.floor(i / 4)]! })),
  ...[21, 22, 23, 24, 25, 26].flatMap((characterId) => ['piapro', ...UNITS].map((unit) => ({ characterId, unit }))),
]

/**
 * What everybody wears. The cast is not known before a song is loaded, so every role goes in: with
 * the outfit chosen for the character, or the default one. `mayWear` keeps out what is not released.
 */
export function outfitsFor(chosen: ReadonlyMap<number, SavedOutfit>, mayWear: (outfit: SavedOutfit) => boolean): Mv3dOutfit[] {
  return MV3D_ROLES.map((role) => {
    const outfit = chosen.get(role.characterId)
    return { ...role, ...(outfit && mayWear(outfit) ? outfit : defaultOutfitOf(role.characterId, role.unit)).models }
  })
}

/** What this song's performers wear, with those who stand in for them. */
export function stagedLook(cast: readonly OutfitRole[], recast: readonly Mv3dRecast[], outfits: readonly Mv3dOutfit[]): string {
  return JSON.stringify(cast.map((role) => {
    const stand = recast.find(({ from }) => sameRole(from, role))?.to ?? role
    return outfits.find((outfit) => sameRole(outfit, stand)) ?? stand
  }))
}

/** The one performer who sings this rendition alone, when they are on stage. */
export function soloSinger(leads: readonly OutfitRole[], singers: readonly { type: string; id: number }[]): OutfitRole | null {
  const [singer, ...others] = singers
  if (!singer || others.length || singer.type !== 'game') return null
  return leads.find((role) => role.characterId === singer.id) ?? null
}
