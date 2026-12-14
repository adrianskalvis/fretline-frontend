import { describe, expect, test } from 'vitest'
import type { NotationBeat, NotationMeasure } from '@shared/types'
import {
  beatUnits,
  breakLines,
  diatonicStep,
  midiToKey,
  noteKey,
  notesOccupied,
  pitchRange,
  resolveSignatures,
  soundingMidi,
  stepsOutsideStaff,
  tieLinks,
  tupletGroups,
  vexDuration,
  writtenMidi,
} from './layout'

const STANDARD = [40, 45, 50, 55, 59, 64]
const DROP_D = [38, 45, 50, 55, 59, 64]

function beat(dur: NotationBeat['dur'], patch: Partial<NotationBeat> = {}): NotationBeat {
  return { dur, notes: [{ string: 1, fret: 0 }], ...patch }
}

describe('pitch from string and fret', () => {
  test('string 1 is the high E and string 6 the low E', () => {
    expect(soundingMidi(STANDARD, { string: 1, fret: 0 })).toBe(64)
    expect(soundingMidi(STANDARD, { string: 6, fret: 3 })).toBe(43)
    expect(soundingMidi(DROP_D, { string: 6, fret: 0 })).toBe(38)
  })

  test('written pitch is one octave above the sound', () => {
    expect(writtenMidi(STANDARD, { string: 6, fret: 0 })).toBe(52)
    expect(midiToKey(writtenMidi(STANDARD, { string: 6, fret: 0 }))).toBe('e/3')
    expect(midiToKey(writtenMidi(STANDARD, { string: 2, fret: 2 }))).toBe('c#/5')
  })

  test('throws for a string the tuning does not have', () => {
    expect(() => soundingMidi(STANDARD, { string: 7, fret: 0 })).toThrow(RangeError)
  })

  test('counts letter steps and distance from the staff', () => {
    expect(diatonicStep(60)).toBe(28)
    expect(diatonicStep(61)).toBe(28)
    expect(stepsOutsideStaff(64)).toBe(0)
    expect(stepsOutsideStaff(77)).toBe(0)
    expect(stepsOutsideStaff(81)).toBe(2)
    expect(stepsOutsideStaff(52)).toBe(-7)
  })
})

describe('durations', () => {
  test('maps note values, rests and muted notes to VexFlow codes and keys', () => {
    expect(vexDuration(beat(4))).toBe('q')
    expect(vexDuration(beat(16))).toBe('16')
    expect(vexDuration(beat(8, { rest: true, notes: [] }))).toBe('8r')
    expect(vexDuration(beat(2, { notes: [] }))).toBe('hr')
    expect(noteKey(67, true)).toBe('g/4/x')
    expect(noteKey(67)).toBe('g/4')
  })

  test('dots add half, then a quarter', () => {
    expect(beatUnits(beat(4))).toBe(16)
    expect(beatUnits(beat(4, { dots: 1 }))).toBe(24)
    expect(beatUnits(beat(4, { dots: 2 }))).toBe(28)
  })
})

describe('resolveSignatures', () => {
  test('carries the signature forward and flags only real changes', () => {
    const measures: NotationMeasure[] = [
      { sig: [4, 4], beats: [] },
      { beats: [] },
      { sig: [4, 4], beats: [] },
      { sig: [6, 8], beats: [] },
      { beats: [] },
    ]

    const out = resolveSignatures(measures)

    expect(out.map((s) => s.sig.join('/'))).toEqual(['4/4', '4/4', '4/4', '6/8', '6/8'])
    expect(out.map((s) => s.changed)).toEqual([true, false, false, true, false])
  })

  test('assumes 4/4 when the first measure has no signature', () => {
    expect(resolveSignatures([{ beats: [] }])).toEqual([{ sig: [4, 4], changed: true }])
  })
})

