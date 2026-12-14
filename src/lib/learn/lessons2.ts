import { chordStaff } from './cards'
import { pic, type LessonScreen } from './lessons1'
import { parseNotes } from './notation'
import { OPEN_CHORDS } from './stageCards'

const STAGE_5: LessonScreen[] = [
  {
    title: 'Beats and measures',
    text: [
      'Music has a steady pulse, the beat. Bar lines cut the staff into measures.',
      'The two numbers after the clef are the time signature. 4/4 means 4 beats in each measure.',
      'Count "1 2 3 4" in every measure. A quarter note, the black note with a stem, lasts 1 beat.',
    ],
    staff: { time: '4/4', notes: parseNotes('B3 B3 B3 B3 | B3 B3 B3 B3') },
  },
  {
    title: 'Note values',
    text: [
      'Whole note (open oval, no stem): 4 beats. Half note (open oval with a stem): 2 beats.',
      'Quarter note: 1 beat. Eighth note (one flag or beam): half a beat. Sixteenth note (two beams): a quarter of a beat.',
      'Each value is half of the one before.',
    ],
    staff: {
      time: '4/4',
      notes: parseNotes('B3:w | B3:h B3:h | B3 B3 B3 B3 | B3:8 B3:8 B3:8 B3:8 B3:16 B3:16 B3:16 B3:16 B3:q'),
    },
  },
  {
    title: 'Rests, dots and ties',
    text: [
      'A rest is silence that is counted like a note. A quarter rest lasts 1 beat.',
      'A dot after a note adds half of its value. A dotted half note lasts 3 beats.',
      'A tie is a curved line between two notes of the same pitch. Play the first and let it ring through the second.',
    ],
    staff: { time: '4/4', notes: parseNotes('B3:h. r:q | B3:h~ B3:q r:q') },
  },
  {
    title: '3/4 and 6/8',
    text: [
      '3/4 has 3 quarter note beats in each measure. Count "1 2 3".',
      '6/8 has 6 eighth notes in each measure, felt in two groups of three. Count "1 2 3 4 5 6" and lean on 1 and 4.',
    ],
    staff: { time: '3/4', notes: parseNotes('B3 B3 B3 | B3:h. | B3 B3:8 B3:8 B3 | B3:h.') },
  },
  {
    title: 'The tapping drill',
    text: [
      'A metronome clicks one full measure before the pattern starts.',
      'Then tap Space, or the Tap button, at the start of every note. Do not tap on rests or on the second note of a tie.',
      'A tap within 80 milliseconds of the beat counts. W and S change the tempo.',
    ],
  },
]

const STAGE_6: LessonScreen[] = [
  {
    title: 'Reading a line of music',
    text: [
      'Now notes and rhythm come together. Read from left to right, one measure at a time.',
      'Keep your eyes on the page and let your hand find the fret. Look one note ahead of the one you play.',
      'Before you start, check the key signature and the time signature.',
    ],
    staff: { time: '4/4', key: 'C', notes: parseNotes('C4 D4 E4 C4 | C4 D4 E4 C4') },
    tab: true,
  },
  {
    title: 'Melody mode',
    text: [
      'The current note is marked. Play it. The app waits until it hears the right note, then moves on.',
      'With the microphone off, tap each note on the fretboard.',
      'At the end you get a timing score. It compares your note lengths with your own average tempo, so slow and steady scores well.',
    ],
  },
  {
    title: 'Tab is a helper',
    text: [
      'Tablature under the staff shows the string and fret of each note.',
      'Use it for the first tries, then switch it off in Settings and read the staff alone.',
    ],
  },
]

const STAGE_7: LessonScreen[] = [
  {
    title: 'Fifth position',
    text: [
      'Move your hand up so the index finger sits at fret 5.',
      'Index finger plays fret 5, middle finger 6, ring finger 7, little finger 8.',
      'The staff does not change. Only the place on the neck changes.',
    ],
    marks: [
      { string: 5, fret: 5, label: 'A' },
      { string: 5, fret: 7, label: 'B' },
      { string: 5, fret: 8, label: 'C' },
      { string: 4, fret: 5, label: 'E' },
      { string: 4, fret: 6, label: 'F' },
      { string: 4, fret: 8, label: 'G' },
    ],
  },
  {
    title: 'One pitch, several strings',
    text: [
      'Fret 5 on a string sounds the same as the next open string. You know this from tuning by ear.',
      'The one exception: on the G string it is fret 4 that equals the open B string.',
      'Both notes below are the same written E. The tab shows the two places to play it.',
    ],
    staff: {
      notes: [pic(64, 'open', { string: 5, fret: 0 }), pic(64, 'B string', { string: 4, fret: 5 })],
    },
    tab: true,
  },
  {
    title: 'The cards name the string',
    text: [
      'Each card in this stage says which string to use. On the fretboard only that string and fret count.',
      'The microphone cannot hear which string you used, so it accepts the right pitch.',
      'Players pick a position to avoid jumps of the hand and to get a rounder tone.',
    ],
  },
]

const STAGE_8: LessonScreen[] = [
  {
    title: 'Chords on the staff',
    text: [
      'Notes stacked on one stem, or in one column, are played together. That is a chord.',
      'You already know this shape: it is the open E chord, low string at the bottom.',
    ],
    staff: chordStaff(OPEN_CHORDS.E!),
    tab: true,
  },
  {
    title: 'Your shapes as notes',
    text: [
      'Every chord shape you play is a stack of notes on the staff.',
      'These are C, G and D. Wide stacks reach low strings. D uses only the top four strings, so its stack starts higher.',
    ],
    staff: {
      notes: [
        { ...chordStaff(OPEN_CHORDS.C!).notes[0]!, label: 'C' },
        { ...chordStaff(OPEN_CHORDS.G!).notes[0]!, label: 'G' },
        { ...chordStaff(OPEN_CHORDS.D!, ['D', 'A', 'D', 'F#']).notes[0]!, label: 'D' },
      ],
    },
    tab: true,
  },
  {
    title: 'Four chord drills',
    text: [
      'Name it: a chord appears on the staff and you pick its name.',
      'Build it: a chord name appears and you tap the shape on the fretboard.',
      'Check it: you pick the strings one at a time and the microphone checks each note.',
      'Change it: two chords alternate for 60 seconds. Count your clean changes and log the number.',
    ],
  },
]

export const LESSONS_5_TO_8: readonly (readonly LessonScreen[])[] = [STAGE_5, STAGE_6, STAGE_7, STAGE_8]
