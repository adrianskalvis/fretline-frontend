import { nameToPitchClass, noteName, pitchClass } from '../music/notes'
import { STANDARD } from '../music/tunings'

/**
 * Note data shared by lessons, drills and the Staff component.
 * All MIDI numbers are sounding pitch. Guitar music is written one octave higher,
 * so the staff draws midi + 12.
 */

export type Duration = 'w' | 'h' | 'q' | '8' | '16'

export interface FretPosition {
  /** 0 = low E string. */
  string: number
  fret: number
}

export interface StaffNote {
  /** Sounding MIDI notes. One for a note, several for a chord, none for a rest. */
  midi: readonly number[]
  duration: Duration
  dots?: number
  /** Tied to the next note. */
  tie?: boolean
  /** Spelling per note ("F#", "Bb"). Sharps are used when missing. */
  names?: readonly string[]
  /** Tab positions per note. First position is used when missing. */
  positions?: readonly FretPosition[]
  /** Text printed under the note, used in lessons ("E", "fret 3"). */
  label?: string
}

export interface StaffSpec {
  notes: readonly StaffNote[]
  /** Major key name: C, G, D, A, E, F. */
  key?: string
  /** "4/4", "3/4", "6/8". */
  time?: string
}

export const GUITAR_WRITTEN_SHIFT = 12
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11] as const

/** Notes changed by each key signature taught in stage 4. */
export const KEY_SIGNATURES: Readonly<Record<string, readonly string[]>> = {
  C: [],
  G: ['F#'],
  D: ['F#', 'C#'],
  A: ['F#', 'C#', 'G#'],
  E: ['F#', 'C#', 'G#', 'D#'],
  F: ['Bb'],
}

const QUARTERS: Record<Duration, number> = { w: 4, h: 2, q: 1, '8': 0.5, '16': 0.25 }

/** Length in quarter notes, dots included. */
export function quartersOf(note: Pick<StaffNote, 'duration' | 'dots'>): number {
  const base = QUARTERS[note.duration]
  return note.dots ? base * (2 - 0.5 ** note.dots) : base
}

/** Quarter notes per measure: 4 for 4/4, 3 for 3/4 and 6/8. */
export function measureQuarters(time: string): number {
  const [num, den] = time.split('/').map(Number)
  if (!num || !den) return 4
  return (num * 4) / den
}

/** Splits notes into measures by length. A last short measure is kept. */
export function measuresOf(notes: readonly StaffNote[], time: string): StaffNote[][] {
  const size = measureQuarters(time)
  const out: StaffNote[][] = []
  let current: StaffNote[] = []
  let filled = 0
  for (const n of notes) {
    current = [...current, n]
    filled += quartersOf(n)
    if (filled >= size - 1e-6) {
      out.push(current)
      current = []
      filled = 0
    }
  }
  return current.length > 0 ? [...out, current] : out
}

export interface Spelled {
  letter: string
  accidental: '' | '#' | 'b'
  /** Octave of the letter in scientific notation, for the given MIDI number. */
  octave: number
}

/** Spells a MIDI number. `name` forces a spelling such as "Bb"; it is ignored when it names another pitch. */
export function spell(midi: number, name?: string, preferFlats = false): Spelled {
  const fits = name !== undefined && nameToPitchClass(name) === pitchClass(midi)
  const text = fits ? name! : noteName(midi, preferFlats)
  const letter = text[0]!.toUpperCase()
  const accidental = (text[1] ?? '') as Spelled['accidental']
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0
  // The natural letter sits `shift` semitones away, which can cross an octave (Cb, B#).
  const octave = Math.floor((midi - shift) / 12) - 1
  return { letter, accidental, octave }
}

/** VexFlow key for the written pitch of a sounding MIDI note: 64 gives "e/5". */
export function vexKey(midi: number, name?: string, preferFlats = false): string {
  const s = spell(midi + GUITAR_WRITTEN_SHIFT, name, preferFlats)
  return `${s.letter.toLowerCase()}${s.accidental}/${s.octave}`
}

/** Spelling that fits a key signature: F# in G, Bb in F. */
export function nameInKey(midi: number, key = 'C'): string {
  const sig = KEY_SIGNATURES[key] ?? []
  const hit = sig.find((n) => nameToPitchClass(n) === pitchClass(midi))
  return hit ?? noteName(midi, key === 'F')
}

/** Bottom line of the treble staff is written E4. Steps count lines and spaces upward from it. */
const BOTTOM_LINE_INDEX = 4 * 7 + 2
/** Written E3 (low E string) to written C6 (high E string, fret 8). */
export const MIN_STEP = -7
export const MAX_STEP = 12

/** Staff position of a sounding MIDI note: 0 = bottom line, 1 = first space, -2 = first ledger line below. */
export function staffStep(midi: number, name?: string): number {
  const s = spell(midi + GUITAR_WRITTEN_SHIFT, name)
  return s.octave * 7 + LETTERS.indexOf(s.letter as (typeof LETTERS)[number]) - BOTTOM_LINE_INDEX
}

