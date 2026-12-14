import { beforeEach, describe, expect, test } from 'vitest'
import { reloadFromStorage, put, get } from '../storage/db'
import { STANDARD } from '../music/tunings'
import {
  chordStaff,
  drillForCard,
  drillsForCard,
  noteCard,
  noteCardStaff,
  positionText,
  prettyName,
  shapeMidis,
  type Card,
  type NoteCard,
} from './cards'
import { measureQuarters, measuresOf, totalQuarters, firstPosition } from './notation'
import {
  bestChordChange,
  currentStreak,
  dayKey,
  emptyProgress,
  logChordChange,
  parseProgress,
  recordAnswer,
  todayTotals,
  withLessonRead,
  withUnlocked,
} from './progress'
import { chordsFromSongs } from './songChords'
import { OPEN_CHORDS } from './stageCards'
import {
  STAGES,
  buildDeck,
  cardsForDrill,
  deckIndex,
  getStage,
  isDrillType,
  parseStageNumber,
  stageCardIds,
} from './stages'
import { loadCardStates, loadProgress, loadSongChords, saveAnswer, saveChordChange, saveLessonRead } from './store'

const notes = (stage: number) => STAGES[stage - 1]!.cards.filter((c): c is NoteCard => c.kind === 'note')
const ofKind = <K extends Card['kind']>(stage: number, kind: K) =>
  STAGES[stage - 1]!.cards.filter((c): c is Extract<Card, { kind: K }> => c.kind === kind)

