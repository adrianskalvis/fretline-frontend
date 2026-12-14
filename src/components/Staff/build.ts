import {
  Accidental,
  Beam,
  Dot,
  Formatter,
  GhostNote,
  StaveNote,
  Stem,
  TabNote,
  Voice,
  type StemmableNote,
} from 'vexflow/bravura'
import { stringNumber } from '../../lib/music/tunings'
import {
  firstPosition,
  measureQuarters,
  nameInKey,
  staffStep,
  vexKey,
  type StaffNote,
} from '../../lib/learn/notation'

/** VexFlow objects of one measure, formatted later when the measure width is known. */
export interface BuiltMeasure {
  /** Index of the first note in the flat note list. */
  start: number
  source: readonly StaffNote[]
  staveNotes: StaveNote[]
  tabNotes: StemmableNote[]
  voices: Voice[]
  formatter: Formatter
  beams: Beam[]
  minWidth: number
}

/** Rests sit on the middle line. */
const REST_KEY = 'b/4'

function isRest(note: StaffNote): boolean {
  return note.midi.length === 0
}

function nameOf(note: StaffNote, index: number, key: string): string {
  return note.names?.[index] ?? nameInKey(note.midi[index]!, key)
}

function staveNote(note: StaffNote, key: string, stemsUp: boolean): StaveNote {
  const rest = isRest(note)
  const dots = note.dots ?? 0
  const built = new StaveNote({
    keys: rest ? [REST_KEY] : note.midi.map((midi, i) => vexKey(midi, nameOf(note, i, key))),
    duration: rest ? `${note.duration}r` : note.duration,
    dots,
    clef: 'treble',
    ...(stemsUp ? { stemDirection: Stem.UP } : { autoStem: true }),
  })
  for (let i = 0; i < dots; i++) Dot.buildAndAttach([built], { all: true })
  return built
}

/** Rests become invisible spacers on the tab stave, so both staves share one rhythm grid. */
function tabNote(note: StaffNote): StemmableNote {
  const dots = note.dots ?? 0
  const positions = note.midi.flatMap((midi, i) => {
    const p = note.positions?.[i] ?? firstPosition(midi)
    return p ? [{ str: stringNumber(p.string), fret: p.fret }] : []
  })
  if (positions.length === 0) return new GhostNote({ duration: note.duration, dots })
  return new TabNote({ positions, duration: note.duration, dots })
}

/** SOFT mode: single note cards and lesson pictures do not fill a measure. */
function voiceOf(time: string, notes: StemmableNote[]): Voice {
  const [numBeats = 4, beatValue = 4] = time.split('/').map(Number)
  return new Voice({ numBeats, beatValue }).setMode(Voice.Mode.SOFT).addTickables(notes)
}

export function buildMeasure(
  source: readonly StaffNote[],
  start: number,
  key: string,
  time: string | undefined,
  showTab: boolean,
  onePitch = false,
): BuiltMeasure {
  const meter = time ?? '4/4'
  const staveNotes = source.map((n) => staveNote(n, key, onePitch))
  const tabNotes = showTab ? source.map(tabNote) : []
  const groups = Beam.getDefaultBeamGroups(meter)
  const beams = time ? Beam.generateBeams(staveNotes, { groups, maintainStemDirections: onePitch }) : []
  const staveVoice = voiceOf(meter, staveNotes)
  // Draws only the signs the key signature does not already give, once per measure.
  Accidental.applyAccidentals([staveVoice], key)
  const voices = showTab ? [staveVoice, voiceOf(meter, tabNotes)] : [staveVoice]
  const formatter = new Formatter()
  voices.forEach((v) => formatter.joinVoices([v]))
  const minWidth = source.length > 0 ? formatter.preCalculateMinTotalWidth(voices) : 0
  return { start, source, staveNotes, tabNotes, voices, formatter, beams, minWidth }
}

/** Highest and lowest staff step of the notes, with the staff itself (0 to 8) as the floor. */
export function stepRange(notes: readonly StaffNote[], key: string): { min: number; max: number } {
  const steps = notes.flatMap((n) => n.midi.map((midi, i) => staffStep(midi, nameOf(n, i, key))))
  return { min: Math.min(0, ...steps), max: Math.max(8, ...steps) }
}

/** A rhythm line repeats one pitch through the whole piece. All stems point up there, as in a percussion part. */
export function isOnePitch(notes: readonly StaffNote[]): boolean {
  return notes.length > 1 && new Set(notes.flatMap((n) => n.midi)).size === 1
}

/** True when the notes fill measures of the meter, so bar lines can be drawn. */
export function isMetered(time: string | undefined): time is string {
  return !!time && measureQuarters(time) > 0
}
