import type { NotationBeat, NotationMeasure, NotationNote } from '@shared/types'

/** Guitar music is written one octave above its sound (treble clef with an 8 below). */
export const WRITTEN_OFFSET = 12

const SHARP_LETTERS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'] as const
/** Staff letter (c = 0 ... b = 6) of each pitch class when spelled with sharps. */
const LETTER_STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] as const
const DURATION_CODE: Record<NotationBeat['dur'], string> = { 1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16', 32: '32', 64: '64' }
const DEFAULT_SIG: [number, number] = [4, 4]
/** Diatonic step numbers of the treble staff's bottom line (E4) and top line (F5). */
const BOTTOM_LINE_STEP = 4 * 7 + 2
const TOP_LINE_STEP = 5 * 7 + 3

/** Sounding MIDI of a tab note. tuning is low string first; string 1 is the highest string. */
export function soundingMidi(tuning: readonly number[], note: Pick<NotationNote, 'string' | 'fret'>): number {
  const open = tuning[tuning.length - note.string]
  if (open === undefined) throw new RangeError(`String ${note.string} is not on a ${tuning.length} string tuning`)
  return open + note.fret
}

export function writtenMidi(tuning: readonly number[], note: Pick<NotationNote, 'string' | 'fret'>): number {
  return soundingMidi(tuning, note) + WRITTEN_OFFSET
}

/** VexFlow key for a MIDI number: 61 gives "c#/4". */
export function midiToKey(midi: number): string {
  const pc = ((midi % 12) + 12) % 12
  return `${SHARP_LETTERS[pc]}/${Math.floor(midi / 12) - 1}`
}

/** Position on the staff counted in letter steps from C0. */
export function diatonicStep(midi: number): number {
  const pc = ((midi % 12) + 12) % 12
  return (Math.floor(midi / 12) - 1) * 7 + LETTER_STEP[pc]!
}

/** Letter steps a written note sits above the top line (positive) or below the bottom line (negative). */
export function stepsOutsideStaff(written: number): number {
  const step = diatonicStep(written)
  if (step > TOP_LINE_STEP) return step - TOP_LINE_STEP
  if (step < BOTTOM_LINE_STEP) return step - BOTTOM_LINE_STEP
  return 0
}

/** VexFlow duration: "8" eighth note, "qr" quarter rest. */
export function vexDuration(beat: NotationBeat): string {
  const code = DURATION_CODE[beat.dur] ?? 'q'
  return isRest(beat) ? `${code}r` : code
}

/** VexFlow key of a written note. Muted notes get an X notehead: "g/4/x". */
export function noteKey(written: number, dead = false): string {
  return dead ? `${midiToKey(written)}/x` : midiToKey(written)
}

export function isRest(beat: NotationBeat): boolean {
  return beat.rest === true || beat.notes.length === 0
}

/** Nominal length in 64th notes, dots included, tuplet ratio not applied. */
export function beatUnits(beat: NotationBeat): number {
  const base = 64 / beat.dur
  return base * (2 - 1 / 2 ** (beat.dots ?? 0))
}

export interface ResolvedSignature {
  sig: [number, number]
  /** True on the first measure and wherever the signature differs from the measure before. */
  changed: boolean
}

export function resolveSignatures(measures: readonly NotationMeasure[]): ResolvedSignature[] {
  let current = DEFAULT_SIG
  return measures.map((m, i) => {
    const next = m.sig ?? current
    const changed = i === 0 || next[0] !== current[0] || next[1] !== current[1]
    current = next
    return { sig: next, changed }
  })
}

/** Notes a tuplet of n replaces: 3 in the time of 2, 5 and 6 and 7 in the time of 4, 2 and 4 in the time of 3. */
export function notesOccupied(count: number): number {
  if (count === 2 || count === 4) return 3
  if (count < 2) return 1
  return 2 ** Math.floor(Math.log2(count - 1))
}

export interface TupletGroup {
  /** Beat indexes, inclusive start and exclusive end. */
  start: number
  end: number
  count: number
}

function isPowerOfTwo(value: number): boolean {
  if (value <= 0) return false
  const log = Math.log2(value)
  return Math.abs(log - Math.round(log)) < 1e-9
}

/**
 * Brackets for runs of beats with the same tuplet count. A group closes when its
 * nominal length equals count times a note value no shorter than its shortest note
 * (three eighths, or a quarter plus an eighth, make one triplet). A run that ends
 * early closes its group too.
 */
export function tupletGroups(beats: readonly NotationBeat[]): TupletGroup[] {
  const groups: TupletGroup[] = []
  let start = -1
  let units = 0
  let shortest = Infinity
  const close = (end: number, count: number) => {
    if (start >= 0) groups.push({ start, end, count })
    start = -1
    units = 0
    shortest = Infinity
  }
  beats.forEach((beat, i) => {
    const count = beat.tuplet && beat.tuplet > 1 ? beat.tuplet : 0
    const open = start >= 0 ? (beats[start]!.tuplet ?? 0) : 0
    if (start >= 0 && count !== open) close(i, open)
    if (count === 0) return
    if (start < 0) start = i
    units += beatUnits(beat)
    shortest = Math.min(shortest, beatUnits(beat))
    const unit = units / count
    if (isPowerOfTwo(unit) && unit >= shortest) close(i + 1, count)
  })
  if (start >= 0) close(beats.length, beats[start]!.tuplet ?? 0)
  return groups
}

export interface TieLink {
  from: { measure: number; beat: number }
  to: { measure: number; beat: number }
  string: number
}

/** For every tied note, the most recent earlier beat that plays the same string. */
export function tieLinks(measures: readonly NotationMeasure[]): TieLink[] {
  const links: TieLink[] = []
  const last = new Map<number, { measure: number; beat: number }>()
  measures.forEach((measure, m) => {
    measure.beats.forEach((beat, b) => {
      if (isRest(beat)) return
      for (const note of beat.notes) {
        const from = last.get(note.string)
        if (note.tie && from) links.push({ from, to: { measure: m, beat: b }, string: note.string })
        last.set(note.string, { measure: m, beat: b })
      }
    })
  })
  return links
}

export interface LineLayout {
  /** Measure indexes, inclusive start and exclusive end. */
  start: number
  end: number
  /** Final width of each measure in the line; they sum to the line width unless the line is short. */
  widths: number[]
}

export interface BreakOptions {
  /** Width every line fills. */
  lineWidth: number
  /** Extra width the first measure of a line needs for clef and system start. */
  leadWidth: number
  /** A short last line stretches at most by this factor, so two measures do not span a page. */
  maxLastStretch: number
}

/**
 * Greedy line breaking. natural[i] is the width measure i needs in the middle of a line.
 * Each line is then justified: spare width is shared in proportion to natural width.
 */
export function breakLines(natural: readonly number[], options: BreakOptions): LineLayout[] {
  const { lineWidth, leadWidth, maxLastStretch } = options
  const lines: { start: number; end: number }[] = []
  let start = 0
  let used = leadWidth
  natural.forEach((width, i) => {
    if (i > start && used + width > lineWidth) {
      lines.push({ start, end: i })
      start = i
      used = leadWidth
    }
    used += width
  })
  if (natural.length > start) lines.push({ start, end: natural.length })

  return lines.map((line, index) => {
    const widths = natural.slice(line.start, line.end)
    const total = widths.reduce((sum, w) => sum + w, 0)
    const room = lineWidth - leadWidth
    const full = total > 0 ? room / total : 1
    const isLast = index === lines.length - 1
    const scale = isLast ? Math.min(full, maxLastStretch) : full
    return {
      ...line,
      widths: widths.map((w, i) => w * Math.max(scale, 0) + (i === 0 ? leadWidth : 0)),
    }
  })
}

/** Highest and lowest written pitch in a range of measures, or null when it holds only rests. */
export function pitchRange(
  measures: readonly NotationMeasure[],
  tuning: readonly number[],
  start: number,
  end: number,
): { low: number; high: number } | null {
  let low = Infinity
  let high = -Infinity
  for (const measure of measures.slice(start, end)) {
    for (const beat of measure.beats) {
      if (isRest(beat)) continue
      for (const note of beat.notes) {
        if (tuning[tuning.length - note.string] === undefined) continue
        const midi = writtenMidi(tuning, note)
        low = Math.min(low, midi)
        high = Math.max(high, midi)
      }
    }
  }
  return Number.isFinite(low) ? { low, high } : null
}
