import { describe, expect, test } from 'vitest'
import { isChordName, parseChordName, simplifyChord, transposeChord } from './chordName'

describe('parseChordName', () => {
  test('reads root, suffix and slash bass', () => {
    expect(parseChordName('F#m7/A')).toEqual({ root: 'F#', suffix: 'm7', bass: 'A' })
    expect(parseChordName('C')).toEqual({ root: 'C', suffix: '' })
  })

  test('normalizes common suffix spellings', () => {
    expect(parseChordName('Amin')?.suffix).toBe('m')
    expect(parseChordName('CM7')?.suffix).toBe('maj7')
    expect(parseChordName('Dsus')?.suffix).toBe('sus4')
  })

  test('rejects lyric words', () => {
    expect(isChordName('Today')).toBe(false)
    expect(isChordName('And')).toBe(false)
    expect(isChordName('Em')).toBe(true)
  })
})

describe('transposeChord', () => {
  test('moves root and bass by semitones', () => {
    expect(transposeChord('G/B', 2)).toBe('A/C#')
    expect(transposeChord('Em', -2)).toBe('Dm')
  })

  test('keeps flat spelling for flat roots', () => {
    expect(transposeChord('Bb', 2)).toBe('C')
    expect(transposeChord('Eb7', 1)).toBe('E7')
    expect(transposeChord('F', 1)).toBe('Gb')
  })

  test('returns non chords unchanged', () => {
    expect(transposeChord('N.C.', 3)).toBe('N.C.')
  })
})

describe('simplifyChord', () => {
  test('drops extensions and bass notes', () => {
    expect(simplifyChord('Cadd9')).toBe('C')
    expect(simplifyChord('Am9')).toBe('Am7')
    expect(simplifyChord('G/B')).toBe('G')
    expect(simplifyChord('Dsus4')).toBe('D')
  })
})
