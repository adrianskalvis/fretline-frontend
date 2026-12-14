import { COLLECTIONS, type Collection, type Rec, type Snapshot } from './types'

export function emptySnapshot(): Snapshot {
  const collections = Object.fromEntries(COLLECTIONS.map((c) => [c, {}])) as Record<
    Collection,
    Record<string, Rec>
  >
  return { version: 1, collections }
}

/** Picks the newer record. Ties resolve by JSON order so both sides agree. */
export function newerRecord(a: Rec | undefined, b: Rec | undefined): Rec | undefined {
  if (!a) return b
  if (!b) return a
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

function mergeCollection(
  a: Record<string, Rec> | undefined,
  b: Record<string, Rec> | undefined,
): Record<string, Rec> {
  const left = a ?? {}
  const right = b ?? {}
  const ids = new Set([...Object.keys(left), ...Object.keys(right)])
  const out: Record<string, Rec> = {}
  for (const id of ids) {
    const winner = newerRecord(left[id], right[id])
    if (winner) out[id] = winner
  }
  return out
}

/** Merges two snapshots per record, newest updatedAt wins. Returns a new object. */
export function mergeSnapshots(a: Snapshot, b: Snapshot): Snapshot {
  const collections = Object.fromEntries(
    COLLECTIONS.map((c) => [c, mergeCollection(a.collections[c], b.collections[c])]),
  ) as Record<Collection, Record<string, Rec>>
  return { version: 1, collections }
}

/** Validates an unknown value as a Snapshot. Unknown collections are dropped. */
export function parseSnapshot(value: unknown, now: number = Date.now()): Snapshot | null {
  if (!value || typeof value !== 'object') return null
  const v = value as { version?: unknown; collections?: unknown }
  if (v.version !== 1 || !v.collections || typeof v.collections !== 'object') return null
  const source = v.collections as Record<string, unknown>
  const out = emptySnapshot()
  for (const c of COLLECTIONS) {
    const coll = source[c]
    if (!coll || typeof coll !== 'object') continue
    const recs: Record<string, Rec> = {}
    for (const [id, rec] of Object.entries(coll as Record<string, unknown>)) {
      if (isRec(rec, now) && rec.id === id) recs[id] = rec
    }
    out.collections[c] = recs
  }
  return out
}

/** A record stamped further ahead than this is dropped: it would beat every later edit. */
export const MAX_CLOCK_SKEW_MS = 24 * 60 * 60 * 1000

function isRec(value: unknown, now: number): value is Rec {
  if (!value || typeof value !== 'object') return false
  const r = value as Partial<Rec>
  return (
    typeof r.id === 'string' &&
    r.id.length > 0 &&
    r.id.length <= 200 &&
    typeof r.updatedAt === 'number' &&
    Number.isFinite(r.updatedAt) &&
    r.updatedAt <= now + MAX_CLOCK_SKEW_MS &&
    'data' in r
  )
}
