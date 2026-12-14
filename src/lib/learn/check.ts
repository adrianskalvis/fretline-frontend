import { DEFAULT_A4, freqToMidiFloat, nameToPitchClass, pitchClass } from '../music/notes'
import { STANDARD } from '../music/tunings'
import type { Grade } from '../srs/leitner'
import { pitchAtStep, spell } from './notation'

/** A played note counts within this distance of the target. */
export const CENTS_TOLERANCE = 30
/** The pitch must hold this long. */
export const HOLD_MS = 150
/** A different note held this long counts as a wrong answer. */
export const WRONG_HOLD_MS = 600
/** A new pluck raises the level by at least this factor from one frame to the next. */
const ONSET_RMS_RATIO = 1.5

export interface MicFrame {
  freq: number
  rms: number
  /** Milliseconds. */
  t: number
}

export type MatchEvent = 'match' | 'wrong' | 'octave' | 'tune'

export interface MatcherState {
  /** False while the note of the previous card may still ring. */
  armed: boolean
  ringingMidi: number | null
  lastRms: number
  /** The pitch being held now. */
  run: { midi: number; onTarget: boolean; since: number; reported: boolean } | null
}

export interface MatcherStep {
  state: MatcherState
  event: MatchEvent | null
  /** Nearest MIDI note of the frame, null for silence. */
  heard: number | null
}

export function initialMatcher(): MatcherState {
  return { armed: false, ringingMidi: null, lastRms: 0, run: null }
}

/**
 * Arms on silence, on a new pluck (level jump) or on a pitch change.
 * Without this, the ringing note of the last card would answer the next card.
 */
function armedAfter(state: MatcherState, frame: MicFrame, midi: number): boolean {
  if (state.armed) return true
  if (state.ringingMidi === null) return false
  if (midi !== state.ringingMidi) return true
  return state.lastRms > 0 && frame.rms >= state.lastRms * ONSET_RMS_RATIO
}

/**
 * Feeds one microphone frame (null for silence).
 * match: the target held within 30 cents for 150 ms.
 * octave: the right note name in another octave, held 150 ms. A hint, not an error.
 * tune: the right note more than 30 cents off, held 150 ms. A hint to tune the guitar.
 * wrong: another note held 600 ms.
 */
export function feedMatcher(
  state: MatcherState,
  frame: MicFrame | null,
  targetMidi: number,
  a4: number = DEFAULT_A4,
): MatcherStep {
  if (!frame) return { state: { ...state, armed: true, lastRms: 0, run: null }, event: null, heard: null }

  const exact = freqToMidiFloat(frame.freq, a4)
  const midi = Math.round(exact)
  const armed = armedAfter(state, frame, midi)
  const ringingMidi = state.ringingMidi ?? midi
  if (!armed) return { state: { armed, ringingMidi, lastRms: frame.rms, run: null }, event: null, heard: midi }

  const onTarget = Math.abs(exact - targetMidi) * 100 <= CENTS_TOLERANCE
  const same = state.run !== null && state.run.midi === midi && state.run.onTarget === onTarget
  const run = same ? state.run! : { midi, onTarget, since: frame.t, reported: false }
  const held = frame.t - run.since

  let event: MatchEvent | null = null
  if (!run.reported) {
    if (onTarget && held >= HOLD_MS) event = 'match'
    else if (!onTarget && midi === targetMidi && held >= HOLD_MS) event = 'tune'
    else if (!onTarget && pitchClass(midi) === pitchClass(targetMidi) && held >= HOLD_MS) event = 'octave'
    else if (!onTarget && pitchClass(midi) !== pitchClass(targetMidi) && held >= WRONG_HOLD_MS) event = 'wrong'
  }
  const next = { armed, ringingMidi, lastRms: frame.rms, run: event ? { ...run, reported: true } : run }
  return { state: next, event, heard: midi }
}

export interface TapTarget {
  midi: number
  string: number
  fret: number
  /** True when the drill asks for this exact string and fret. */
  position?: boolean
}

/** Any string and fret with the right pitch counts, unless the card asks for one position. */
export function checkTap(
  string: number,
  fret: number,
  target: TapTarget,
  tuning: readonly number[] = STANDARD.notes,
): boolean {
  if (target.position) return string === target.string && fret === target.fret
  const open = tuning[string]
  return open !== undefined && open + fret === target.midi
}

