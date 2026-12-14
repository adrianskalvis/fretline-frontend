import { describe, expect, test } from 'vitest'
import {
  centsBetween,
  freqToNote,
  midiToFreq,
  nameToPitchClass,
  noteLabel,
  noteName,
  parseNote,
} from './notes'

describe('midiToFreq', () => {
  test('A4 is 440 Hz and A2 is 110 Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6)
    expect(midiToFreq(45)).toBeCloseTo(110, 6)
  })

  test('low E2 is 82.41 Hz and C2 is 65.41 Hz', () => {
    expect(midiToFreq(40)).toBeCloseTo(82.407, 2)
    expect(midiToFreq(36)).toBeCloseTo(65.406, 2)
  })

  test('follows the A4 reference', () => {
    expect(midiToFreq(69, 432)).toBeCloseTo(432, 6)
  })
})

describe('freqToNote', () => {
  test('reads 110 Hz as A2 within 1 cent', () => {
    const r = freqToNote(110)
    expect(r.name).toBe('A')
    expect(r.octave).toBe(2)
    expect(Math.abs(r.cents)).toBeLessThan(1)
  })

  test('reports sharp readings as positive cents', () => {
    const r = freqToNote(midiToFreq(40) * 2 ** (10 / 1200))
    expect(r.midi).toBe(40)
    expect(r.cents).toBeCloseTo(10, 4)
  })

  test('rounds to the nearest note across the half step boundary', () => {
    expect(freqToNote(midiToFreq(40.6)).midi).toBe(41)
  })
})

describe('names', () => {
  test('sharps by default and flats on request', () => {
    expect(noteName(61)).toBe('C#')
    expect(noteName(61, true)).toBe('Db')
    expect(noteLabel(40)).toBe('E2')
  })

  test('parseNote reads scientific pitch labels', () => {
    expect(parseNote('E2')).toBe(40)
    expect(parseNote('C#4')).toBe(61)
    expect(parseNote('Bb3')).toBe(58)
    expect(parseNote('H2')).toBeNull()
  })

  test('nameToPitchClass handles sharps and flats', () => {
    expect(nameToPitchClass('Db')).toBe(1)
    expect(nameToPitchClass('B#')).toBe(0)
    expect(nameToPitchClass('Cb')).toBe(11)
    expect(nameToPitchClass('X')).toBeNull()
  })
})

describe('centsBetween', () => {
  test('an octave is 1200 cents', () => {
    expect(centsBetween(220, 110)).toBeCloseTo(1200, 6)
  })
})
