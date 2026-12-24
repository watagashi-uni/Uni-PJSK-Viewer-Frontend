// A saved list of songs. Game renditions are kept as [musicId, vocalId] and looked up when played;
// Connect Live recordings are not in the master data, so those are kept as whole records.
import { byteLength, MAX_ITEM_BYTES } from '@/utils/library'
import { isPlayerTrack, type PlayerTrackInfo } from '@/utils/playerTracks'

export type PlaylistEntry = [musicId: number, vocalId: number] | PlayerTrackInfo
export interface Playlist { name: string; tracks: PlaylistEntry[] }

export const MAX_PLAYLISTS = 100
export const MAX_PLAYLIST_NAME = 60

export function entryOf(track: PlayerTrackInfo): PlaylistEntry {
  if (!track.connectLive) return [track.musicId, track.vocalId]
  const info: PlayerTrackInfo & { uid?: string } = { ...track }
  delete info.uid
  return info
}

const isPair = (entry: unknown): entry is [number, number] => Array.isArray(entry) && entry.length === 2 && entry.every((id) => Number.isInteger(id) && id > 0)

/** A playlist as read back from storage, or null when it is not one. Entries it cannot make sense of are left out. */
export function cleanPlaylist(value: unknown): Playlist | null {
  const list = value as Partial<Playlist> | null | undefined
  if (!list || typeof list.name !== 'string' || !Array.isArray(list.tracks)) return null
  return { name: list.name.slice(0, MAX_PLAYLIST_NAME), tracks: list.tracks.filter((entry) => isPair(entry) || (!Array.isArray(entry) && isPlayerTrack({ ...entry, uid: '-' }) && !!entry.connectLive)) }
}

const keyOf = (entry: PlaylistEntry) => (Array.isArray(entry) ? entry.join(':') : entry.connectLive?.bundle ?? '')

export const withoutTrack = (list: Playlist, entry: PlaylistEntry): Playlist => ({ ...list, tracks: list.tracks.filter((other) => keyOf(other) !== keyOf(entry)) })

/** The list with these at its end; ones it already has are left where they are. */
export function withTracks(list: Playlist, entries: PlaylistEntry[]): Playlist {
  const known = new Set(list.tracks.map(keyOf))
  return { ...list, tracks: [...list.tracks, ...entries.filter((entry) => !known.has(keyOf(entry)) && known.add(keyOf(entry)))] }
}

export const fits = (list: Playlist) => byteLength(list) <= MAX_ITEM_BYTES