/** "F#" and "Gb" both answer MIDI 66. The octave is not asked. */
export function checkNoteName(answer: string, midi: number): boolean {
  const pc = nameToPitchClass(answer)
  return pc !== null && pc === pitchClass(midi)
}

/**
 * Name to staff: the clicked line or space must carry the letter of the note in the right octave.
 * For F# the F line counts; the sharp sign is part of the prompt.
 */
export function checkPlacement(step: number, midi: number, name?: string): boolean {
  const placed = pitchAtStep(step)
  const s = spell(midi, name)
  const shift = s.accidental === '#' ? 1 : s.accidental === 'b' ? -1 : 0
  return placed.letter === s.letter && placed.midi === midi - shift
}

/** Frets above 0 of a shape as "string:fret" keys. Open and muted strings are not judged. */
function frettedKeys(frets: readonly number[]): string[] {
  return frets.flatMap((f, string) => (f > 0 ? [`${string}:${f}`] : [])).sort()
}

/** The tapped frets must equal the fretted notes of any library shape of the chord. */
export function checkChordShape(
  entered: readonly number[],
  shapes: readonly { frets: readonly number[] }[],
): boolean {
  const mine = frettedKeys(entered).join(',')
  if (mine === '') return false
  return shapes.some((s) => frettedKeys(s.frets).join(',') === mine)
}

/** Rhythm taps count within this many seconds of the beat. */
export const TAP_TOLERANCE_S = 0.08
export const RHYTHM_PASS_RATIO = 0.8

export interface TapScore {
  hits: number
  misses: number
  /** Taps that match no note. */
  extras: number
  /** Signed error in seconds per expected note, null for a miss. Positive is late. */
  errors: (number | null)[]
  passed: boolean
}

/** Pairs each expected time with the nearest unused tap within the tolerance. */
export function scoreTaps(
  expected: readonly number[],
  taps: readonly number[],
  tolerance: number = TAP_TOLERANCE_S,
): TapScore {
  const used = new Set<number>()
  const errors = expected.map((time) => {
    let best = -1
    taps.forEach((tap, i) => {
      if (used.has(i) || Math.abs(tap - time) > tolerance) return
      if (best < 0 || Math.abs(tap - time) < Math.abs(taps[best]! - time)) best = i
    })
    if (best < 0) return null
    used.add(best)
    return taps[best]! - time
  })
  const hits = errors.filter((e) => e !== null).length
  const misses = expected.length - hits
  const extras = taps.length - used.size
  const passed = expected.length > 0 && hits / expected.length >= RHYTHM_PASS_RATIO && extras <= 1
  return { hits, misses, extras, errors, passed }
}

/** A melody gap counts as in time within this share of a beat. */
export const TIMING_TOLERANCE_BEATS = 0.25

export interface TimingScore {
  /** Share of gaps played in time, 0 to 100. */
  percent: number
  /** Tempo the player kept, in quarter notes per minute. */
  bpm: number
  /** Error per gap in beats. Positive is late. */
  errors: number[]
}

/**
 * Scores melody timing against the player's own tempo.
 * onsets: beat position of each note. times: when each note was confirmed, ms.
 * The tempo is the total time over the total beats, so a steady slow player scores 100.
 */
export function timingScore(onsets: readonly number[], times: readonly number[]): TimingScore {
  const n = Math.min(onsets.length, times.length)
  if (n < 2) return { percent: 100, bpm: 0, errors: [] }
  const beats = onsets[n - 1]! - onsets[0]!
  const span = times[n - 1]! - times[0]!
  if (beats <= 0 || span <= 0) return { percent: 100, bpm: 0, errors: [] }
  const msPerBeat = span / beats
  const errors = Array.from({ length: n - 1 }, (_, i) => {
    const wanted = onsets[i + 1]! - onsets[i]!
    const played = (times[i + 1]! - times[i]!) / msPerBeat
    return played - wanted
  })
  const inTime = errors.filter((e) => Math.abs(e) <= TIMING_TOLERANCE_BEATS).length
  return { percent: Math.round((inTime / errors.length) * 100), bpm: Math.round(60000 / msPerBeat), errors }
}

/** No mistakes is good, 1 or 2 is hard, more is wrong. */
export function gradeMistakes(mistakes: number): Grade {
  if (mistakes <= 0) return 'good'
  return mistakes <= 2 ? 'hard' : 'wrong'
}
