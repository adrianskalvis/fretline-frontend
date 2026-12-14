import { chordCard, chordCardId, type Card, type DrillType } from './cards'
import { LESSONS_1_TO_4, type LessonScreen } from './lessons1'
import { LESSONS_5_TO_8 } from './lessons2'
import { cardsForStage, STAGE_COUNT } from './stageCards'

export interface StageDef {
  n: number
  title: string
  summary: string
  lesson: readonly LessonScreen[]
  cards: readonly Card[]
  /** Drill types offered under "practice this stage". */
  drills: readonly DrillType[]
  /** Fret window of the fretboard in this stage's drills. */
  frets: readonly [number, number]
}

const NOTE_DRILLS: readonly DrillType[] = ['play', 'tap', 'name', 'place', 'quiz']

const META: readonly Omit<StageDef, 'n' | 'lesson' | 'cards'>[] = [
  { title: 'The staff and the open strings', summary: 'Lines, spaces, the clef and your 6 open strings.', drills: NOTE_DRILLS, frets: [0, 4] },
  { title: 'First position notes', summary: 'Natural notes on frets 1 to 3, one string at a time.', drills: ['play', 'tap', 'name', 'place'], frets: [0, 4] },
  { title: 'Ledger lines', summary: 'Notes below and above the staff.', drills: NOTE_DRILLS, frets: [0, 8] },
  { title: 'Sharps, flats and keys', summary: 'Accidentals and the key signatures of C, G, D, A, E, F.', drills: NOTE_DRILLS, frets: [0, 4] },
  { title: 'Rhythm', summary: 'Note values, rests, dots, ties, 4/4, 3/4 and 6/8.', drills: ['rhythm', 'quiz'], frets: [0, 4] },
  { title: 'Short melodies', summary: 'Tunes of 4 to 8 measures in first position.', drills: ['melody'], frets: [0, 4] },
  { title: 'Fifth position', summary: 'Frets 5 to 8, and one pitch on different strings.', drills: ['play', 'tap'], frets: [0, 8] },
  { title: 'Chords on the staff', summary: 'Chords you know, written as notes.', drills: ['quiz', 'chords', 'chordmic', 'changes'], frets: [0, 4] },
]

const LESSONS = [...LESSONS_1_TO_4, ...LESSONS_5_TO_8]

export const STAGES: readonly StageDef[] = META.map((meta, i) => ({
  ...meta,
  n: i + 1,
  lesson: LESSONS[i] ?? [],
  cards: cardsForStage(i + 1),
}))

export { STAGE_COUNT }

export const UNLOCK_RULE = '80% of the cards of the stage before must reach box 3.'

export function getStage(n: number): StageDef | null {
  return STAGES.find((s) => s.n === n) ?? null
}

export function parseStageNumber(text: string | null | undefined): number | null {
  const n = Number(text)
  return Number.isInteger(n) && n >= 1 && n <= STAGE_COUNT ? n : null
}

/** Card ids per stage, index 0 = stage 1. Input of the unlock rule. */
export function stageCardIds(): string[][] {
  return STAGES.map((s) => s.cards.map((c) => c.id))
}

/**
 * The whole deck in teaching order: stage cards, then chords found in saved songs.
 * A song chord that is also a stage 8 card moves to stage 0, so it is available at once.
 */
export function buildDeck(songChords: readonly string[] = []): Card[] {
  const songIds = new Set(songChords.map(chordCardId))
  const staged = STAGES.flatMap((s) => s.cards).map((c) =>
    c.kind === 'chord' && songIds.has(c.id) ? chordCard(c.chord, 0) : c,
  )
  const known = new Set(staged.map((c) => c.id))
  const extra = [...new Set(songChords)].filter((name) => !known.has(chordCardId(name))).map((name) => chordCard(name, 0))
  return [...staged, ...extra]
}

export function deckIndex(deck: readonly Card[]): Record<string, Card> {
  return Object.fromEntries(deck.map((c) => [c.id, c]))
}

/** Cards of a stage that a drill type can show. */
export function cardsForDrill(deck: readonly Card[], stage: number, drill: DrillType): Card[] {
  const wanted: Record<DrillType, readonly Card['kind'][]> = {
    play: ['note'],
    tap: ['note'],
    name: ['note'],
    place: ['note'],
    quiz: ['choice', 'chordStaff'],
    rhythm: ['rhythm'],
    melody: ['melody'],
    chords: ['chord'],
    chordmic: ['chord'],
    changes: ['chord'],
  }
  const chordDrill = drill === 'chords' || drill === 'chordmic' || drill === 'changes'
  return deck.filter((c) => {
    if (!wanted[drill].includes(c.kind)) return false
    if (chordDrill) return c.stage === stage || c.stage === 0
    if ((drill === 'name' || drill === 'place') && c.kind === 'note' && c.position) return false
    return c.stage === stage
  })
}

export const DRILL_LABELS: Readonly<Record<DrillType, { title: string; hint: string }>> = {
  play: { title: 'Play it', hint: 'A note appears. Play it on your guitar.' },
  tap: { title: 'Find it', hint: 'A note appears. Tap its place on the fretboard.' },
  name: { title: 'Name it', hint: 'A note appears. Pick its letter name.' },
  place: { title: 'Write it', hint: 'A name appears. Put the note on the staff.' },
  quiz: { title: 'Quick questions', hint: 'Short questions about what you see on the staff.' },
  rhythm: { title: 'Tap the rhythm', hint: 'Tap a written rhythm against the metronome.' },
  melody: { title: 'Melody mode', hint: 'Play a tune note by note, then see your timing.' },
  chords: { title: 'Build the chord', hint: 'A chord name appears. Tap the shape.' },
  chordmic: { title: 'Chord check', hint: 'Pick each string of a chord. The microphone checks it.' },
  changes: { title: 'Chord changes', hint: 'Two chords, 60 seconds. Count the changes.' },
}

export function isDrillType(text: string | undefined): text is DrillType {
  return !!text && text in DRILL_LABELS
}
