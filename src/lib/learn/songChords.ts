import { parseChordName } from '../music/chordName'

/**
 * Chord names used in saved songs. Records in the "songs" collection hold
 * { song: Song } or a bare Song, written by another part of the app, so every field is checked.
 */

function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function songOf(record: unknown): Record<string, unknown> | null {
  if (!isObject(record)) return null
  if (isObject(record.song)) return record.song
  return Array.isArray(record.sections) || isObject(record.shapes) ? record : null
}

function tokensOf(line: unknown): string[] {
  if (!isObject(line) || !Array.isArray(line.chords)) return []
  return line.chords.flatMap((t) => (isObject(t) && typeof t.chord === 'string' ? [t.chord] : []))
}

function sectionChords(song: Record<string, unknown>): string[] {
  if (!Array.isArray(song.sections)) return []
  return song.sections.flatMap((section) =>
    isObject(section) && Array.isArray(section.lines) ? section.lines.flatMap(tokensOf) : [],
  )
}

/** Slash chords count as their main chord: "G/B" practices the G shape. */
function baseName(text: string): string | null {
  const parsed = parseChordName(text)
  return parsed ? `${parsed.root}${parsed.suffix}` : null
}

/** Distinct chord names in order of first use. Names that do not parse as chords are dropped. */
export function chordsFromSongs(records: readonly unknown[]): string[] {
  const names = records.flatMap((record) => {
    const song = songOf(record)
    if (!song) return []
    const fromShapes = isObject(song.shapes) ? Object.keys(song.shapes) : []
    return [...sectionChords(song), ...fromShapes]
  })
  const clean = names.map(baseName).filter((n): n is string => n !== null)
  return [...new Set(clean)]
}
