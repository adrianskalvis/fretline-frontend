import type { ChordEntry, ChordLevel } from '../../components/ChordDiagram/types'
import { allChords, isSlashChord, searchChords } from './library'

/** Browse filters of the Chords page. Pure, so the page only renders the result. */

/** Type chip id for every slash chord ("C/E", "Am/G"). */
export const SLASH_TYPE = 'slash'

export interface ChordFilter {
  query: string
  level: ChordLevel
  /** One of ROOTS, or null for every root. */
  root: string | null
  /** A suffix ("" is major), SLASH_TYPE, or null for every type. */
  type: string | null
}

export const DEFAULT_FILTER: ChordFilter = { query: '', level: 'basic', root: null, type: null }

export function typeOf(entry: ChordEntry): string {
  return isSlashChord(entry) ? SLASH_TYPE : entry.suffix
}

export function typeLabel(type: string): string {
  if (type === '') return 'Major'
  if (type === 'm') return 'Minor'
  if (type === SLASH_TYPE) return 'Slash'
  return type
}

/** Types that exist at a level, in library order: Major, Minor, dim, ... */
export function typesForLevel(level: ChordLevel): string[] {
  return [...new Set(allChords().filter((c) => c.level === level).map(typeOf))]
}

/** A typed query searches the whole library by name. Without one, level, root and type narrow the list. */
export function filterChords(filter: ChordFilter): readonly ChordEntry[] {
  if (filter.query.trim() !== '') return searchChords(filter.query)
  return allChords().filter(
    (c) =>
      c.level === filter.level &&
      (filter.root === null || c.root === filter.root) &&
      (filter.type === null || typeOf(c) === filter.type),
  )
}

/** Switching level drops a type the new level does not have. */
export function withLevel(filter: ChordFilter, level: ChordLevel): ChordFilter {
  const keepType = filter.type !== null && typesForLevel(level).includes(filter.type)
  return { ...filter, level, type: keepType ? filter.type : null }
}

/** Position from the "pos" query value (1 based), clamped to the shapes the chord has. Returns an index. */
export function positionIndex(value: string | null, count: number): number {
  const n = Number.parseInt(value ?? '1', 10)
  if (!Number.isFinite(n) || count < 1) return 0
  return Math.min(count, Math.max(1, n)) - 1
}
