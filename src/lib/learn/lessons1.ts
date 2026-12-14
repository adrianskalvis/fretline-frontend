import { noteName } from '../music/notes'
import type { FretPosition, StaffNote, StaffSpec } from './notation'

/** One screen of an intro lesson: plain text plus an optional staff picture. */
export interface LessonScreen {
  title: string
  text: readonly string[]
  staff?: StaffSpec
  /** Draw tablature under the staff picture. */
  tab?: boolean
  /** Dots on a fretboard picture. */
  marks?: readonly (FretPosition & { label?: string })[]
}

/** A labeled whole note for lesson pictures. */
export function pic(midi: number, label?: string, position?: FretPosition, name?: string): StaffNote {
  return {
    midi: [midi],
    duration: 'w',
    label: label ?? name ?? noteName(midi),
    ...(name ? { names: [name] } : {}),
    ...(position ? { positions: [position] } : {}),
  }
}

function row(midis: readonly number[]): StaffNote[] {
  return midis.map((m) => pic(m))
}

const STAGE_1: LessonScreen[] = [
  {
    title: 'The staff',
    text: [
      'Music is written on five lines. Together they are called the staff.',
      'A note is an oval. It sits on a line, or in a space between two lines.',
      'Higher on the staff means higher in pitch. Lower on the staff means lower in pitch.',
    ],
    staff: {
      notes: [pic(52, 'line'), pic(53, 'space'), pic(55, 'line'), pic(57, 'space'), pic(59, 'line')],
    },
  },
  {
    title: 'The clef',
    text: [
      'The curled sign at the start is the treble clef. All guitar music uses it.',
      'The small 8 under the clef says: the guitar sounds one octave lower than written.',
      'You do not have to calculate that. You learn where each written note is on the guitar, and that is all.',
    ],
    staff: { notes: [] },
  },
  {
    title: 'Note names',
    text: [
      'Notes are named with seven letters: A B C D E F G. After G comes A again.',
      'Each step up the staff, from a line to the next space, is the next letter.',
      'The five lines from the bottom are E G B D F. The four spaces are F A C E.',
    ],
    staff: { notes: row([52, 53, 55, 57, 59, 60, 62, 64, 65]) },
  },
  {
    title: 'The six open strings',
    text: [
      'These are your six open strings, from the thick low E to the thin high E.',
      'The three low strings are written under the staff on short extra lines. Stage 3 explains those lines.',
      'For now, learn the picture of each open string. The numbers under the staff are tablature: the fret on each string.',
    ],
    staff: { notes: row([40, 45, 50, 55, 59, 64]) },
    tab: true,
    marks: [0, 1, 2, 3, 4, 5].map((string) => ({ string, fret: 0 })),
  },
  {
    title: 'How practice works',
    text: [
      'Each note is one card. You answer by playing the note, tapping the fretboard, or picking its name.',
      'A card you know comes back later the same day, then after 1, 3, 7 and 21 days.',
      'A wrong answer brings the card back within the next 4 cards. An answer slower than 4 seconds is repeated too.',
      'A few new cards arrive each day. Short daily sessions work better than one long one.',
    ],
  },
]

const STAGE_2: LessonScreen[] = [
  {
    title: 'First position',
    text: [
      'First position means your hand stays at frets 1 to 4.',
      'Index finger plays fret 1, middle finger fret 2, ring finger fret 3, little finger fret 4.',
      'This stage uses natural notes only: no sharps, no flats. You learn one string at a time.',
    ],
  },
  {
    title: 'High E string: E F G',
    text: [
      'Open string is E. Fret 1 is F. Fret 3 is G.',
      'On the staff: E in the top space, F on the top line, G just above the top line.',
    ],
    staff: {
      notes: [pic(64, 'E'), pic(65, 'F'), pic(67, 'G')],
    },
    tab: true,
    marks: [
      { string: 5, fret: 0, label: 'E' },
      { string: 5, fret: 1, label: 'F' },
      { string: 5, fret: 3, label: 'G' },
    ],
  },
  {
    title: 'B string and G string',
    text: [
      'B string: open is B, fret 1 is C, fret 3 is D.',
      'G string: open is G, fret 2 is A.',
    ],
    staff: { notes: [pic(55, 'G'), pic(57, 'A'), pic(59, 'B'), pic(60, 'C'), pic(62, 'D')] },
    tab: true,
    marks: [
      { string: 3, fret: 0, label: 'G' },
      { string: 3, fret: 2, label: 'A' },
      { string: 4, fret: 0, label: 'B' },
      { string: 4, fret: 1, label: 'C' },
      { string: 4, fret: 3, label: 'D' },
    ],
  },
  {
    title: 'D, A and low E strings',
    text: [
      'D string: open D, fret 2 is E, fret 3 is F.',
      'A string: open A, fret 2 is B, fret 3 is C.',
      'Low E string: open E, fret 1 is F, fret 3 is G.',
    ],
    staff: { notes: row([40, 41, 43, 45, 47, 48, 50, 52, 53]) },
    tab: true,
  },
  {
    title: 'One fret or two',
    text: [
      'From E to F is one fret. From B to C is one fret.',
      'Every other step between neighbor letters is two frets.',
      'That is why F is at fret 1 on both E strings, and C is at fret 1 on the B string.',
    ],
  },
]

