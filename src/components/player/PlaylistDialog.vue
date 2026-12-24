<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { ArrowLeft, ChevronRight, ListMusic, ListPlus, Loader2, Pencil, Play, Plus, Trash2, X } from 'lucide-vue-next'
import { useModalDialog } from '@/composables/useModalDialog'
import { usePlaylistDialog, usePlaylists, type SavedPlaylist } from '@/composables/usePlaylists'
import { usePlayerStore } from '@/stores/player'
import { trackEvent } from '@/utils/analytics'
import type { PlaylistEntry } from '@/utils/playlists'
import type { PlayerTrackInfo } from '@/utils/playerTracks'
import ZhText from '@/components/ZhText.vue'

/** The saved playlists: play and edit them, or pick one for the songs that are being added. */
const dialog = usePlaylistDialog()
const player = usePlayerStore()
const { playlists, create, addTo, rename, removeTrack, remove, resolve } = usePlaylists()
const { onDialogClose } = useModalDialog('playlistDialog', () => dialog.isOpen.value, dialog.close)

const adding = computed(() => dialog.adding.value.length)
const newName = ref('')
const message = ref('')
const openedId = ref<string | null>(null)
const opened = computed(() => playlists.value.find((list) => list.id === openedId.value) ?? null)
const rows = shallowRef<{ entry: PlaylistEntry; track: PlayerTrackInfo }[]>([])
const loading = ref(false)
const isOpened = computed(() => !adding.value && opened.value !== null)

watch(dialog.isOpen, (open) => {
  if (!open) return
  openedId.value = null
  message.value = ''
  newName.value = dialog.suggestedName.value
}, { immediate: true })

watch(opened, async (list) => {
  if (!list) return
  loading.value = true
  try {
    const found = await resolve(list.tracks)
    if (opened.value?.id === list.id) rows.value = found
  } catch {
    message.value = '歌曲资料载入失败，请稍后再试'
  } finally {
    loading.value = false
  }
})

/** Closes when it worked, otherwise says why not. */
function finish(problem: string | null) {
  message.value = problem ?? ''
  if (!problem) dialog.close()
}

function createNew() {
  const problem = create(newName.value, dialog.adding.value)
  finish(problem)
  if (!problem) trackEvent('playlist-save')
}

function pick(list: SavedPlaylist) {
  if (adding.value) finish(addTo(list, dialog.adding.value))
  else {
    rows.value = []
    message.value = ''
    openedId.value = list.id
  }
}

async function play(list: SavedPlaylist, start = 0) {
  loading.value = true
  try {
    const found = await resolve(list.tracks)
    if (!found.length) {
      message.value = '这个歌单里没有可以播放的歌曲'
      return
    }
    player.playTracks(found.map((row) => row.track), start)
    trackEvent('playlist-play')
    dialog.close()
  } catch {
    message.value = '歌曲资料载入失败，请稍后再试'
  } finally {
    loading.value = false
  }
}

function askName(list: SavedPlaylist) {
  const name = prompt('歌单名称', list.name)
  if (name !== null) message.value = rename(list, name) ?? ''
}

function askRemove(list: SavedPlaylist) {
  if (!confirm(`确定要删除歌单「${list.name}」吗？`)) return
  remove(list)
  openedId.value = null
}

</script>

