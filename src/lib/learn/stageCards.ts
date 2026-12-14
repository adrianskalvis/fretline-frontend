import {
  chordCard,
  noteCard,
  type Card,
  type ChoiceCard,
  type ChordStaffCard,
  type MelodyCard,
  type RhythmCard,
} from './cards'
import { parseNotes, singleNote, type StaffNote } from './notation'

/** String indexes, low E first. */
const E6 = 0
const A5 = 1
const D4 = 2
const G3 = 3
const B2 = 4
const E1 = 5

function choice(
  stage: number,
  slug: string,
  question: string,
  notes: readonly StaffNote[],
  options: readonly string[],
  answer: string,
  explain: string,
  extra: { key?: string; time?: string } = {},
): ChoiceCard {
  return { kind: 'choice', id: `q:${stage}:${slug}`, stage, question, staff: { notes, ...extra }, options, answer, explain }
}

// Stage 1: the six open strings, high E first, then line or space.
const LINE_SPACE = ['Line', 'Space'] as const
const LINE_Q = 'Is this note on a line or in a space?'

function stage1(): Card[] {
  const open = [E1, B2, G3, D4, A5, E6].map((s) => noteCard(1, s, 0))
  return [
    ...open,
    choice(1, 'ls-e4', LINE_Q, [singleNote(64)], LINE_SPACE, 'Space', 'Open high E sits in the top space of the staff.'),
    choice(1, 'ls-b3', LINE_Q, [singleNote(59)], LINE_SPACE, 'Line', 'Open B sits on the middle line.'),
    choice(1, 'ls-g3', LINE_Q, [singleNote(55)], LINE_SPACE, 'Line', 'Open G sits on the second line from the bottom.'),
    choice(1, 'ls-a3', LINE_Q, [singleNote(57)], LINE_SPACE, 'Space', 'A sits in the second space from the bottom.'),
  ]
}

// Stage 2: natural notes of the first position, one string at a time. Open strings are stage 1 cards.
function stage2(): Card[] {
  const frets: [number, number][] = [
    [E1, 1], [E1, 3],
    [B2, 1], [B2, 3],
    [G3, 2],
    [D4, 2], [D4, 3],
    [A5, 2], [A5, 3],
    [E6, 1], [E6, 3],
  ]
  return frets.map(([s, f]) => noteCard(2, s, f))
}

// Stage 3: ledger lines. Three notes above the staff, then fast naming of the notes below it.
const LEDGER_Q = 'Which note is this? Count the ledger lines.'

function stage3(): Card[] {
  const low: [number, string, readonly string[], string][] = [
    [40, 'E', ['C', 'E', 'G', 'A'], 'Low E hangs under the third ledger line below the staff.'],
    [41, 'F', ['D', 'F', 'A', 'C'], 'F sits on the third ledger line below the staff.'],
    [43, 'G', ['E', 'G', 'B', 'F'], 'G hangs under the second ledger line below the staff.'],
    [45, 'A', ['A', 'C', 'F', 'E'], 'A sits on the second ledger line below the staff.'],
    [47, 'B', ['G', 'B', 'D', 'A'], 'B hangs under the first ledger line below the staff.'],
    [48, 'C', ['C', 'E', 'A', 'B'], 'C sits on the first ledger line below the staff.'],
  ]
  return [
    noteCard(3, E1, 5),
    noteCard(3, E1, 7),
    noteCard(3, E1, 8),
    ...low.map(([midi, answer, options, explain]) =>
      choice(3, `ledger-${midi}`, LEDGER_Q, [singleNote(midi)], options, answer, explain),
    ),
  ]
}

// Stage 4: sharps and flats in the first position, then six key signatures.
const KEY_Q = 'Which major key has this key signature?'
const KEYS = ['C', 'G', 'D', 'A', 'E', 'F'] as const
const KEY_EXPLAIN: Record<string, string> = {
  C: 'No sharps and no flats: C major.',
  G: 'One sharp (F sharp): G major.',
  D: 'Two sharps (F sharp, C sharp): D major.',
  A: 'Three sharps (F, C, G sharp): A major.',
  E: 'Four sharps (F, C, G, D sharp): E major.',
  F: 'One flat (B flat): F major.',
}

