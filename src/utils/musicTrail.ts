type Context = { revision: number; spoilers: boolean; owner: string }
type Origin = { levels: number[]; id: number; count: number; top: number; path: string }
type Trail = Context & { ids: number[]; origin: Origin }

const trails = new Map<string, Trail>()
let seq = 0
const prefix = Date.now().toString(36)
export const musicTrailKey = () => prefix + '-' + ++seq

export function saveMusicTrail(key: string, items: readonly {id: number}[], context: Context, origin: Origin) {
  const ids = [...new Set(items.map(t => t.id))]
  if (ids.length < 2 || !ids.includes(origin.id)) return false
  trails.set(key, { ...context, ids, origin })
  if (trails.size > 5) trails.delete(trails.keys().next().value!)
  return true
}

export function musicTrail(key: unknown, context: Context, path: string) {
  const trail = typeof key === 'string' ? trails.get(key) : undefined
  return trail && trail.revision === context.revision && trail.owner === context.owner
    && trail.spoilers === context.spoilers && trail.origin.path === path ? trail : null
}

export function neighbors(key: unknown, context: Context, path: string, id: number) {
  const trail = musicTrail(key, context, path)
  if (!trail) return null
  const index = trail.ids.indexOf(id)
  if (index < 0) return null
  return { prev: trail.ids[index - 1], next: trail.ids[index + 1], at: index + 1, total: trail.ids.length }
}

/** The desktop and phone lists share markup. Anchor only the visible link. */
export function restoreMusicList(fallback: { left: number; top: number }, isCurrent: () => boolean) {
  return new Promise<{left:number; top:number}>(resolve => {
    const start = performance.now()
    function restore() {
      if (!isCurrent()) return resolve(fallback)
      const list = document.querySelector<HTMLElement>('[data-musics-loaded]')
      if (!list && performance.now() - start < 2500) {
        requestAnimationFrame(restore)
        return
      }
      const id = Number(list?.dataset.returnMusic)
      if (!list || !Number.isSafeInteger(id) || id <= 0) return resolve(fallback)
      const link = Array.from(list.querySelectorAll<HTMLAnchorElement>('a[data-song-id="'+id+'"]'))
        .find(el => el.getClientRects().length && el.offsetHeight)
      if (!link) return resolve(fallback)
      const rect = link.getBoundingClientRect()
      const y = Math.min(Math.max(12, Number(list.dataset.returnTop)||0), Math.max(12, innerHeight - rect.height - 70))
      link.focus({preventScroll:true})
      resolve({left:0,top:Math.max(0,scrollY+rect.top-y)})
    }
    requestAnimationFrame(restore)
  })
}
