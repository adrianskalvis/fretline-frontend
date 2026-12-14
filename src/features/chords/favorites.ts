import type { ChordEntry } from '../../components/ChordDiagram/types'
import { findChord } from '../../lib/chords/library'
import { put, remove, type LiveRec } from '../../lib/storage/db'
import { useCollection } from '../../lib/storage/hooks'

/** Favorite chords: collection "favorites", record id = chord name. */
export interface FavoriteChord {
  name: string
  addedAt: number
}

export function setFavorite(name: string, on: boolean): void {
  if (on) put<FavoriteChord>('favorites', name, { name, addedAt: Date.now() })
  else remove('favorites', name)
}

/** Favorites that still exist in the library, oldest first. */
export function favoriteEntries(records: readonly LiveRec<FavoriteChord>[]): ChordEntry[] {
  return [...records]
    .sort((a, b) => (a.data?.addedAt ?? 0) - (b.data?.addedAt ?? 0))
    .flatMap((r) => {
      const entry = findChord(r.id)
      return entry && entry.name === r.id ? [entry] : []
    })
}

export function useFavorites(): { entries: ChordEntry[]; names: ReadonlySet<string> } {
  const entries = favoriteEntries(useCollection<FavoriteChord>('favorites'))
  return { entries, names: new Set(entries.map((e) => e.name)) }
}
