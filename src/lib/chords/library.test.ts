import { describe, expect, test } from 'vitest'
import raw from '../../data/chords.json'
import { STANDARD } from '../music/tunings'
import {
  ROOTS,
  allChords,
  basicChords,
  chordNotes,
  decodeShape,
  findChord,
  isSlashChord,
  searchChords,
  shapeText,
} from './library'

const firstFrets = (name: string) => findChord(name)?.shapes[0]?.frets

describe('converter output (chords.json)', () => {
  test('holds 12 roots and every source chord', () => {
    expect(raw.roots).toEqual(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'])
    expect(raw.chords).toHaveLength(529)
    expect(raw.chords.reduce((n, c) => n + c.p.length, 0)).toBe(2069)
  })

  test('normalizes "major" to "" and "minor" to "m"', () => {
    const suffixes = new Set(raw.chords.map((c) => c.s))

    expect(suffixes.has('major')).toBe(false)
    expect(suffixes.has('minor')).toBe(false)
    expect(suffixes.has('')).toBe(true)
    expect(suffixes.has('m')).toBe(true)
  })

  test('stores open C with the low E string first: x32010', () => {
    const c = raw.chords.find((x) => x.r === 'C' && x.s === '')

    expect(c?.p[0]).toBe('x32010 032010 1')
  })

  test('stores absolute frets for shapes up the neck', () => {
    const c = findChord('C')!
    const barreAtThree = c.shapes.find((s) => s.baseFret === 3)

    expect(barreAtThree?.frets).toEqual([3, 3, 5, 5, 5, 3])
    expect(barreAtThree?.barres).toEqual([{ fret: 3, from: 0, to: 5 }])
  })

  test('every shape has 6 strings, valid fingers and barres inside the window', () => {
    for (const entry of allChords()) {
      for (const shape of entry.shapes) {
        expect(shape.frets).toHaveLength(6)
        expect(shape.fingers).toHaveLength(6)
        expect(shape.fingers.every((f) => f >= 0 && f <= 4)).toBe(true)
        const fretted = shape.frets.filter((f) => f > 0)
        expect(Math.max(...fretted) - shape.baseFret).toBeLessThan(5)
        expect(Math.min(...fretted)).toBeGreaterThanOrEqual(shape.baseFret)
        for (const b of shape.barres) {
          expect(b.from).toBeLessThan(b.to)
          expect(shape.frets[b.from]).toBe(b.fret)
          expect(shape.frets[b.to]).toBe(b.fret)
        }
      }
    }
  })

  test('keeps slash chords', () => {
    expect(raw.chords.some((c) => c.r === 'C' && c.s === '/E')).toBe(true)
    expect(raw.chords.some((c) => c.r === 'A' && c.s === 'm/G')).toBe(true)
  })

  test('orders shapes from the nut up the neck', () => {
    for (const entry of allChords()) {
      const tops = entry.shapes.map((s) => Math.max(4, ...s.frets))
      expect(tops).toEqual([...tops].sort((a, b) => a - b))
    }
  })
})

describe('levels', () => {
  test('basic level has about 30 chords, all others are advanced', () => {
    expect(basicChords()).toHaveLength(29)
    expect(allChords().filter((c) => c.level === 'advanced')).toHaveLength(500)
  })

  test('basic chords are open shapes at the nut, except F', () => {
    for (const entry of basicChords()) {
      const shape = entry.shapes[0]!
      expect(shape.baseFret).toBe(1)
      if (entry.name !== 'F') expect(shape.frets.some((f) => f === 0)).toBe(true)
    }
  })

  test('F is basic and its first shape is the full barre at fret 1', () => {
    const f = findChord('F')!

    expect(f.level).toBe('basic')
    expect(f.shapes[0]!.barres).toEqual([{ fret: 1, from: 0, to: 5 }])
  })

  test('slash chords and barre chords are advanced', () => {
    expect(findChord('C/E')?.level).toBe('advanced')
    expect(findChord('Bm')?.level).toBe('advanced')
  })
})

describe('findChord', () => {
  test('finds well known open shapes', () => {
    expect(firstFrets('C')).toEqual([-1, 3, 2, 0, 1, 0])
    expect(firstFrets('G')).toEqual([3, 2, 0, 0, 0, 3])
    expect(firstFrets('Am')).toEqual([-1, 0, 2, 2, 1, 0])
    expect(firstFrets('E7')).toEqual([0, 2, 0, 1, 0, 0])
  })

  test.each([
    ['Db', 'C#'],
    ['D#', 'Eb'],
    ['Gb', 'F#'],
    ['G#', 'Ab'],
    ['A#', 'Bb'],
    ['Gbm7', 'F#m7'],
    ['A#maj7', 'Bbmaj7'],
  ])('resolves enharmonic root %s to %s', (asked, stored) => {
    expect(findChord(asked)?.name).toBe(stored)
  })

  test.each([
    ['Cmaj', 'C'],
    ['CM', 'C'],
    ['Cmin', 'Cm'],
    ['C-', 'Cm'],
    ['Cmin7', 'Cm7'],
    ['CM7', 'Cmaj7'],
    ['Csus', 'Csus4'],
    ['C+', 'Caug'],
    ['C°', 'Cdim'],
    ['CmM7', 'Cmmaj7'],
    ['C7#5', 'Caug7'],
  ])('resolves suffix alias %s to %s', (asked, stored) => {
    expect(findChord(asked)?.name).toBe(stored)
  })

  test('returns the exact slash chord when the library has it', () => {
    expect(findChord('C/E')?.name).toBe('C/E')
    expect(findChord('Am/G')?.name).toBe('Am/G')
    expect(findChord('D/Gb')?.name).toBe('D/F#')
  })

  test('falls back to the base chord when the slash chord is missing', () => {
    expect(findChord('Cmaj7/E')?.name).toBe('Cmaj7')
    expect(findChord('C/C')?.name).toBe('C')
  })

  test('returns null for text that is not a chord or a suffix the library lacks', () => {
    expect(findChord('Hello')).toBeNull()
    expect(findChord('')).toBeNull()
    expect(findChord('C5')).toBeNull()
  })

  test('every root has major, minor and 7', () => {
    for (const root of ROOTS) {
      expect(findChord(root)).not.toBeNull()
      expect(findChord(`${root}m`)).not.toBeNull()
      expect(findChord(`${root}7`)).not.toBeNull()
    }
  })
})

describe('searchChords', () => {
  test('returns nothing for an empty query', () => {
    expect(searchChords('  ')).toEqual([])
  })

  test('puts the exact name first', () => {
    expect(searchChords('F#m7')[0]?.name).toBe('F#m7')
    expect(searchChords('am')[0]?.name).toBe('Am')
  })

  test('matches by prefix, ignoring case, slash chords last', () => {
    const names = searchChords('c').map((c) => c.name)

    expect(names[0]).toBe('C')
    expect(names).toContain('Cmaj7')
    expect(names).toContain('C#m')
    expect(names.indexOf('C7')).toBeLessThan(names.indexOf('C/E'))
  })

  test('accepts the other enharmonic spelling and aliases', () => {
    expect(searchChords('Dbm')[0]?.name).toBe('C#m')
    expect(searchChords('Cmin7')[0]?.name).toBe('Cm7')
  })

  test('returns nothing when no chord matches', () => {
    expect(searchChords('zzz')).toEqual([])
  })
})

describe('helpers', () => {
  test('decodeShape reads frets above 9 and barres', () => {
    expect(decodeShape('8aa988 134211 8 8.0.5')).toEqual({
      frets: [8, 10, 10, 9, 8, 8],
      fingers: [1, 3, 4, 2, 1, 1],
      baseFret: 8,
      barres: [{ fret: 8, from: 0, to: 5 }],
    })
  })

  test('chordNotes lists the notes from the root up', () => {
    const c = findChord('C')!
    const eb = findChord('Ebm')!

    expect(chordNotes(c, c.shapes[0]!, STANDARD.notes)).toEqual(['C', 'E', 'G'])
    expect(chordNotes(eb, eb.shapes[0]!, STANDARD.notes)).toEqual(['Eb', 'Gb', 'Bb'])
  })

  test('shapeText prints x32010 and dashes for two digit frets', () => {
    expect(shapeText(findChord('C')!.shapes[0]!)).toBe('x32010')
    expect(shapeText(decodeShape('8aa988 134211 8'))).toBe('8-10-10-9-8-8')
  })

  test('isSlashChord tells C/E from C', () => {
    expect(isSlashChord(findChord('C/E')!)).toBe(true)
    expect(isSlashChord(findChord('C')!)).toBe(false)
  })
})