<template>
  <dialog ref="playlistDialog" class="modal modal-bottom sm:modal-middle" @close="onDialogClose">
    <div class="modal-box flex max-h-[85vh] max-w-lg flex-col p-0">
      <header class="flex items-center gap-2 border-b border-base-200 p-4">
        <button v-if="isOpened" type="button" class="btn btn-ghost btn-sm btn-square" aria-label="返回歌单列表" @click="openedId = null"><ArrowLeft class="h-4 w-4" /></button>
        <ListMusic v-else class="h-5 w-5 shrink-0 text-primary" />
        <div class="min-w-0 flex-1">
          <h3 class="truncate font-bold">{{ isOpened ? opened!.name : adding ? '加入歌单' : '我的歌单' }}</h3>
          <p v-if="adding" class="text-xs text-base-content/60">{{ adding === 1 ? dialog.adding.value[0]!.title : `${adding} 首歌曲` }}</p>
          <p v-else-if="isOpened" class="text-xs text-base-content/60">{{ opened!.tracks.length }} 首</p>
        </div>
        <template v-if="isOpened">
          <button type="button" class="btn btn-primary btn-sm gap-1" :disabled="loading || !rows.length" @click="play(opened!)"><Play class="h-3.5 w-3.5" fill="currentColor" /> 播放</button>
          <button type="button" class="btn btn-ghost btn-sm btn-square" aria-label="改名" title="改名" @click="askName(opened!)"><Pencil class="h-4 w-4" /></button>
          <button type="button" class="btn btn-ghost btn-sm btn-square text-error" aria-label="删除歌单" title="删除歌单" @click="askRemove(opened!)"><Trash2 class="h-4 w-4" /></button>
        </template>
        <button type="button" class="btn btn-ghost btn-sm btn-circle" aria-label="关闭" @click="dialog.close()"><X class="h-4 w-4" /></button>
      </header>

      <p v-if="message" class="px-4 pt-3 text-sm text-error" role="status">{{ message }}</p>

      <ul v-if="isOpened" class="min-h-0 flex-1 overflow-y-auto p-2">
        <li v-if="loading && !rows.length" class="grid place-items-center py-10"><Loader2 class="h-5 w-5 animate-spin opacity-60" /></li>
        <li v-for="(row, index) in rows" :key="index" class="flex items-center rounded-lg hover:bg-base-200/60">
          <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-2 text-left" @click="play(opened!, index)">
            <img :src="player.coverUrl(row.track)" alt="" loading="lazy" crossorigin="anonymous" class="h-10 w-10 shrink-0 rounded-md bg-base-200 object-cover" />
            <span class="min-w-0">
              <span class="block truncate text-sm font-medium"><ZhText :text="row.track.title" table="musics" path="title" layout="inline" /></span>
              <span class="block truncate text-xs text-base-content/60"><ZhText :text="row.track.caption" table="musicVocals" path="caption" layout="inline" /></span>
            </span>
          </button>
          <button type="button" class="btn btn-ghost btn-sm btn-circle opacity-50 hover:opacity-100" :aria-label="`从歌单移除「${row.track.title}」`" title="移除" @click="message = removeTrack(opened!, row.entry) ?? ''"><X class="h-4 w-4" /></button>
        </li>
        <li v-if="!loading && !rows.length" class="py-10 text-center text-sm text-base-content/50">歌单是空的</li>
      </ul>

      <template v-else>
        <form v-if="adding" class="flex gap-2 p-4 pb-2" @submit.prevent="createNew">
          <input v-model="newName" type="text" class="input input-bordered input-sm min-w-0 flex-1" maxlength="60" placeholder="新歌单名称" aria-label="新歌单名称" />
          <button type="submit" class="btn btn-primary btn-sm gap-1"><Plus class="h-4 w-4" /> 新建</button>
        </form>
        <ul class="min-h-0 flex-1 overflow-y-auto p-2">
          <li v-for="list in playlists" :key="list.id" class="flex items-center rounded-lg hover:bg-base-200/60">
            <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-3 text-left" @click="pick(list)">
              <component :is="adding ? ListPlus : ListMusic" class="h-4 w-4 shrink-0 opacity-60" />
              <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ list.name }}</span>
              <span class="shrink-0 text-xs text-base-content/50">{{ list.tracks.length }} 首</span>
              <ChevronRight v-if="!adding" class="h-4 w-4 shrink-0 opacity-40" />
            </button>
            <button v-if="!adding" type="button" class="btn btn-ghost btn-sm btn-circle mr-1" :disabled="loading || !list.tracks.length" :aria-label="`播放「${list.name}」`" title="播放" @click="play(list)"><Play class="h-4 w-4" fill="currentColor" /></button>
          </li>
          <li v-if="!playlists.length" class="px-4 py-8 text-center text-sm leading-6 text-base-content/55">
            {{ adding ? '还没有歌单，在上面新建一个。' : '还没有歌单。可以在歌曲详情页点「加入歌单」，或在播放队列里点「存为歌单」。' }}
          </li>
        </ul>
      </template>
    </div>
    <form method="dialog" class="modal-backdrop"><button>关闭</button></form>
  </dialog>
</template>
