export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const

export const A4_MIDI = 69
export const DEFAULT_A4 = 440
export const MIN_A4 = 430
export const MAX_A4 = 450

export interface NoteReading {
  /** Nearest whole MIDI note. */
  midi: number
  /** Pitch class name without octave, for example "F#". */
  name: string
  octave: number
  /** Distance from the nearest note, -50 to +50. */
  cents: number
  freq: number
}

export function midiToFreq(midi: number, a4: number = DEFAULT_A4): number {
  return a4 * 2 ** ((midi - A4_MIDI) / 12)
}

export function freqToMidiFloat(freq: number, a4: number = DEFAULT_A4): number {
  return A4_MIDI + 12 * Math.log2(freq / a4)
}

/** Cents from target to freq. Positive means freq is sharp. */
export function centsBetween(freq: number, target: number): number {
  return 1200 * Math.log2(freq / target)
}

export function pitchClass(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12
}

export function octaveOf(midi: number): number {
  return Math.floor(Math.round(midi) / 12) - 1
}

export function noteName(midi: number, preferFlats = false): string {
  const names = preferFlats ? FLAT_NAMES : SHARP_NAMES
  return names[pitchClass(midi)] as string
}

/** Name with octave in scientific pitch notation, for example "E2". */
export function noteLabel(midi: number, preferFlats = false): string {
  return `${noteName(midi, preferFlats)}${octaveOf(midi)}`
}

export function freqToNote(freq: number, a4: number = DEFAULT_A4, preferFlats = false): NoteReading {
  const exact = freqToMidiFloat(freq, a4)
  const midi = Math.round(exact)
  return {
    midi,
    name: noteName(midi, preferFlats),
    octave: octaveOf(midi),
    cents: (exact - midi) * 100,
    freq,
  }
}

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

/** "C#", "Db", "E" to pitch class 0 to 11. Returns null for anything else. */
export function nameToPitchClass(name: string): number | null {
  const m = /^([A-Ga-g])([#b]?)$/.exec(name.trim())
  if (!m) return null
  const base = LETTER_PC[m[1]!.toUpperCase()]!
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return (base + shift + 12) % 12
}

/** "E2", "C#4", "Bb3" to MIDI. Returns null for anything else. */
export function parseNote(label: string): number | null {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(label.trim())
  if (!m) return null
  const base = LETTER_PC[m[1]!.toUpperCase()]!
  const shift = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  return (Number(m[3]) + 1) * 12 + base + shift
}