function stage4(): Card[] {
  const notes: [number, number, string][] = [
    [E1, 2, 'F#'], [B2, 2, 'C#'], [G3, 1, 'G#'], [G3, 3, 'Bb'], [B2, 4, 'Eb'],
    [D4, 4, 'F#'], [A5, 1, 'Bb'], [A5, 4, 'C#'], [E6, 2, 'F#'], [E1, 4, 'G#'],
  ]
  return [
    ...notes.map(([s, f, name]) => noteCard(4, s, f, name)),
    ...KEYS.map((key) => choice(4, `key-${key}`, KEY_Q, [], KEYS, key, KEY_EXPLAIN[key]!, { key })),
  ]
}

// Stage 5: note values, then patterns to tap. All rhythm notes sit on the middle line (open B).
const BEATS = ['4', '3', '2', '1½', '1', '½', '¼'] as const
const BEATS_Q = 'How many beats does this last in 4/4?'

function value(slug: string, token: string, answer: string, explain: string): ChoiceCard {
  return choice(5, `val-${slug}`, BEATS_Q, parseNotes(token), BEATS, answer, explain)
}

function rhythm(slug: string, title: string, time: string, pattern: string): RhythmCard {
  const notes = parseNotes(pattern.replace(/x/g, 'B3'))
  return { kind: 'rhythm', id: `r:${slug}`, stage: 5, title, time, notes }
}

function stage5(): Card[] {
  return [
    value('w', 'B3:w', '4', 'A whole note lasts 4 beats.'),
    value('h', 'B3:h', '2', 'A half note lasts 2 beats.'),
    value('q', 'B3:q', '1', 'A quarter note lasts 1 beat.'),
    rhythm('quarters', 'Quarter notes', '4/4', 'x:q x:q x:q x:q | x:q x:q x:q x:q'),
    rhythm('halves', 'Half and quarter notes', '4/4', 'x:h x:q x:q | x:q x:q x:h'),
    value('8', 'B3:8', '½', 'An eighth note lasts half a beat. Two fill one beat.'),
    rhythm('eighths', 'Eighth notes', '4/4', 'x:q x:8 x:8 x:q x:q | x:8 x:8 x:8 x:8 x:h'),
    value('qr', 'r:q', '1', 'A quarter rest is 1 beat of silence.'),
    rhythm('rests', 'Quarter rests', '4/4', 'x:q r:q x:q r:q | x:q x:q r:q x:q'),
    value('hd', 'B3:h.', '3', 'A dot adds half of the value: 2 + 1 = 3 beats.'),
    rhythm('dotted', 'Dotted half note', '4/4', 'x:h. x:q | x:w'),
    rhythm('waltz', 'Three beats per measure', '3/4', 'x:q x:q x:q | x:h. | x:q x:8 x:8 x:q | x:h.'),
    rhythm('tie', 'A tie joins two notes', '4/4', 'x:h~ x:q x:q | x:q x:q~ x:h'),
    value('qd', 'B3:q.', '1½', 'A dot adds half of the value: 1 + ½ = 1½ beats.'),
    rhythm('dotq', 'Dotted quarter note', '4/4', 'x:q. x:8 x:h | x:q. x:8 x:q x:q'),
    value('16', 'B3:16', '¼', 'A sixteenth note lasts a quarter of a beat. Four fill one beat.'),
    rhythm('sixteenths', 'Sixteenth notes', '4/4', 'x:q x:16 x:16 x:16 x:16 x:q x:q | x:h x:h'),
    rhythm('six-eight', 'Six eighths per measure', '6/8', 'x:q. x:q. | x:8 x:8 x:8 x:q.'),
    rhythm('six-eight-2', '6/8 with running eighths', '6/8', 'x:8 x:8 x:8 x:8 x:8 x:8 | x:q x:8 x:q.'),
  ]
}

