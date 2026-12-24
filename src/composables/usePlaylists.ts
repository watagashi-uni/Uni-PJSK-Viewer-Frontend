import { computed, ref, shallowRef } from 'vue'
import { newId } from '@/composables/useSavedOutfits'
import { useLibraryStore } from '@/stores/library'
import { usePlayerStore } from '@/stores/player'
import { cleanPlaylist, entryOf, fits, MAX_PLAYLIST_NAME, MAX_PLAYLISTS, withoutTrack, withTracks, type Playlist, type PlaylistEntry } from '@/utils/playlists'
import type { PlayerTrackInfo } from '@/utils/playerTracks'

export interface SavedPlaylist extends Playlist { id: string }

const isOpen = ref(false)
/** Songs waiting to be put into a list; none: the lists are only being looked at. */
const adding = shallowRef<PlayerTrackInfo[]>([])
const suggestedName = ref('')

/** The site-wide dialog with the playlists. */
export function usePlaylistDialog() {
  return {
    isOpen, adding, suggestedName,
    open() {
      adding.value = []
      suggestedName.value = ''
      isOpen.value = true
    },
    add(tracks: PlayerTrackInfo[], name = '') {
      if (!tracks.length) return
      adding.value = tracks
      suggestedName.value = name
      isOpen.value = true
    },
    close() { isOpen.value = false },
  }
}

const TOO_LONG = '歌单太长了，请分成几个歌单'
const NOT_STORED = '浏览器不允许保存数据，关闭页面后歌单会丢失'

export function usePlaylists() {
  const library = useLibraryStore()
  const player = usePlayerStore()
  const playlists = computed<SavedPlaylist[]>(() => library.list('playlist').flatMap(({ id, data }) => {
    const list = cleanPlaylist(data)
    return list ? [{ ...list, id }] : []
  }))

  /** Each returns why it could not be done, or null. */
  function store(id: string, { name, tracks }: Playlist): string | null {
    const list = { name: name.trim().slice(0, MAX_PLAYLIST_NAME) || '未命名歌单', tracks }
    if (!fits(list)) return TOO_LONG
    return library.put(`playlist:${id}`, list) ? null : NOT_STORED
  }

  function create(name: string, tracks: PlayerTrackInfo[]): string | null {
    if (playlists.value.length >= MAX_PLAYLISTS) return `最多保存 ${MAX_PLAYLISTS} 个歌单，请先删除一些`
    return store(newId(), withTracks({ name, tracks: [] }, tracks.map(entryOf)))
  }

  /** The songs as the player takes them. Ones that are gone from the game data are left out. */
  async function resolve(entries: PlaylistEntry[]): Promise<{ entry: PlaylistEntry; track: PlayerTrackInfo }[]> {
    const found = await Promise.all(entries.map(async (entry) => ({ entry, track: Array.isArray(entry) ? await player.trackOf(entry[0], entry[1]) : entry })))
    return found.filter((row): row is { entry: PlaylistEntry; track: PlayerTrackInfo } => row.track !== null)
  }

  return {
    playlists,
    create,
    resolve,
    addTo: (list: SavedPlaylist, tracks: PlayerTrackInfo[]) => store(list.id, withTracks(list, tracks.map(entryOf))),
    rename: (list: SavedPlaylist, name: string) => (name.trim() ? store(list.id, { ...list, name }) : null),
    removeTrack: (list: SavedPlaylist, entry: PlaylistEntry) => store(list.id, withoutTrack(list, entry)),
    remove: (list: SavedPlaylist) => library.put(`playlist:${list.id}`, null),
  }
}