describe('tuplets', () => {
  test('triplets take the time of 2, quintuplets and sextuplets of 4', () => {
    expect([3, 5, 6, 7, 9].map(notesOccupied)).toEqual([2, 4, 4, 4, 8])
    expect([2, 4].map(notesOccupied)).toEqual([3, 3])
  })

  test('groups two eighth triplets separately and leaves plain beats alone', () => {
    const beats = [beat(4), ...Array.from({ length: 6 }, () => beat(8, { tuplet: 3 })), beat(4)]

    expect(tupletGroups(beats)).toEqual([
      { start: 1, end: 4, count: 3 },
      { start: 4, end: 7, count: 3 },
    ])
  })

  test('a quarter plus an eighth makes one triplet', () => {
    expect(tupletGroups([beat(4, { tuplet: 3 }), beat(8, { tuplet: 3 })])).toEqual([{ start: 0, end: 2, count: 3 }])
  })

  test('six sixteenths stay one sextuplet', () => {
    const beats = Array.from({ length: 6 }, () => beat(16, { tuplet: 6 }))

    expect(tupletGroups(beats)).toEqual([{ start: 0, end: 6, count: 6 }])
  })

  test('closes a group when the count changes or the run stops short', () => {
    const beats = [beat(8, { tuplet: 3 }), beat(8, { tuplet: 3 }), beat(16, { tuplet: 5 }), beat(4)]

    expect(tupletGroups(beats)).toEqual([
      { start: 0, end: 2, count: 3 },
      { start: 2, end: 3, count: 5 },
    ])
  })
})

describe('tieLinks', () => {
  test('links a tied note to the last note on the same string, across a barline', () => {
    const measures: NotationMeasure[] = [
      { beats: [beat(2, { notes: [{ string: 2, fret: 3 }, { string: 4, fret: 0 }] }), beat(2, { notes: [{ string: 4, fret: 2 }] })] },
      { beats: [beat(1, { notes: [{ string: 2, fret: 3, tie: true }, { string: 4, fret: 2, tie: true }] })] },
    ]

    expect(tieLinks(measures)).toEqual([
      { from: { measure: 0, beat: 0 }, to: { measure: 1, beat: 0 }, string: 2 },
      { from: { measure: 0, beat: 1 }, to: { measure: 1, beat: 0 }, string: 4 },
    ])
  })

  test('ignores a tie with nothing before it and skips rests', () => {
    const measures: NotationMeasure[] = [
      { beats: [beat(4, { notes: [{ string: 1, fret: 0, tie: true }] }), beat(4, { rest: true, notes: [] })] },
    ]

    expect(tieLinks(measures)).toEqual([])
  })
})

describe('breakLines', () => {
  const options = { lineWidth: 500, leadWidth: 50, maxLastStretch: 1.5 }

  test('fills each line and gives the first measure the clef width', () => {
    const lines = breakLines([150, 150, 150, 150, 150], options)

    expect(lines.map((l) => [l.start, l.end])).toEqual([[0, 3], [3, 5]])
    expect(lines[0]!.widths).toEqual([200, 150, 150])
    expect(lines[0]!.widths.reduce((a, b) => a + b, 0)).toBe(500)
  })

  test('justifies in proportion to natural width', () => {
    const [line] = breakLines([100, 200, 100, 400], options)

    expect(line!.widths.map(Math.round)).toEqual([163, 225, 113])
  })

  test('does not stretch a short last line across the page', () => {
    const lines = breakLines([200, 200, 100], options)

    expect(lines[1]!.widths).toEqual([200])
  })

  test('gives an oversized measure its own line and handles no measures', () => {
    expect(breakLines([900, 100], options).map((l) => [l.start, l.end])).toEqual([[0, 1], [1, 2]])
    expect(breakLines([], options)).toEqual([])
  })
})

describe('pitchRange', () => {
  test('finds the lowest and highest written note and ignores rests', () => {
    const measures: NotationMeasure[] = [
      { beats: [beat(4, { notes: [{ string: 6, fret: 0 }] }), beat(4, { rest: true, notes: [] })] },
      { beats: [beat(4, { notes: [{ string: 1, fret: 12 }] })] },
    ]

    expect(pitchRange(measures, STANDARD, 0, 2)).toEqual({ low: 52, high: 88 })
    expect(pitchRange(measures, STANDARD, 0, 1)).toEqual({ low: 52, high: 52 })
    expect(pitchRange([{ beats: [] }], STANDARD, 0, 1)).toBeNull()
  })
})
