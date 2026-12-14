import { describe, expect, test } from 'vitest'
import { PRESET_TUNINGS, STANDARD, TUNING_RANGE } from '../music/tunings'
import {
  allTunings,
  buildCustomTuning,
  clampA4,
  cleanTuningName,
  MAX_TUNING_NAME,
  newCustomId,
  readCustomTunings,
  stepStringNote,
  validateDraft,
} from './customTuning'

describe('stepStringNote', () => {
  test('raises one string by a semitone and leaves the input alone', () => {
    const next = stepStringNote(STANDARD.notes, 0, 1)
    expect(next).toEqual([41, 45, 50, 55, 59, 64])
    expect(STANDARD.notes[0]).toBe(40)
  })

  test('stops at the bottom of the range', () => {
    expect(stepStringNote([TUNING_RANGE.min, 45, 50, 55, 59, 64], 0, -1)[0]).toBe(TUNING_RANGE.min)
  })

  test('stops at the top of the range', () => {
    expect(stepStringNote([40, 45, 50, 55, 59, TUNING_RANGE.max], 5, 1)[5]).toBe(TUNING_RANGE.max)
  })
})

describe('cleanTuningName', () => {
  test('trims and collapses spaces', () => {
    expect(cleanTuningName('  Open   C  ')).toBe('Open C')
  })

  test('cuts names longer than the limit', () => {
    expect(cleanTuningName('x'.repeat(80))).toHaveLength(MAX_TUNING_NAME)
  })
})

describe('validateDraft', () => {
  test('requires a name', () => {
    expect(validateDraft('   ', STANDARD.notes)).toBe('name')
  })

  test('requires six notes in range', () => {
    expect(validateDraft('Low', [20, 45, 50, 55, 59, 64])).toBe('notes')
    expect(validateDraft('Five', [40, 45, 50, 55, 59])).toBe('notes')
  })

  test('accepts a named tuning in range', () => {
    expect(validateDraft('Open C', [36, 43, 48, 55, 60, 64])).toBeNull()
  })
})

describe('buildCustomTuning', () => {
  test('marks the tuning custom and cleans the name', () => {
    const tuning = buildCustomTuning('custom-1', ' Open C ', [36, 43, 48, 55, 60, 64])
    expect(tuning).toEqual({ id: 'custom-1', name: 'Open C', notes: [36, 43, 48, 55, 60, 64], custom: true })
  })
})

describe('newCustomId', () => {
  test('is prefixed and differs across times', () => {
    expect(newCustomId(1000, 0.5)).toMatch(/^custom-/)
    expect(newCustomId(1000, 0.5)).not.toBe(newCustomId(1001, 0.5))
  })
})

describe('readCustomTunings', () => {
  test('keeps valid records and uses the record id', () => {
    const records = [{ id: 'custom-a', data: { id: 'other', name: 'Open C', notes: [36, 43, 48, 55, 60, 64] } }]
    expect(readCustomTunings(records)).toEqual([
      { id: 'custom-a', name: 'Open C', notes: [36, 43, 48, 55, 60, 64], custom: true },
    ])
  })

  test('drops malformed records', () => {
    const records = [
      { id: 'a', data: null },
      { id: 'b', data: { name: 'No notes' } },
      { id: 'c', data: { name: 'Bad', notes: [1, 2, 3, 4, 5, 6] } },
      { id: 'd', data: { name: 7, notes: [40, 45, 50, 55, 59, 64] } },
    ]
    expect(readCustomTunings(records)).toEqual([])
  })
})

describe('allTunings', () => {
  test('lists presets first, then custom tunings', () => {
    const custom = buildCustomTuning('custom-1', 'Mine', STANDARD.notes)
    const list = allTunings([custom])
    expect(list).toHaveLength(PRESET_TUNINGS.length + 1)
    expect(list[0]).toBe(STANDARD)
    expect(list[list.length - 1]).toBe(custom)
  })
})

describe('clampA4', () => {
  test('keeps the reference between 430 and 450 Hz', () => {
    expect(clampA4(429)).toBe(430)
    expect(clampA4(451)).toBe(450)
    expect(clampA4(442.4)).toBe(442)
  })
})
