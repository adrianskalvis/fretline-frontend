import {
  Accidental,
  Beam,
  Dot,
  Formatter,
  GhostNote,
  StaveNote,
  TabNote,
  Tuplet,
  Voice,
  type StemmableNote,
} from 'vexflow/bravura'
import type { NotationBeat, NotationMeasure, NotationNote } from '@shared/types'
import { isRest, noteKey, notesOccupied, tupletGroups, vexDuration, writtenMidi } from './layout'

/** One measure as VexFlow objects, formatted later when its final width is known. */
export interface BuiltMeasure {
  staveNotes: StaveNote[]
  tabNotes: StemmableNote[]
  /** Per beat: tab string number to index of that note inside the chord. */
  noteIndex: Map<number, number>[]
  voices: Voice[]
  formatter: Formatter
  /** Narrowest width at which the notes do not collide. */
  minWidth: number
  beams: Beam[]
  tuplets: Tuplet[]
}

const WHOLE_REST: NotationBeat = { dur: 1, rest: true, notes: [] }
const REST_KEY = 'b/4'

/** Notes that exist on this tuning, lowest pitch first (the order VexFlow wants for chord keys). */
function playable(beat: NotationBeat, tuning: readonly number[]): NotationNote[] {
  return beat.notes
    .filter((n) => tuning[tuning.length - n.string] !== undefined)
    .sort((a, b) => writtenMidi(tuning, a) - writtenMidi(tuning, b))
}

function staveNote(beat: NotationBeat, notes: readonly NotationNote[], tuning: readonly number[]): StaveNote {
  const rest = isRest(beat) || notes.length === 0
  const dots = beat.dots ?? 0
  const note = new StaveNote({
    keys: rest ? [REST_KEY] : notes.map((n) => noteKey(writtenMidi(tuning, n), n.dead)),
    duration: rest ? vexDuration({ ...beat, rest: true }) : vexDuration(beat),
    dots,
    clef: 'treble',
    autoStem: true,
  })
  for (let i = 0; i < dots; i++) Dot.buildAndAttach([note], { all: true })
  return note
}

/** Rests become invisible spacers on the tab stave so both staves keep the same rhythm grid. */
function tabNote(beat: NotationBeat, notes: readonly NotationNote[]): StemmableNote {
  const duration = vexDuration({ ...beat, rest: false, notes: [{ string: 1, fret: 0 }] })
  const dots = beat.dots ?? 0
  if (isRest(beat) || notes.length === 0) return new GhostNote({ duration, dots })
  return new TabNote({
    positions: notes.map((n) => ({ str: n.string, fret: n.dead ? 'X' : n.fret })),
    duration,
    dots,
  })
}

function voiceOf(sig: readonly [number, number], notes: StemmableNote[]): Voice {
  // SOFT mode: sources sometimes send measures that are a little short or long.
  return new Voice({ numBeats: sig[0], beatValue: sig[1] }).setMode(Voice.Mode.SOFT).addTickables(notes)
}

export function buildMeasure(
  measure: NotationMeasure,
  sig: readonly [number, number],
  tuning: readonly number[],
  showTab: boolean,
): BuiltMeasure {
  const beats = measure.beats.length > 0 ? measure.beats : [WHOLE_REST]
  const chords = beats.map((beat) => playable(beat, tuning))
  const staveNotes = beats.map((beat, i) => staveNote(beat, chords[i]!, tuning))
  const tabNotes = showTab ? beats.map((beat, i) => tabNote(beat, chords[i]!)) : []
  const noteIndex = chords.map((notes) => new Map(notes.map((n, i) => [n.string, i] as const)))

  // Tuplets first: they change note lengths, which beam grouping reads.
  const groups = tupletGroups(beats)
  const options = (count: number) => ({ numNotes: count, notesOccupied: notesOccupied(count) })
  const tuplets = groups.map((g) => new Tuplet(staveNotes.slice(g.start, g.end), options(g.count)))
  if (showTab) groups.forEach((g) => new Tuplet(tabNotes.slice(g.start, g.end), options(g.count)))

  const beams = Beam.generateBeams(staveNotes, { groups: Beam.getDefaultBeamGroups(`${sig[0]}/${sig[1]}`) })
  // A fully beamed tuplet shows only its number; otherwise it needs a bracket.
  tuplets.forEach((t) => t.setBracketed(t.getNotes().some((n) => !(n as StemmableNote).hasBeam())))

  const staveVoice = voiceOf(sig, staveNotes)
  Accidental.applyAccidentals([staveVoice], 'C')
  const voices = showTab ? [staveVoice, voiceOf(sig, tabNotes)] : [staveVoice]
  const formatter = new Formatter()
  voices.forEach((v) => formatter.joinVoices([v]))
  const minWidth = formatter.preCalculateMinTotalWidth(voices)

  return { staveNotes, tabNotes, noteIndex, voices, formatter, minWidth, beams, tuplets }
}
