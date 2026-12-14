import { centsBetween, freqToMidiFloat, midiToFreq } from '../music/notes'

/**
 * Auto mode leaves the current string only when another string is at least this many cents closer.
 * Stops flicker when the pitch sits halfway between two strings.
 */
export const STRING_SWITCH_MARGIN_CENTS = 60
/** Chromatic mode keeps the current note until the pitch is this far from it. */
export const NOTE_SWITCH_CENTS = 60

export interface StringMatch {
  index: number
  /** Cents from the string's target to the heard pitch. Positive is sharp. */
  cents: number
}

export function centsFromMidi(freq: number, midi: number, a4: number): number {
  return centsBetween(freq, midiToFreq(midi, a4))
}

/** The string whose target is closest in cents. Null when the tuning has no strings. */
export function nearestString(freq: number, notes: readonly number[], a4: number): StringMatch | null {
  return notes.reduce<StringMatch | null>((best, midi, index) => {
    const cents = centsFromMidi(freq, midi, a4)
    return best === null || Math.abs(cents) < Math.abs(best.cents) ? { index, cents } : best
  }, null)
}

/** Nearest string with hysteresis around the current one. */
export function pickString(
  freq: number,
  notes: readonly number[],
  a4: number,
  current: number | null,
  margin: number = STRING_SWITCH_MARGIN_CENTS,
): number | null {
  const nearest = nearestString(freq, notes, a4)
  if (nearest === null) return null
  const currentMidi = current === null ? undefined : notes[current]
  if (current === null || currentMidi === undefined || nearest.index === current) return nearest.index
  const currentDistance = Math.abs(centsFromMidi(freq, currentMidi, a4))
  return currentDistance - Math.abs(nearest.cents) >= margin ? nearest.index : current
}

/** Nearest MIDI note with hysteresis around the current one (chromatic mode). */
export function pickNote(freq: number, a4: number, current: number | null, hold: number = NOTE_SWITCH_CENTS): number {
  if (current !== null && Math.abs(centsFromMidi(freq, current, a4)) <= hold) return current
  return Math.round(freqToMidiFloat(freq, a4))
}

/** Next or previous string index, wrapping around. */
export function stepString(index: number, delta: number, count: number): number {
  if (count <= 0) return 0
  return (((index + delta) % count) + count) % count
}
