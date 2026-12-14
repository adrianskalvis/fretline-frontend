import { describe, expect, test } from 'vitest'
import { midiToFreq } from '../music/notes'
import { PRESET_TUNINGS, STANDARD } from '../music/tunings'
import { nearestString, pickNote, pickString, stepString, STRING_SWITCH_MARGIN_CENTS } from './strings'

const A4 = 440
const notes = STANDARD.notes

/** Frequency `cents` away from a MIDI note. */
function detuned(midi: number, cents: number, a4 = A4): number {
  return midiToFreq(midi, a4) * 2 ** (cents / 1200)
}

describe('nearestString', () => {
  test('finds each open string of standard tuning at its exact pitch', () => {
    const found = notes.map((midi) => nearestString(midiToFreq(midi), notes, A4)?.index)
    expect(found).toEqual([0, 1, 2, 3, 4, 5])
  })

  test('reports signed cents from the target', () => {
    const flat = nearestString(detuned(45, -18), notes, A4)
    expect(flat?.index).toBe(1)
    expect(flat?.cents).toBeCloseTo(-18, 6)
  })

  test('uses the A4 reference', () => {
    const match = nearestString(midiToFreq(45, 432), notes, 432)
    expect(match?.cents).toBeCloseTo(0, 6)
  })

  test('finds the low D of Drop D', () => {
    const dropD = PRESET_TUNINGS.find((t) => t.id === 'drop-d')!
    expect(nearestString(73.42, dropD.notes, A4)?.index).toBe(0)
  })

  test('returns null for a tuning with no strings', () => {
    expect(nearestString(110, [], A4)).toBeNull()
  })
})

describe('pickString', () => {
  test('picks the nearest string when none is active', () => {
    expect(pickString(midiToFreq(50), notes, A4, null)).toBe(2)
  })

  test('keeps the current string at the midpoint between two strings', () => {
    // 250 cents above E2 is halfway to A2.
    const freq = detuned(40, 250)
    expect(pickString(freq, notes, A4, 0)).toBe(0)
    expect(pickString(freq, notes, A4, 1)).toBe(1)
  })

  test('does not flip while the pitch wobbles around the midpoint', () => {
    const wobble = [240, 262, 245, 268, 251, 239, 270]
    const picks = wobble.reduce<number[]>((acc, cents) => {
      const current = acc[acc.length - 1] ?? 0
      return [...acc, pickString(detuned(40, cents), notes, A4, current)!]
    }, [])
    expect(new Set(picks)).toEqual(new Set([0]))
  })

  test('switches once the other string is closer by the margin', () => {
    const past = 250 + STRING_SWITCH_MARGIN_CENTS / 2 + 1
    expect(pickString(detuned(40, past), notes, A4, 0)).toBe(1)
  })

  test('switches at once to a string played at pitch', () => {
    expect(pickString(midiToFreq(64), notes, A4, 0)).toBe(5)
  })

  test('falls back to the nearest string when the current index is out of range', () => {
    expect(pickString(midiToFreq(55), notes, A4, 9)).toBe(3)
  })
})

describe('pickNote', () => {
  test('rounds to the nearest note when none is held', () => {
    expect(pickNote(detuned(57, 30), A4, null)).toBe(57)
  })

  test('holds the current note just past the 50 cent boundary', () => {
    expect(pickNote(detuned(57, 55), A4, 57)).toBe(57)
  })

  test('moves to the next note beyond the hold range', () => {
    expect(pickNote(detuned(57, 70), A4, 57)).toBe(58)
  })
})

describe('stepString', () => {
  test('wraps from the last string to the first', () => {
    expect(stepString(5, 1, 6)).toBe(0)
  })

  test('wraps from the first string to the last', () => {
    expect(stepString(0, -1, 6)).toBe(5)
  })

  test('returns 0 when there are no strings', () => {
    expect(stepString(2, 1, 0)).toBe(0)
  })
})
