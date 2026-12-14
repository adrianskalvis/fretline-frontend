import type { Collection, Rec, Snapshot } from '@shared/types'
import { emptySnapshot, mergeSnapshots, parseSnapshot } from '@shared/merge'

/**
 * Local database in localStorage. Every write replaces the state object (no mutation),
 * stamps updatedAt, and notifies subscribers. Sync merges whole snapshots.
 */

const KEY = 'fretline:db:v1'

export interface LiveRec<T> {
  id: string
  updatedAt: number
  data: T
}

type Listener = (changed: Collection | 'all') => void

let state: Snapshot = load()
const listeners = new Set<Listener>()
let lastStamp = 0

function load(): Snapshot {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptySnapshot()
    return parseSnapshot(JSON.parse(raw)) ?? emptySnapshot()
  } catch {
    return emptySnapshot()
  }
}

/** Window event fired when localStorage refuses a write (full or blocked). App shows a banner. */
export const STORAGE_ERROR_EVENT = 'fretline:storage-error'

function save(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // The change stays in memory until reload; the banner tells the user it is not kept.
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(STORAGE_ERROR_EVENT))
  }
}

function emit(changed: Collection | 'all'): void {
  listeners.forEach((fn) => fn(changed))
}

/**
 * Strictly increasing timestamp, and always newer than the record it replaces,
 * so an edit beats a synced copy from a device whose clock runs ahead.
 */
function stamp(previous = 0): number {
  lastStamp = Math.max(Date.now(), lastStamp + 1, previous + 1)
  return lastStamp
}

function setRecord(c: Collection, rec: Rec): void {
  state = {
    ...state,
    collections: { ...state.collections, [c]: { ...state.collections[c], [rec.id]: rec } },
  }
  save()
  emit(c)
}

export function getAll<T>(c: Collection): LiveRec<T>[] {
  return Object.values(state.collections[c])
    .filter((r) => !r.deleted && r.data !== null)
    .map((r) => ({ id: r.id, updatedAt: r.updatedAt, data: r.data as T }))
}

export function get<T>(c: Collection, id: string): T | undefined {
  const r = state.collections[c][id]
  return r && !r.deleted && r.data !== null ? (r.data as T) : undefined
}

export function put<T>(c: Collection, id: string, data: T): void {
  setRecord(c, { id, updatedAt: stamp(state.collections[c][id]?.updatedAt), data })
}

/** Writes a tombstone so the delete syncs to other devices. */
export function remove(c: Collection, id: string): void {
  if (!state.collections[c][id]) return
  setRecord(c, { id, updatedAt: stamp(state.collections[c][id]?.updatedAt), deleted: true, data: null })
}

export function snapshot(): Snapshot {
  return state
}

/** Merges a snapshot from sync or a backup file. Newest record wins. */
export function applySnapshot(incoming: Snapshot): void {
  state = mergeSnapshots(state, incoming)
  save()
  emit('all')
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Test helper: resets in-memory state from localStorage. */
export function reloadFromStorage(): void {
  state = load()
  emit('all')
}