// Stage 6: short melodies in the first position. Pitches are sounding pitch.
function melody(slug: string, title: string, time: string, key: string, text: string): MelodyCard {
  return { kind: 'melody', id: `m:${slug}`, stage: 6, title, time, key, notes: parseNotes(text) }
}

function stage6(): Card[] {
  return [
    melody('frere', 'Frère Jacques', '4/4', 'C', 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:h | E4 F4 G4:h'),
    melody('mary', 'Mary Had a Little Lamb', '4/4', 'C', 'E4 D4 C4 D4 | E4 E4 E4:h | D4 D4 D4:h | E4 G4 G4:h'),
    melody('ode', 'Ode to Joy', '4/4', 'C', 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:q. D4:8 D4:h'),
    melody('lune', 'Au clair de la lune', '4/4', 'C', 'C4 C4 C4 D4 | E4:h D4:h | C4 E4 D4 D4 | C4:w'),
    melody(
      'buns',
      'Hot Cross Buns',
      '4/4',
      'C',
      'B3 A3 G3:h | B3 A3 G3:h | G3:8 G3:8 G3:8 G3:8 A3:8 A3:8 A3:8 A3:8 | B3 A3 G3:h',
    ),
    melody('scale-g', 'G major walk', '4/4', 'G', 'G3 A3 B3 C4 | D4 E4 F#4 G4 | G4 F#4 E4 D4 | C4 B3 A3 G3'),
    melody(
      'twinkle',
      'Twinkle, Twinkle, Little Star',
      '4/4',
      'G',
      'G3 G3 D4 D4 | E4 E4 D4:h | C4 C4 B3 B3 | A3 A3 G3:h | D4 D4 C4 C4 | B3 B3 A3:h | D4 D4 C4 C4 | B3 B3 A3:h',
    ),
    melody(
      'waltz',
      'Bass string waltz',
      '3/4',
      'C',
      'E2 G2 B2 | C3:h. | A2 C3 E3 | D3:h. | G2 B2 D3 | C3 B2 A2 | G2 F2 G2 | E2:h.',
    ),
  ]
}

// Stage 7: fifth position. Each card asks for one exact string, also when the pitch exists lower down.
function stage7(): Card[] {
  const spots: [number, number][] = [
    [E6, 5], [A5, 5], [D4, 5], [G3, 4], [B2, 5],
    [G3, 5], [G3, 7], [B2, 6], [B2, 8], [D4, 7],
  ]
  return spots.map(([s, f]) => noteCard(7, s, f, undefined, true))
}

// Stage 8: open chords written on the staff, and the same chords recalled as shapes.
export const OPEN_CHORDS: Readonly<Record<string, readonly number[]>> = {
  E: [0, 2, 2, 1, 0, 0],
  A: [-1, 0, 2, 2, 2, 0],
  D: [-1, -1, 0, 2, 3, 2],
  G: [3, 2, 0, 0, 0, 3],
  C: [-1, 3, 2, 0, 1, 0],
  Em: [0, 2, 2, 0, 0, 0],
  Am: [-1, 0, 2, 2, 1, 0],
  Dm: [-1, -1, 0, 2, 3, 1],
}

function stage8(): Card[] {
  const names = Object.keys(OPEN_CHORDS)
  const staffCards = names.map((chord, i): ChordStaffCard => {
    const others = [1, 3, 5].map((step) => names[(i + step) % names.length]!)
    const options = [chord, ...others].sort()
    return { kind: 'chordStaff', id: `cs:${chord}`, stage: 8, chord, frets: OPEN_CHORDS[chord]!, options }
  })
  return [...staffCards, ...names.map((chord) => chordCard(chord, 8))]
}

const BUILDERS = [stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8] as const
export const STAGE_COUNT = BUILDERS.length

/** Cards of stage 1 to 8 in teaching order. */
export function cardsForStage(stage: number): Card[] {
  return BUILDERS[stage - 1]?.() ?? []
}
