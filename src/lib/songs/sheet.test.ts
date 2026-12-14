import { describe, expect, test } from 'vitest'
import type { SheetSection } from '@shared/types'
import {
  applyCapo,
  chordsInOrder,
  lyricWords,
  simplifySheet,
  transposeSheet,
  viewChord,
  viewSheet,
  viewShift,
} from './sheet'

const SHEET: SheetSection[] = [
  {
    label: 'Verse 1',
    lines: [
      { type: 'lyric', text: 'Today is gonna be the day', chords: [{ chord: 'Em7', col: 0 }, { chord: 'G', col: 9 }] },
      { type: 'chords', chords: [{ chord: 'Dsus4', col: 0 }, { chord: 'A7sus4', col: 8 }] },
      { type: 'tab', lines: ['e|--0--|', 'B|--1--|'] },
      { type: 'text', text: 'play twice' },
      { type: 'blank' },
    ],
  },
  { label: 'Chorus', lines: [{ type: 'lyric', text: 'And all the roads', chords: [{ chord: 'Cadd9', col: 4 }, { chord: 'G', col: 12 }] }] },
]

describe('transposeSheet', () => {
  test('shifts every chord and keeps columns, tab and text lines', () => {
    const out = transposeSheet(SHEET, 2)

    expect(out[0]!.lines[0]).toEqual({
      type: 'lyric',
      text: 'Today is gonna be the day',
      chords: [{ chord: 'F#m7', col: 0 }, { chord: 'A', col: 9 }],
    })
    expect(out[0]!.lines[1]).toEqual({ type: 'chords', chords: [{ chord: 'Esus4', col: 0 }, { chord: 'B7sus4', col: 8 }] })
    expect(out[0]!.lines[2]).toEqual(SHEET[0]!.lines[2])
    expect(out[0]!.lines[3]).toEqual(SHEET[0]!.lines[3])
  })

  test('does not change the input sheet', () => {
    const before = JSON.stringify(SHEET)

    transposeSheet(SHEET, 5)

    expect(JSON.stringify(SHEET)).toBe(before)
  })

  test('returns the same names after a full octave', () => {
    expect(transposeSheet(SHEET, 12)).toEqual(SHEET)
  })

  test('uses flat names when asked', () => {
    const out = transposeSheet(SHEET, 1, true)

    expect(chordsInOrder(out)).toContain('Ab')
  })
})

describe('chordsInOrder', () => {
  test('lists each chord once in order of first use', () => {
    expect(chordsInOrder(SHEET)).toEqual(['Em7', 'G', 'Dsus4', 'A7sus4', 'Cadd9'])
  })

  test('returns an empty list for a sheet with only tabs', () => {
    expect(chordsInOrder([{ label: '', lines: [{ type: 'tab', lines: ['e|-----|'] }] }])).toEqual([])
  })
})

describe('applyCapo', () => {
  const inA: SheetSection[] = [
    { label: '', lines: [{ type: 'chords', chords: [{ chord: 'A', col: 0 }, { chord: 'D', col: 4 }, { chord: 'E', col: 8 }] }] },
  ]

  test('a song in A with capo 2 shows G shapes', () => {
    expect(chordsInOrder(applyCapo(inA, 2))).toEqual(['G', 'C', 'D'])
  })

  test('capo 0 leaves the sheet as written', () => {
    expect(applyCapo(inA, 0)).toEqual(inA)
  })

  test('a sheet written for capo 2 shows sounding chords when the capo comes off', () => {
    const shapes = applyCapo(inA, 2)

    expect(chordsInOrder(applyCapo(shapes, 0, 2))).toEqual(['A', 'D', 'E'])
  })
})

describe('simplifySheet', () => {
  test('drops extensions and slash basses', () => {
    const sheet: SheetSection[] = [
      { label: '', lines: [{ type: 'chords', chords: [{ chord: 'Cadd9', col: 0 }, { chord: 'G/B', col: 6 }, { chord: 'Am9', col: 10 }] }] },
    ]

    expect(chordsInOrder(simplifySheet(sheet))).toEqual(['C', 'G', 'Am7'])
  })
})

describe('viewSheet', () => {
  const view = { transpose: 2, capo: 2, sourceCapo: 0, simplify: true }

  test('transpose up 2 and capo 2 cancel out', () => {
    expect(viewShift(view)).toBe(0)
  })

  test('shifts first, then simplifies, the same way for one chord and the whole sheet', () => {
    const shown = viewSheet(SHEET, { ...view, transpose: 0 })

    expect(chordsInOrder(shown)).toEqual(['Dm7', 'F', 'C', 'G7', 'Bb'])
    expect(viewChord('Cadd9', { ...view, transpose: 0 })).toBe('Bb')
  })
})

describe('lyricWords', () => {
  test('puts each chord on the segment that starts at its column', () => {
    const words = lyricWords('Today is gonna', [{ chord: 'Em7', col: 0 }, { chord: 'G', col: 9 }])

    expect(words).toEqual([
      [{ chord: 'Em7', text: 'Today ' }],
      [{ text: 'is ' }],
      [{ chord: 'G', text: 'gonna' }],
    ])
  })

  test('splits a word when the chord lands inside it', () => {
    const words = lyricWords('wonderwall', [{ chord: 'C', col: 6 }])

    expect(words).toEqual([[{ text: 'wonder' }, { chord: 'C', text: 'wall' }]])
  })

  test('keeps a chord placed past the end of the text', () => {
    const words = lyricWords('day', [{ chord: 'D', col: 8 }])

    expect(words.flat().map((s) => s.chord)).toContain('D')
    expect(words.flat().map((s) => s.text).join('')).toMatch(/^day\s+$/)
  })

  test('moves a chord written over a space to the next word', () => {
    const words = lyricWords('gonna be the day', [{ chord: 'G', col: 8 }])

    expect(words).toEqual([[{ text: 'gonna ' }], [{ text: 'be ' }], [{ chord: 'G', text: 'the ' }], [{ text: 'day' }]])
  })

  test('joins two chords on the same column', () => {
    const words = lyricWords('oh', [{ chord: 'C', col: 0 }, { chord: 'G', col: 0 }])

    expect(words).toEqual([[{ chord: 'C G', text: 'oh' }]])
  })

  test('returns the text unchanged when rebuilt from the segments', () => {
    const text = '  And all the roads we have to walk'

    const rebuilt = lyricWords(text, [{ chord: 'C', col: 6 }, { chord: 'D', col: 14 }]).flat().map((s) => s.text).join('')

    expect(rebuilt).toBe(text)
  })
})
