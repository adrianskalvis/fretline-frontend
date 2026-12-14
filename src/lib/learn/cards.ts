import { noteName } from '../music/notes'
import { STANDARD, stringNumber } from '../music/tunings'
import { singleNote, type StaffNote, type StaffSpec } from './notation'

/**
 * Card types of the Learn deck. The card id is the record id in the db collection "cards".
 * Stage 0 marks chord cards that come from saved songs.
 */

export type DrillType =
  | 'play'
  | 'tap'
  | 'name'
  | 'place'
  | 'quiz'
  | 'rhythm'
  | 'melody'
  | 'chords'
  | 'chordmic'
  | 'changes'

interface CardBase {
  id: string
  stage: number
}

/** One note on one string. */
export interface NoteCard extends CardBase {
  kind: 'note'
  /** Sounding MIDI. */
  midi: number
  /** 0 = low E. */
  string: number
  fret: number
  /** Spelled name, "F#" or "Bb". */
  name: string
  /** True when the card teaches this exact string and fret (fifth position). */
  position: boolean
}

/** A question about a staff picture with fixed answers. */
export interface ChoiceCard extends CardBase {
  kind: 'choice'
  question: string
  staff: StaffSpec
  options: readonly string[]
  answer: string
  /** One sentence shown with the right answer. */
  explain: string
}

export interface RhythmCard extends CardBase {
  kind: 'rhythm'
  title: string
  time: string
  notes: readonly StaffNote[]
}

export interface MelodyCard extends CardBase {
  kind: 'melody'
  title: string
  time: string
  key: string
  notes: readonly StaffNote[]
}

/** A chord name to recall as a shape. */
export interface ChordCard extends CardBase {
  kind: 'chord'
  chord: string
}

/** A chord written on the staff, to name. */
export interface ChordStaffCard extends CardBase {
  kind: 'chordStaff'
  chord: string
  /** Fret per string, low E first, -1 muted. */
  frets: readonly number[]
  options: readonly string[]
}

export type Card = NoteCard | ChoiceCard | RhythmCard | MelodyCard | ChordCard | ChordStaffCard

export function noteCardId(string: number, fret: number): string {
  return `n:s${stringNumber(string)}f${fret}`
}

export function chordCardId(chord: string): string {
  return `c:${chord}`
}

export function noteCard(stage: number, string: number, fret: number, name?: string, position = false): NoteCard {
  const midi = STANDARD.notes[string]! + fret
  return {
    kind: 'note',
    id: noteCardId(string, fret),
    stage,
    midi,
    string,
    fret,
    name: name ?? noteName(midi),
    position,
  }
}

export function chordCard(chord: string, stage: number): ChordCard {
  return { kind: 'chord', id: chordCardId(chord), stage, chord }
}

/** Staff picture of a note card: one whole note with its tab position. */
export function noteCardStaff(card: NoteCard): StaffSpec {
  return { notes: [singleNote(card.midi, card.name, { string: card.string, fret: card.fret })] }
}

/** MIDI notes of a chord shape, low string first. */
export function shapeMidis(frets: readonly number[]): number[] {
  return frets.flatMap((f, i) => (f >= 0 ? [STANDARD.notes[i]! + f] : []))
}

/** Staff picture of a chord shape: all sounding strings stacked in one whole note. */
export function chordStaff(frets: readonly number[], names?: readonly string[]): StaffSpec {
  const positions = frets.flatMap((f, string) => (f >= 0 ? [{ string, fret: f }] : []))
  return {
    notes: [{ midi: shapeMidis(frets), duration: 'w', positions, ...(names ? { names } : {}) }],
  }
}

const STRING_NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'] as const

/** "string 1 (high E), fret 3" or "string 5 (A), open". */
export function positionText(string: number, fret: number): string {
  const where = fret === 0 ? 'open' : `fret ${fret}`
  return `string ${stringNumber(string)} (${STRING_NAMES[string] ?? '?'}), ${where}`
}

/** Sharp and flat signs for display: "F#" to "F♯". */
export function prettyName(name: string): string {
  return name.replace('#', '♯').replace(/(?<=[A-G])b/, '♭')
}

/** Drill types that can show a card of this kind. */
export function drillsForCard(card: Card): readonly DrillType[] {
  switch (card.kind) {
    case 'note':
      return card.position ? ['tap', 'play'] : ['name', 'tap', 'play', 'place']
    case 'choice':
    case 'chordStaff':
      return ['quiz']
    case 'rhythm':
      return ['rhythm']
    case 'melody':
      return ['melody']
    case 'chord':
      return ['chords', 'chordmic']
  }
}

/** Rotates the drill type with the number of answers, so each card is practiced every way. */
export function drillForCard(card: Card, reps: number, micOn: boolean): DrillType {
  const all = drillsForCard(card)
  const usable = micOn ? all : all.filter((d) => d !== 'play' && d !== 'chordmic')
  const list = usable.length > 0 ? usable : all
  return list[Math.abs(Math.round(reps)) % list.length]!
}