export interface StaffPitch {
  step: number
  letter: string
  /** Sounding MIDI of the natural note at this line or space. */
  midi: number
}

/** The natural note written at a staff step, as it sounds on the guitar. */
export function pitchAtStep(step: number): StaffPitch {
  const clamped = Math.max(MIN_STEP, Math.min(MAX_STEP, Math.round(step)))
  const index = clamped + BOTTOM_LINE_INDEX
  const octave = Math.floor(index / 7)
  const letterIndex = index - octave * 7
  const written = (octave + 1) * 12 + LETTER_SEMITONES[letterIndex]!
  return { step: clamped, letter: LETTERS[letterIndex]!, midi: written - GUITAR_WRITTEN_SHIFT }
}

export function isLine(step: number): boolean {
  return Math.abs(step) % 2 === 0
}

/** Ledger lines a staff step needs: negative below the staff, positive above. */
export function ledgerLines(step: number): number {
  if (step <= -2) return -Math.floor(-step / 2)
  if (step >= 10) return Math.floor((step - 8) / 2)
  return 0
}

/** Every string and fret that sounds this MIDI note. */
export function positionsFor(
  midi: number,
  tuning: readonly number[] = STANDARD.notes,
  maxFret = 12,
): FretPosition[] {
  return tuning.flatMap((open, string) => {
    const fret = midi - open
    return fret >= 0 && fret <= maxFret ? [{ string, fret }] : []
  })
}

/** The lowest fret that sounds the note; the higher string wins a tie. Used for tab. */
export function firstPosition(midi: number, tuning: readonly number[] = STANDARD.notes): FretPosition | null {
  const all = positionsFor(midi, tuning, 24)
  if (all.length === 0) return null
  return all.reduce((best, p) => (p.fret <= best.fret ? p : best))
}

const NOTE_TOKEN = /^(r|[A-G][#b]?-?\d)(?::(w|h|q|8|16))?(\.?)(~?)$/
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function tokenMidi(label: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(label)!
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return (Number(m[3]) + 1) * 12 + LETTER_PC[m[1]!]! + shift
}

/**
 * Parses "E4:q F4:8 r:q G3:h. A3:q~ A3:q". Pitches are sounding pitch.
 * "." adds a dot, "~" ties to the next note, "|" is ignored (measures come from the meter).
 * Throws on a bad token, so a typo in lesson data fails a test.
 */
export function parseNotes(text: string): StaffNote[] {
  return text
    .split(/\s+/)
    .filter((t) => t && t !== '|')
    .map((token) => {
      const m = NOTE_TOKEN.exec(token)
      if (!m) throw new Error(`Bad note token "${token}"`)
      const rest = m[1] === 'r'
      const base: StaffNote = {
        midi: rest ? [] : [tokenMidi(m[1]!)],
        duration: (m[2] ?? 'q') as Duration,
      }
      const named = rest || m[1]!.length === 2 ? base : { ...base, names: [m[1]!.slice(0, -1)] }
      const dotted = m[3] ? { ...named, dots: 1 } : named
      return m[4] ? { ...dotted, tie: true } : dotted
    })
}

/**
 * Start time of every sounded note in quarter notes from the start.
 * Rests and the second note of a tie make no onset.
 */
export function onsetQuarters(notes: readonly StaffNote[]): number[] {
  const out: number[] = []
  let t = 0
  let tiedFromPrevious = false
  for (const n of notes) {
    if (n.midi.length > 0 && !tiedFromPrevious) out.push(t)
    tiedFromPrevious = n.midi.length > 0 && !!n.tie
    t += quartersOf(n)
  }
  return out
}

/** Flat indexes of the notes that make an onset, in the same order as onsetQuarters. */
export function onsetIndexes(notes: readonly StaffNote[]): number[] {
  return notes.flatMap((n, i) => {
    const previous = notes[i - 1]
    const tiedFromPrevious = !!previous && previous.midi.length > 0 && !!previous.tie
    return n.midi.length > 0 && !tiedFromPrevious ? [i] : []
  })
}

/** Start of every note and rest in quarter notes, for following the music with a marker. */
export function startQuarters(notes: readonly StaffNote[]): number[] {
  let t = 0
  return notes.map((n) => {
    const at = t
    t += quartersOf(n)
    return at
  })
}

export function totalQuarters(notes: readonly StaffNote[]): number {
  return notes.reduce((sum, n) => sum + quartersOf(n), 0)
}

/** One whole note, for single note cards. */
export function singleNote(midi: number, name?: string, position?: FretPosition): StaffNote {
  return {
    midi: [midi],
    duration: 'w',
    ...(name ? { names: [name] } : {}),
    ...(position ? { positions: [position] } : {}),
  }
}
