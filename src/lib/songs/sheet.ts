import type { ChordToken, SheetLine, SheetSection } from '@shared/types'
import { formatChord, parseChordName, simplifyChord, transposeChord } from '../music/chordName'

/** Usual guitar spellings for roots that transposeChord writes as sharps. */
const MAJOR_RESPELL: Record<string, string> = { 'D#': 'Eb', 'G#': 'Ab', 'A#': 'Bb' }
const MINOR_RESPELL: Record<string, string> = { 'A#': 'Bb' }

/**
 * Transposes one chord name. preferFlats true writes every black key as a flat.
 * Otherwise the result uses the common spelling: Bb, Eb and Ab, but F#, C#m and G#m.
 */
export function shiftChord(chord: string, semitones: number, preferFlats?: boolean): string {
  if (semitones % 12 === 0) return chord
  if (preferFlats) return transposeChord(chord, semitones, true)
  const parsed = parseChordName(transposeChord(chord, semitones, false))
  if (!parsed) return chord
  const minor = parsed.suffix.startsWith('m') && !parsed.suffix.startsWith('maj')
  const root = (minor ? MINOR_RESPELL : MAJOR_RESPELL)[parsed.root] ?? parsed.root
  const bass = parsed.bass === undefined ? undefined : (MAJOR_RESPELL[parsed.bass] ?? parsed.bass)
  return formatChord({ root, suffix: parsed.suffix, ...(bass === undefined ? {} : { bass }) })
}

/** Returns a new sheet with every chord name passed through fn. Tab and text lines are kept as they are. */
export function mapSheetChords(
  sections: readonly SheetSection[],
  fn: (chord: string) => string,
): SheetSection[] {
  const mapTokens = (chords: readonly ChordToken[]): ChordToken[] =>
    chords.map((t) => ({ chord: fn(t.chord), col: t.col }))
  const mapLine = (line: SheetLine): SheetLine => {
    if (line.type === 'lyric') return { ...line, chords: mapTokens(line.chords) }
    if (line.type === 'chords') return { ...line, chords: mapTokens(line.chords) }
    return line
  }
  return sections.map((s) => ({ label: s.label, lines: s.lines.map(mapLine) }))
}

/** Shifts every chord by semitones. See shiftChord for the spelling rule. */
export function transposeSheet(
  sections: readonly SheetSection[],
  semitones: number,
  preferFlats?: boolean,
): SheetSection[] {
  return mapSheetChords(sections, (c) => shiftChord(c, semitones, preferFlats))
}

/** Beginner chords: Cadd9 becomes C, G/B becomes G. */
export function simplifySheet(sections: readonly SheetSection[]): SheetSection[] {
  return mapSheetChords(sections, simplifyChord)
}

/**
 * Shapes to play with a capo. The sheet is written for sourceCapo (0 = sounding chords).
 * Each fret of capo above that lowers the shape names by one semitone:
 * a song in A with capo 2 shows G shapes.
 */
export function applyCapo(
  sections: readonly SheetSection[],
  capo: number,
  sourceCapo = 0,
  preferFlats?: boolean,
): SheetSection[] {
  return transposeSheet(sections, sourceCapo - capo, preferFlats)
}

/** Unique chord names in order of first use. */
export function chordsInOrder(sections: readonly SheetSection[]): string[] {
  const seen = new Set<string>()
  for (const section of sections) {
    for (const line of section.lines) {
      if (line.type !== 'lyric' && line.type !== 'chords') continue
      for (const token of line.chords) seen.add(token.chord)
    }
  }
  return [...seen]
}

export interface SheetView {
  transpose: number
  /** Capo fret the player uses. */
  capo: number
  /** Capo fret the source wrote the chords for. */
  sourceCapo: number
  simplify: boolean
  preferFlats?: boolean
}

/** Semitones between the names in the source sheet and the names shown. */
export function viewShift(view: SheetView): number {
  return view.transpose + view.sourceCapo - view.capo
}

/** One chord name through the same steps as the whole sheet: shift, then simplify. */
export function viewChord(chord: string, view: SheetView): string {
  const shifted = shiftChord(chord, viewShift(view), view.preferFlats)
  return view.simplify ? simplifyChord(shifted) : shifted
}

/** The sheet as shown: transposed, capo applied, optionally simplified. */
export function viewSheet(sections: readonly SheetSection[], view: SheetView): SheetSection[] {
  return mapSheetChords(sections, (c) => viewChord(c, view))
}

/** A chord written over a space belongs to the word that follows: returns that word's first column. */
function wordStart(text: string, col: number): number {
  if (text[col] !== ' ') return col
  const next = text.slice(col).search(/\S/)
  return next < 0 ? col : col + next
}

export interface LyricSegment {
  /** Chord sitting above the first character of text, when there is one. */
  chord?: string
  text: string
}

/**
 * Splits a lyric line into words, each word into segments that start at a chord.
 * The renderer draws a word as one unbreakable inline box and a segment as a chord
 * stacked on its text, so chords stay over their syllable in proportional fonts
 * and lines wrap only between words.
 */
export function lyricWords(text: string, chords: readonly ChordToken[]): LyricSegment[][] {
  const sorted = [...chords].sort((a, b) => a.col - b.col)
  const lastCol = sorted.length ? sorted[sorted.length - 1]!.col : 0
  const padded = text.padEnd(lastCol, ' ')
  const chordAt = new Map<number, string>()
  // Two chords on one column: join them so neither is lost.
  for (const t of sorted) {
    const col = wordStart(padded, Math.max(0, t.col))
    chordAt.set(col, chordAt.has(col) ? `${chordAt.get(col)} ${t.chord}` : t.chord)
  }

  const words: LyricSegment[][] = []
  let word: LyricSegment[] = []
  let segment: LyricSegment | null = null
  const closeSegment = () => {
    if (segment) word = [...word, segment]
    segment = null
  }
  const closeWord = () => {
    closeSegment()
    if (word.length) words.push(word)
    word = []
  }

  const length = Math.max(padded.length, lastCol + 1)
  for (let i = 0; i < length; i++) {
    const ch = padded[i] ?? ''
    const chord = chordAt.get(i)
    const prev: string = i > 0 ? (padded[i - 1] ?? '') : ''
    const startsWord = i > 0 && prev === ' ' && ch !== ' '
    if (startsWord) closeWord()
    if (chord !== undefined) {
      closeSegment()
      segment = { chord, text: ch }
    } else if (segment) {
      segment = { ...(segment as LyricSegment), text: (segment as LyricSegment).text + ch }
    } else {
      segment = { text: ch }
    }
  }
  closeWord()
  return words
}
