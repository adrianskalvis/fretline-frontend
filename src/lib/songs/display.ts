import type { SearchGroup, SearchResult, Song, SongKind, SourceChordShape, SourceId } from '@shared/types'
import { noteName } from '../music/notes'
import { PRESET_TUNINGS, STANDARD } from '../music/tunings'

export const SOURCE_LABELS: Record<SourceId, string> = {
  ug: 'Ultimate Guitar',
  guitartabs: 'GuitarTabs.cc',
  songsterr: 'Songsterr',
  chordie: 'Chordie',
  paste: 'Pasted',
  fretline: 'Fretline',
}

export const KIND_LABELS: Record<SongKind, string> = {
  chords: 'Chords',
  tab: 'Tab',
  notation: 'Notation + tab',
}

export const MIN_TRANSPOSE = -11
export const MAX_TRANSPOSE = 11
export const MAX_CAPO = 11
export const FONT_SIZES = [14, 15, 17, 19, 21, 24] as const
export const DEFAULT_FONT_INDEX = 2
/** Auto scroll speeds in CSS pixels per second, slowest first. */
export const SCROLL_SPEEDS = [6, 10, 16, 24, 36, 52] as const
export const DEFAULT_SPEED_INDEX = 2

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function sameNotes(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i])
}

function notesText(notes: readonly number[], preferFlats: boolean): string {
  return notes.map((n) => noteName(n, preferFlats)).join(' ')
}

/**
 * Tuning for the song header, low string first: "Standard (E A D G B E)", "Drop D (D A D G B E)".
 * A song with no tuning data is in standard tuning. Unnamed tunings show the notes alone.
 */
export function tuningText(song: Pick<Song, 'tuning' | 'tuningName'>, preferFlats = false): string {
  const name = song.tuningName?.trim()
  const notes = song.tuning ?? (!name || /^standard$/i.test(name) ? STANDARD.notes : null)
  if (!notes) return name!
  const preset = sameNotes(notes, STANDARD.notes) ? STANDARD : PRESET_TUNINGS.find((t) => sameNotes(t.notes, notes))
  const label = preset?.name ?? name
  return label ? `${label} (${notesText(notes, preferFlats)})` : notesText(notes, preferFlats)
}

/** "4.8 (32k)" or "" when the source has no rating. */
export function ratingText(result: Pick<SearchResult, 'rating' | 'votes'>): string {
  if (result.rating === undefined || result.rating <= 0) return ''
  const votes = result.votes ?? 0
  const count = votes >= 1000 ? `${Math.round(votes / 100) / 10}k` : String(votes)
  return votes > 0 ? `${result.rating.toFixed(1)} (${count})` : result.rating.toFixed(1)
}

/** One line for a version in a picker: "Ultimate Guitar, Chords, ver 2, 4.8 (900)". */
export function versionLabel(result: SearchResult): string {
  return [
    SOURCE_LABELS[result.source],
    KIND_LABELS[result.kind],
    result.version ? `ver ${result.version}` : '',
    result.detail ?? '',
    ratingText(result),
  ]
    .filter(Boolean)
    .join(', ')
}

export function groupSources(group: SearchGroup): SourceId[] {
  return [...new Set(group.results.map((r) => r.source))]
}

export function groupKinds(group: SearchGroup): SongKind[] {
  return [...new Set(group.results.map((r) => r.kind))]
}

export interface DiagramShape {
  frets: readonly number[]
  fingers: readonly number[]
  barres: readonly { fret: number; from: number; to: number }[]
  baseFret: number
}

/**
 * Shape for the chord strip: the app's library first, then the shape the source sent.
 * Source shapes are keyed by the names in the source sheet, so they only apply
 * while the shown names are not shifted.
 */
export function shapeFor(
  name: string,
  libraryShape: (name: string) => DiagramShape | null,
  sourceShapes?: Record<string, SourceChordShape[]>,
): DiagramShape | null {
  return libraryShape(name) ?? sourceShapes?.[name]?.[0] ?? null
}

const VIDEO_ID_RE = /^[\w-]{11}$/

/** Privacy friendly embed address, or null when the id is not a YouTube video id. */
export function embedUrl(videoId: string | undefined | null): string | null {
  return videoId && VIDEO_ID_RE.test(videoId) ? `https://www.youtube-nocookie.com/embed/${videoId}` : null
}