const STAGE_3: LessonScreen[] = [
  {
    title: 'Ledger lines',
    text: [
      'The staff has only five lines. Notes higher or lower get short extra lines of their own.',
      'These are ledger lines. They work like staff lines: line, space, line, space.',
    ],
    staff: { notes: [pic(48, 'C'), pic(52, 'E'), pic(64, 'E'), pic(69, 'A')] },
  },
  {
    title: 'Below the staff',
    text: [
      'Going down from the bottom line: D hangs under the staff. C sits on the first ledger line.',
      'B hangs under it. A sits on the second ledger line (the open A string).',
      'G hangs under that. F sits on the third ledger line. Low E hangs under it (the open low E string).',
    ],
    staff: { notes: row([50, 48, 47, 45, 43, 41, 40]) },
    tab: true,
  },
  {
    title: 'Above the staff',
    text: [
      'G sits on top of the staff (high E string, fret 3).',
      'A sits on the first ledger line above (fret 5). B sits over it (fret 7). C sits on the second ledger line (fret 8).',
    ],
    staff: {
      notes: [
        pic(67, 'G', { string: 5, fret: 3 }),
        pic(69, 'A', { string: 5, fret: 5 }),
        pic(71, 'B', { string: 5, fret: 7 }),
        pic(72, 'C', { string: 5, fret: 8 }),
      ],
    },
    tab: true,
  },
  {
    title: 'Use anchors',
    text: [
      'Do not count every line each time. Remember two anchors below the staff.',
      'One ledger line through the note: C. Two ledger lines through the note: A, your open A string.',
      'Read the notes next to an anchor as one step up or one step down.',
    ],
    staff: { notes: [pic(48, 'C'), pic(45, 'A')] },
  },
]

const STAGE_4: LessonScreen[] = [
  {
    title: 'Sharp, flat, natural',
    text: [
      'A sharp sign (♯) before a note raises it by one fret.',
      'A flat sign (♭) before a note lowers it by one fret.',
      'A natural sign (♮) cancels a sharp or flat.',
    ],
    staff: {
      notes: [
        pic(65, 'F'),
        pic(66, 'F♯', { string: 5, fret: 2 }, 'F#'),
        pic(59, 'B'),
        pic(58, 'B♭', { string: 3, fret: 3 }, 'Bb'),
      ],
    },
    tab: true,
  },
  {
    title: 'A sign lasts for the measure',
    text: [
      'A sharp or flat stays in force until the next bar line.',
      'Every later note on the same line or space in that measure is changed too.',
      'After the bar line the sign is gone.',
    ],
  },
  {
    title: 'Key signatures',
    text: [
      'Sharps or flats printed right after the clef are the key signature.',
      'They apply to every note of that name, in every octave, for the whole piece.',
      'Here the key signature has one sharp, on the F line. Every F is played as F sharp. This is G major.',
    ],
    staff: {
      key: 'G',
      notes: [pic(55, 'G'), pic(57, 'A'), pic(59, 'B'), pic(60, 'C'), pic(62, 'D'), pic(64, 'E'), pic(66, 'F♯', undefined, 'F#'), pic(67, 'G')],
    },
  },
  {
    title: 'Six keys to know',
    text: [
      'C major: no sharps, no flats. G major: 1 sharp (F). D major: 2 sharps (F, C).',
      'A major: 3 sharps (F, C, G). E major: 4 sharps (F, C, G, D). F major: 1 flat (B).',
      'A shortcut for sharp keys: the key is one letter above the last sharp. Last sharp D, key E.',
    ],
    staff: { key: 'E', notes: [] },
  },
]

export const LESSONS_1_TO_4: readonly (readonly LessonScreen[])[] = [STAGE_1, STAGE_2, STAGE_3, STAGE_4]
