import { defineStore } from 'pinia'
import { computed, shallowRef, watch, type WatchSource } from 'vue'
import { cleanItems, dropOldRemovals, mergeItems, type LibraryItems } from '@/utils/library'

const STORAGE_KEY = 'library'

/**
 * What the visitor saved on this site, kept in this browser. Signed in, webAccount.ts keeps it
 * in step with the account. Values are read back as `unknown`: whoever owns a key checks them,
 * since they may have been written by another version of the site.
 */
export const useLibraryStore = defineStore('library', () => {
  const items = shallowRef<LibraryItems>({})
  /** Called after an edit made here, for sending it. */
  const editListeners: (() => void)[] = []

  function read() {
    try {
      items.value = cleanItems(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'))
    } catch {
      items.value = {}
    }
  }

  /** False when the browser would not store it. */
  function write(next: LibraryItems): boolean {
    items.value = next
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return true
    } catch {
      return false
    }
  }

  function get(key: string): unknown {
    return items.value[key]?.data ?? undefined
  }

  /** Saves a value, or removes it with null. */
  function put(key: string, data: unknown): boolean {
    read()
    if (data === null && !items.value[key]) return true
    // A clock that was set back must not make this edit look older than the last one.
    const at = Math.max(Date.now(), (items.value[key]?.at ?? 0) + 1)
    const stored = write({ ...items.value, [key]: { at, data } })
    for (const listener of editListeners) listener()
    return stored
  }

  /** Values under `prefix:`, newest edit first. */
  function list(prefix: string): { id: string; at: number; data: unknown }[] {
    return Object.entries(items.value)
      .filter(([key, item]) => key.startsWith(`${prefix}:`) && item.data !== null)
      .map(([key, item]) => ({ id: key.slice(prefix.length + 1), at: item.at, data: item.data }))
      .sort((a, b) => b.at - a.at)
  }

  /** Takes in items from the account. */
  function merge(incoming: LibraryItems) {
    read()
    write(dropOldRemovals(mergeItems(items.value, incoming, Date.now()), Date.now()))
  }

  /**
   * Ties a setting that lives elsewhere to an item. An edit there is saved here, and a later one
   * from the account is applied there. `isDefault`: a value nobody chose is not worth saving, and
   * must not win over one that was chosen in another browser.
   */
  function bind<T>(key: string, source: WatchSource<T>, options: { apply: (value: unknown) => void; isDefault: (value: T) => boolean }) {
    const text = (value: unknown) => JSON.stringify(value)
    const current = typeof source === 'function' ? source : () => source.value
    const applyItem = () => {
      const data = get(key)
      if (data !== undefined && text(data) !== text(current())) options.apply(data)
    }
    if (items.value[key]) applyItem()
    // Chosen before items were dated: older than any other choice.
    else if (!options.isDefault(current())) write({ ...items.value, [key]: { at: 1, data: JSON.parse(text(current())) } })
    watch(current, (value) => {
      if (text(value) !== text(get(key))) put(key, JSON.parse(text(value)))
    }, { deep: true })
    watch(() => items.value[key], applyItem)
  }

  const count = computed(() => Object.values(items.value).filter((item) => item.data !== null).length)

  function onEdit(listener: () => void) {
    editListeners.push(listener)
  }

  function initialize() {
    read()
    window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) read() })
  }

  return { items, count, get, put, list, merge, bind, onEdit, initialize, reload: read }
})
