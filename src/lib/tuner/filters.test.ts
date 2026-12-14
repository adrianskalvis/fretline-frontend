import { describe, expect, test } from 'vitest'
import {
  EMPTY_GUARD,
  guardOctave,
  isOctaveJump,
  median,
  OCTAVE_MAX_REJECTS,
  pushWindow,
  smoothNeedle,
  type OctaveGuard,
} from './filters'

describe('median', () => {
  test('returns the middle value of an odd sized list', () => {
    expect(median([110, 220, 109, 111, 110.5])).toBe(110.5)
  })

  test('averages the two middle values of an even sized list', () => {
    expect(median([1, 4, 2, 3])).toBe(2.5)
  })

  test('returns NaN for an empty list', () => {
    expect(median([])).toBeNaN()
  })

  test('does not reorder the input', () => {
    const values = [3, 1, 2]
    median(values)
    expect(values).toEqual([3, 1, 2])
  })
})

describe('pushWindow', () => {
  test('keeps only the last 5 readings by default', () => {
    const window = [1, 2, 3, 4, 5, 6, 7].reduce<number[]>((w, v) => pushWindow(w, v), [])
    expect(window).toEqual([3, 4, 5, 6, 7])
  })

  test('returns a new array', () => {
    const before = [1, 2]
    const after = pushWindow(before, 3)
    expect(before).toEqual([1, 2])
    expect(after).toEqual([1, 2, 3])
  })

  test('one octave outlier in five readings does not move the median', () => {
    const window = [110, 110.2, 220, 109.9, 110.1]
    expect(median(window)).toBeCloseTo(110.1, 5)
  })
})

describe('isOctaveJump', () => {
  test('flags a reading at twice the stable pitch', () => {
    expect(isOctaveJump(220.5, 110)).toBe(true)
  })

  test('flags a reading at half the stable pitch', () => {
    expect(isOctaveJump(54.8, 110)).toBe(true)
  })

  test('does not flag the next string up (a fourth)', () => {
    expect(isOctaveJump(146.83, 110)).toBe(false)
  })
})

describe('guardOctave', () => {
  test('accepts the first reading and stores it as stable', () => {
    const result = guardOctave(EMPTY_GUARD, 110)
    expect(result.accepted).toBe(true)
    expect(result.guard).toEqual({ stable: 110, rejected: 0 })
  })

  test('rejects a 2x reading and keeps the stable pitch', () => {
    const guard: OctaveGuard = { stable: 110, rejected: 0 }
    const result = guardOctave(guard, 220)
    expect(result.accepted).toBe(false)
    expect(result.guard).toEqual({ stable: 110, rejected: 1 })
  })

  test('rejects a 0.5x reading', () => {
    expect(guardOctave({ stable: 110, rejected: 0 }, 55).accepted).toBe(false)
  })

  test('a normal reading after a rejection clears the reject count', () => {
    const result = guardOctave({ stable: 110, rejected: 2 }, 110.4)
    expect(result.accepted).toBe(true)
    expect(result.guard.rejected).toBe(0)
  })

  test('accepts the octave as a new note after the reject limit', () => {
    let guard: OctaveGuard = { stable: 110, rejected: 0 }
    const accepted: boolean[] = []
    for (let i = 0; i <= OCTAVE_MAX_REJECTS; i++) {
      const result = guardOctave(guard, 220)
      guard = result.guard
      accepted.push(result.accepted)
    }
    expect(accepted).toEqual([false, false, false, false, true])
    expect(guard.stable).toBe(220)
  })

  test('reports a jump only when an octave change is accepted', () => {
    expect(guardOctave({ stable: 110, rejected: OCTAVE_MAX_REJECTS }, 220).jumped).toBe(true)
    expect(guardOctave({ stable: 110, rejected: 0 }, 146.83).jumped).toBe(false)
  })
})

describe('smoothNeedle', () => {
  test('starts on the target when there is no previous position', () => {
    expect(smoothNeedle(null, 12, 33)).toBe(12)
  })

  test('moves part of the way toward the target each frame', () => {
    const next = smoothNeedle(0, 30, 33)
    expect(next).toBeGreaterThan(0)
    expect(next).toBeLessThan(30)
  })

  test('covers about 63 percent of the distance after one time constant', () => {
    expect(smoothNeedle(0, 10, 90, 90)).toBeCloseTo(6.32, 2)
  })

  test('converges on the target over many frames', () => {
    let needle: number | null = -40
    for (let i = 0; i < 60; i++) needle = smoothNeedle(needle, 20, 33)
    expect(needle).toBeCloseTo(20, 3)
  })

  test('clamps the target to the meter range', () => {
    expect(smoothNeedle(null, 380, 33)).toBe(50)
    expect(smoothNeedle(null, -380, 33)).toBe(-50)
  })

  test('holds position when no time has passed', () => {
    expect(smoothNeedle(7, 30, 0)).toBe(7)
  })
})
