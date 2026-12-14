import { describe, expect, test } from 'vitest'
import {
  firstPosition,
  isLine,
  ledgerLines,
  measureQuarters,
  measuresOf,
  nameInKey,
  onsetIndexes,
  onsetQuarters,
  parseNotes,
  pitchAtStep,
  positionsFor,
  quartersOf,
  singleNote,
  spell,
  staffStep,
  startQuarters,
  totalQuarters,
  vexKey,
} from './notation'
import { clampBpm, rhythmPlan, secondsPerQuarter } from './rhythm'

describe('written pitch', () => {
  test('writes guitar notes one octave above their sound', () => {
    expect(vexKey(64)).toBe('e/5')
    expect(vexKey(40)).toBe('e/3')
    expect(vexKey(60)).toBe('c/5')
  })

  test('spells sharps by default and flats on request', () => {
    expect(vexKey(66)).toBe('f#/5')
    expect(vexKey(66, 'Gb')).toBe('gb/5')
    expect(vexKey(58, undefined, true)).toBe('bb/4')
  })

  test('ignores a spelling that names another pitch', () => {
    expect(vexKey(64, 'F#')).toBe('e/5')
  })

  test('keeps the octave right for B sharp and C flat', () => {
    expect(spell(60, 'B#')).toEqual({ letter: 'B', accidental: '#', octave: 3 })
    expect(spell(59, 'Cb')).toEqual({ letter: 'C', accidental: 'b', octave: 4 })
  })

  test('spells notes inside a key signature', () => {
    expect(nameInKey(66, 'G')).toBe('F#')
    expect(nameInKey(58, 'F')).toBe('Bb')
    expect(nameInKey(58, 'C')).toBe('A#')
    expect(nameInKey(60, 'E')).toBe('C')
  })
})

describe('staff steps', () => {
  test('open strings land on their staff positions', () => {
    // Written E4 is the bottom line, so sounding E3 (52) is step 0.
    expect(staffStep(52)).toBe(0)
    expect(staffStep(64)).toBe(7)
    expect(staffStep(59)).toBe(4)
    expect(staffStep(40)).toBe(-7)
  })

  test('a sharp keeps the step of its letter', () => {
    expect(staffStep(66, 'F#')).toBe(staffStep(65))
    expect(staffStep(58, 'Bb')).toBe(staffStep(59))
  })

  test('pitchAtStep is the inverse of staffStep for natural notes', () => {
    for (const midi of [40, 41, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72]) {
      expect(pitchAtStep(staffStep(midi)).midi).toBe(midi)
    }
    expect(pitchAtStep(0)).toEqual({ step: 0, letter: 'E', midi: 52 })
  })

  test('pitchAtStep clamps to the guitar range', () => {
    expect(pitchAtStep(-30).midi).toBe(40)
    expect(pitchAtStep(30).midi).toBe(72)
  })

  test('tells lines from spaces', () => {
    expect([0, 2, 4, 6, 8, -2].every(isLine)).toBe(true)
    expect([1, 3, 7, -1, -7].some(isLine)).toBe(false)
  })

  test('counts ledger lines below and above the staff', () => {
    expect([-1, -2, -3, -4, -6, -7].map(ledgerLines)).toEqual([0, -1, -1, -2, -3, -3])
    expect([8, 9, 10, 11, 12].map(ledgerLines)).toEqual([0, 0, 1, 1, 2])
  })
})

describe('fret positions', () => {
  test('lists every string that sounds a pitch', () => {
    expect(positionsFor(64, undefined, 9)).toEqual([
      { string: 3, fret: 9 },
      { string: 4, fret: 5 },
      { string: 5, fret: 0 },
    ])
  })

  test('first position picks the lowest fret', () => {
    expect(firstPosition(64)).toEqual({ string: 5, fret: 0 })
    expect(firstPosition(60)).toEqual({ string: 4, fret: 1 })
    expect(firstPosition(41)).toEqual({ string: 0, fret: 1 })
    expect(firstPosition(20)).toBeNull()
  })
})

describe('note text', () => {
  test('parses pitches, lengths, dots, ties and rests', () => {
    const notes = parseNotes('E4 F#4:8 r:h G3:h. | A3:q~ A3')

    expect(notes).toEqual([
      { midi: [64], duration: 'q' },
      { midi: [66], duration: '8', names: ['F#'] },
      { midi: [], duration: 'h' },
      { midi: [55], duration: 'h', dots: 1 },
      { midi: [57], duration: 'q', tie: true },
      { midi: [57], duration: 'q' },
    ])
  })

  test('throws on a bad token', () => {
    expect(() => parseNotes('E4 H2')).toThrow('Bad note token "H2"')
  })

  test('measures lengths in quarter notes', () => {
    expect(quartersOf({ duration: 'h', dots: 1 })).toBe(3)
    expect(quartersOf({ duration: '16' })).toBe(0.25)
    expect(totalQuarters(parseNotes('E4:w E4:8 E4:q.'))).toBe(6)
    expect(['4/4', '3/4', '6/8', 'x'].map(measureQuarters)).toEqual([4, 3, 3, 4])
  })

  test('splits notes into measures and keeps a short last one', () => {
    const measures = measuresOf(parseNotes('E4 E4 E4 E4 E4:h E4:h E4'), '4/4')
    expect(measures.map((m) => m.length)).toEqual([4, 2, 1])
  })

  test('rests and tied notes make no onset', () => {
    expect(onsetQuarters(parseNotes('B3:h~ B3:q r:q B3:q B3:8 B3:8'))).toEqual([0, 4, 5, 5.5])
  })

  test('onset indexes and start times line up with the notes', () => {
    const notes = parseNotes('B3:h~ B3:q r:q B3:q')
    expect(onsetIndexes(notes)).toEqual([0, 3])
    expect(startQuarters(notes)).toEqual([0, 2, 3, 4])
  })

  test('builds a single whole note', () => {
    expect(singleNote(66, 'F#', { string: 5, fret: 2 })).toEqual({
      midi: [66],
      duration: 'w',
      names: ['F#'],
      positions: [{ string: 5, fret: 2 }],
    })
  })
})

describe('rhythm plan', () => {
  test('clicks one count-in measure and then the pattern', () => {
    const plan = rhythmPlan(parseNotes('B3 B3:h B3 | B3:w'), '4/4')

    expect(plan.countIn).toBe(4)
    expect(plan.length).toBe(12)
    expect(plan.clicks).toHaveLength(12)
    expect(plan.clicks.filter((c) => c.accent).map((c) => c.at)).toEqual([0, 4, 8])
    expect(plan.onsets).toEqual([4, 5, 7, 8])
  })

  test('6/8 clicks eighth notes and accents 1 and 4', () => {
    const plan = rhythmPlan(parseNotes('B3:q. B3:q.'), '6/8')

    expect(plan.clicks).toHaveLength(12)
    expect(plan.clicks[1]!.at).toBe(0.5)
    expect(plan.clicks.slice(0, 6).map((c) => c.accent)).toEqual([true, false, false, true, false, false])
    expect(plan.onsets).toEqual([3, 4.5])
  })

  test('clamps the tempo', () => {
    expect([10, 60, 500].map(clampBpm)).toEqual([40, 60, 120])
    expect(secondsPerQuarter(60)).toBe(1)
  })
})