describe('stage definitions', () => {
  test('there are 8 stages, each with a lesson of 2 to 5 screens, cards and drills', () => {
    expect(STAGES.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const s of STAGES) {
      expect(s.lesson.length).toBeGreaterThanOrEqual(2)
      expect(s.lesson.length).toBeLessThanOrEqual(5)
      expect(s.cards.length).toBeGreaterThan(0)
      expect(s.drills.length).toBeGreaterThan(0)
      expect(s.lesson.every((screen) => screen.text.length > 0)).toBe(true)
      expect(s.lesson.some((screen) => screen.staff)).toBe(true)
    }
  })

  test('every card id is unique and carries its stage', () => {
    const all = STAGES.flatMap((s) => s.cards)
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length)
    for (const s of STAGES) expect(s.cards.every((c) => c.stage === s.n)).toBe(true)
  })

  test('every offered drill has at least one card', () => {
    const deck = buildDeck()
    for (const s of STAGES) for (const d of s.drills) expect(cardsForDrill(deck, s.n, d).length).toBeGreaterThan(0)
  })

  test('stage 1 teaches the 6 open strings, high E first', () => {
    expect(notes(1).map((c) => c.midi)).toEqual([64, 59, 55, 50, 45, 40])
    expect(notes(1).every((c) => c.fret === 0)).toBe(true)
  })

  test('stage 2 holds the natural notes of frets 1 to 3 on all 6 strings, high E first', () => {
    const cards = notes(2)
    expect(cards.map((c) => c.name).join(' ')).toBe('F G C D A E F B C F G')
    expect(cards.every((c) => c.fret >= 1 && c.fret <= 3 && !c.name.includes('#'))).toBe(true)
    expect(new Set(cards.map((c) => c.string)).size).toBe(6)
    expect(cards[0]!.string).toBe(5)
  })

  test('stage 3 covers ledger notes above and below the staff', () => {
    expect(notes(3).map((c) => c.midi)).toEqual([69, 71, 72])
    const quiz = ofKind(3, 'choice')
    expect(quiz.map((c) => c.answer).join('')).toBe('EFGABC')
    expect(quiz.every((c) => c.options.includes(c.answer))).toBe(true)
  })

  test('stage 4 has sharps, flats and the key signatures C G D A E F', () => {
    const cards = notes(4)
    expect(cards.every((c) => /[#b]$/.test(c.name))).toBe(true)
    expect(cards.some((c) => c.name.endsWith('b'))).toBe(true)
    expect(ofKind(4, 'choice').map((c) => c.staff.key)).toEqual(['C', 'G', 'D', 'A', 'E', 'F'])
    expect(ofKind(4, 'choice').every((c) => c.answer === c.staff.key)).toBe(true)
  })

  test('stage 5 rhythm patterns fill whole measures in 4/4, 3/4 and 6/8', () => {
    const patterns = ofKind(5, 'rhythm')
    expect(new Set(patterns.map((p) => p.time))).toEqual(new Set(['4/4', '3/4', '6/8']))
    for (const p of patterns) {
      const size = measureQuarters(p.time)
      expect(measuresOf(p.notes, p.time).map(totalQuarters), p.id).toEqual(
        Array.from({ length: totalQuarters(p.notes) / size }, () => size),
      )
    }
    expect(ofKind(5, 'choice').every((c) => c.options.includes(c.answer))).toBe(true)
  })

  test('stage 6 melodies have 4 to 8 full measures inside the first position', () => {
    const melodies = ofKind(6, 'melody')
    expect(melodies.length).toBeGreaterThanOrEqual(6)
    for (const m of melodies) {
      const measures = measuresOf(m.notes, m.time)
      expect(measures.length, m.id).toBeGreaterThanOrEqual(4)
      expect(measures.length, m.id).toBeLessThanOrEqual(8)
      expect(measures.every((x) => totalQuarters(x) === measureQuarters(m.time)), m.id).toBe(true)
      const frets = m.notes.flatMap((n) => n.midi).map((midi) => firstPosition(midi)!.fret)
      expect(Math.max(...frets), m.id).toBeLessThanOrEqual(4)
    }
  })

  test('stage 7 cards ask for an exact string on frets 4 to 8', () => {
    const cards = notes(7)
    expect(cards.every((c) => c.position && c.fret >= 4 && c.fret <= 8)).toBe(true)
    expect(cards.filter((c) => firstPosition(c.midi)!.fret === 0).length).toBeGreaterThanOrEqual(5)
  })

  test('stage 8 pairs a staff card and a recall card for each open chord', () => {
    const staff = ofKind(8, 'chordStaff')
    expect(staff.map((c) => c.chord)).toEqual(Object.keys(OPEN_CHORDS))
    expect(staff.every((c) => c.options.length === 4 && c.options.includes(c.chord))).toBe(true)
    expect(ofKind(8, 'chord').map((c) => c.chord)).toEqual(Object.keys(OPEN_CHORDS))
  })

  test('fret windows cover every note card of the stage', () => {
    for (const s of STAGES) {
      for (const c of s.cards) if (c.kind === 'note') expect(c.fret).toBeLessThanOrEqual(s.frets[1])
    }
  })

  test('looks up stages and drill names', () => {
    expect(getStage(3)?.title).toBe('Ledger lines')
    expect(getStage(9)).toBeNull()
    expect(['1', '8', '0', '9', 'x', null].map(parseStageNumber)).toEqual([1, 8, null, null, null, null])
    expect(isDrillType('melody')).toBe(true)
    expect(isDrillType('nope')).toBe(false)
    expect(stageCardIds()).toHaveLength(8)
  })
})

describe('cards', () => {
  test('builds a note card from string and fret', () => {
    expect(noteCard(2, 5, 1)).toEqual({
      kind: 'note', id: 'n:s1f1', stage: 2, midi: 65, string: 5, fret: 1, name: 'F', position: false,
    })
    expect(noteCardStaff(noteCard(4, 5, 2, 'F#')).notes[0]).toMatchObject({ midi: [66], names: ['F#'] })
  })

  test('turns a chord shape into stacked notes', () => {
    expect(shapeMidis(OPEN_CHORDS.C!)).toEqual([48, 52, 55, 60, 64])
    expect(chordStaff(OPEN_CHORDS.D!).notes[0]!.positions).toHaveLength(4)
  })

  test('describes positions and names for display', () => {
    expect(positionText(5, 3)).toBe('string 1 (high E), fret 3')
    expect(positionText(1, 0)).toBe('string 5 (A), open')
    expect(['F#', 'Bb', 'B', 'Eb'].map(prettyName)).toEqual(['F♯', 'B♭', 'B', 'E♭'])
  })

  test('rotates drill types with the number of answers', () => {
    const card = noteCard(2, 5, 1)
    expect([0, 1, 2, 3, 4].map((reps) => drillForCard(card, reps, true))).toEqual(['name', 'tap', 'play', 'place', 'name'])
    expect([0, 1, 2, 3].map((reps) => drillForCard(card, reps, false))).toEqual(['name', 'tap', 'place', 'name'])
  })

  test('position cards skip the name and place drills', () => {
    expect(drillsForCard(noteCard(7, 4, 5, undefined, true))).toEqual(['tap', 'play'])
  })

  test('every card kind maps to a drill', () => {
    for (const c of buildDeck(['F'])) expect(drillsForCard(c).length).toBeGreaterThan(0)
  })
})

describe('deck with song chords', () => {
  test('adds unknown song chords as stage 0 recall cards', () => {
    const deck = buildDeck(['F', 'Bm', 'F'])
    const added = deck.filter((c) => c.stage === 0)
    expect(added.map((c) => c.id)).toEqual(['c:F', 'c:Bm'])
  })

  test('a song chord that is a stage 8 card moves to stage 0 without a duplicate', () => {
    const deck = buildDeck(['G'])
    expect(deck.filter((c) => c.id === 'c:G')).toHaveLength(1)
    expect(deckIndex(deck)['c:G']!.stage).toBe(0)
  })

  test('chord drills of stage 8 include song chords', () => {
    const ids = cardsForDrill(buildDeck(['F']), 8, 'chords').map((c) => c.id)
    expect(ids).toContain('c:F')
    expect(ids).toContain('c:E')
  })

  test('reads chords from { song } records and bare songs, and skips junk', () => {
    const song = {
      sections: [
        {
          label: 'Verse',
          lines: [
            { type: 'lyric', text: 'la', chords: [{ chord: 'Am', col: 0 }, { chord: 'G/B', col: 4 }] },
            { type: 'chords', chords: [{ chord: 'Am', col: 0 }, { chord: 'Verse', col: 3 }, { col: 9 }] },
            { type: 'blank' },
          ],
        },
        null,
      ],
      shapes: { 'F#m7': [] },
    }

    const names = chordsFromSongs([{ song }, { sections: [{ lines: [{ chords: [{ chord: 'C' }] }] }] }, null, 7, { x: 1 }])

    expect(names).toEqual(['Am', 'G', 'F#m7', 'C'])
  })
})

describe('progress', () => {
  const at = (day: number, hour = 12) => new Date(2026, 10, day, hour).getTime()

  test('counts answers per day', () => {
    let p = recordAnswer(emptyProgress(), 'good', true, at(19))
    p = recordAnswer(p, 'wrong', false, at(19))
    p = recordAnswer(p, 'hard', false, at(19))

    expect(todayTotals(p, at(19))).toEqual({ reviews: 3, correct: 2, newCards: 1 })
    expect(dayKey(at(19))).toBe('2026-11-19')
  })

  test('the streak grows on the next day and restarts after a gap', () => {
    const day1 = recordAnswer(emptyProgress(), 'good', false, at(19))
    const day2 = recordAnswer(recordAnswer(day1, 'good', false, at(20)), 'good', false, at(20, 18))
    const gap = recordAnswer(day2, 'good', false, at(23))

    expect(day1.streak).toBe(1)
    expect(day2.streak).toBe(2)
    expect(gap.streak).toBe(1)
  })

  test('the shown streak drops to 0 after a missed day', () => {
    const p = recordAnswer(emptyProgress(), 'good', false, at(19))
    expect(currentStreak(p, at(19))).toBe(1)
    expect(currentStreak(p, at(20))).toBe(1)
    expect(currentStreak(p, at(21))).toBe(0)
  })

  test('logs chord change counts per pair in any order', () => {
    let p = logChordChange(emptyProgress(), 'G', 'C', 14, at(19))
    p = logChordChange(p, 'C', 'G', 18.4, at(20))

    expect(p.chordChanges['C|G']).toEqual([
      { date: '2026-11-19', count: 14 },
      { date: '2026-11-20', count: 18 },
    ])
    expect(bestChordChange(p, 'G', 'C')).toBe(18)
    expect(bestChordChange(p, 'A', 'D')).toBe(0)
  })

  test('unlock only moves up, and lessons are marked once', () => {
    const p = withUnlocked(emptyProgress(), 3)
    expect(withUnlocked(p, 2)).toBe(p)
    expect(withLessonRead(withLessonRead(p, 2), 1).lessonsRead).toEqual([1, 2])
    const read = withLessonRead(p, 2)
    expect(withLessonRead(read, 2)).toBe(read)
  })

  test('parses stored data defensively', () => {
    expect(parseProgress(null)).toEqual(emptyProgress())
    expect(
      parseProgress({ streak: 'x', lastDay: 5, days: { a: { reviews: 2 }, b: 3 }, chordChanges: { 'A|D': [{ count: 9 }, 1] }, unlockedStage: 0 }),
    ).toEqual({
      streak: 0,
      lastDay: '',
      days: { a: { reviews: 2, correct: 0, newCards: 0 } },
      unlockedStage: 1,
      chordChanges: { 'A|D': [{ date: '', count: 9 }] },
      lessonsRead: [],
    })
  })
})

describe('store', () => {
  const NOW = new Date(2026, 10, 19, 10).getTime()

  beforeEach(() => {
    localStorage.clear()
    reloadFromStorage()
  })

  test('saveAnswer writes the card state under the card id and counts the day', () => {
    const first = saveAnswer('n:s1f0', 'good', NOW)
    const second = saveAnswer('n:s1f0', 'good', NOW + 1000)

    expect(first.state.box).toBe(1)
    expect(second.state.box).toBe(2)
    expect(get('cards', 'n:s1f0')).toEqual(second.state)
    expect(loadCardStates()['n:s1f0']!.box).toBe(2)
    expect(todayTotals(loadProgress(), NOW)).toEqual({ reviews: 2, correct: 2, newCards: 1 })
    expect(loadProgress().streak).toBe(1)
  })

  test('saveAnswer unlocks stage 2 when 80% of stage 1 reaches box 3', () => {
    const ids = STAGES[0]!.cards.map((c) => c.id)
    ids.slice(0, 7).forEach((id) => put('cards', id, { id, box: 3, due: 0, reps: 3, lapses: 0, last: 0 }))
    put('cards', ids[7]!, { id: ids[7], box: 2, due: 0, reps: 2, lapses: 0, last: 0 })

    const result = saveAnswer(ids[7]!, 'good', NOW)

    expect(result.unlocked).toBe(2)
    expect(loadProgress().unlockedStage).toBe(2)
  })

  test('reads song chords, chord change logs and lesson marks through the db', () => {
    put('songs', 'ug:1', { song: { sections: [{ lines: [{ chords: [{ chord: 'Bm' }] }] }] } })
    put('cards', 'junk', 'not a state')

    saveChordChange('A', 'D', 12, NOW)
    saveLessonRead(1)
    saveLessonRead(1)

    expect(loadSongChords()).toEqual(['Bm'])
    expect(loadCardStates()).toEqual({})
    expect(bestChordChange(loadProgress(), 'D', 'A')).toBe(12)
    expect(loadProgress().lessonsRead).toEqual([1])
  })

  test('standard tuning is the base of every note card', () => {
    expect(STANDARD.notes[5]! + 1).toBe(noteCard(2, 5, 1).midi)
  })
})
