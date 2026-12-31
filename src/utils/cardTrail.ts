interface Origin {
  id: number
  top: number
  path: string
}

/** A list visit owns a snapshot. History only contains opaque keys. */
interface Trail {
  ids: number[]
  revision: number
  spoilers: boolean
  owner: string | null
  origin?: Origin
}

const recent = new Map<string, Trail>()
let serial = 0
const page = Date.now().toString(36)

export function newTrailKey() {
  return page + '-' + (++serial)
}

export function rememberCards(key: string, cards: readonly { id: number }[], revision: number, spoilers: boolean,
  owner: string | null, origin?: Origin) {
  recent.set(key, { ids: cards.map(c => c.id), revision, spoilers, owner, origin })
  if (recent.size > 5) recent.delete(recent.keys().next().value!)
}

function trailAt(key: unknown, revision: number, spoilers: boolean, owner: string) {
  const trail = typeof key === 'string' && recent.get(key)
  if (!trail || trail.revision !== revision || trail.spoilers !== spoilers ||
      (trail.owner !== null && trail.owner !== owner)) return null
  return trail
}

export function cardOrigin(key: unknown, path: string, revision: number, spoilers: boolean, owner: string) {
  const origin = trailAt(key, revision, spoilers, owner)?.origin
  return origin?.path === path ? origin : null
}

export function cardNeighbors(key: unknown, id: number, revision: number, spoilers: boolean, owner: string) {
  const trail = trailAt(key, revision, spoilers, owner)
  if (!trail) return null
  const at = trail.ids.indexOf(id)
  if (at < 0 || trail.ids.length < 2) return null
  return { prev: trail.ids[at - 1], next: trail.ids[at + 1], index: at + 1, total: trail.ids.length }
}
