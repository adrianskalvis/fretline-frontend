import { measureQuarters, onsetQuarters, totalQuarters, type StaffNote } from './notation'

/** Metronome plan for the rhythm drill. Times are in quarter notes from the first click. */

export const MIN_BPM = 40
export const MAX_BPM = 120
export const DEFAULT_BPM = 60
export const BPM_STEP = 5

export interface Click {
  /** Quarter notes from the first click. */
  at: number
  accent: boolean
}

export interface RhythmPlan {
  clicks: Click[]
  /** Quarter note positions of the notes to tap, count-in included. */
  onsets: number[]
  /** Quarter notes from the first click to the end of the pattern. */
  length: number
  /** Quarter notes of the count-in measure. */
  countIn: number
}

/** Quarter notes between clicks: a quarter in x/4, an eighth in x/8. */
function clickSpacing(time: string): number {
  return time.endsWith('/8') ? 0.5 : 1
}

/** 6/8 leans on eighth 1 and 4. Other meters accent beat 1. */
function isAccent(time: string, indexInMeasure: number): boolean {
  return indexInMeasure === 0 || (time === '6/8' && indexInMeasure === 3)
}

/** One count-in measure of clicks, then clicks through the whole pattern. */
export function rhythmPlan(notes: readonly StaffNote[], time: string): RhythmPlan {
  const measure = measureQuarters(time)
  const spacing = clickSpacing(time)
  const perMeasure = Math.round(measure / spacing)
  const length = measure + totalQuarters(notes)
  const count = Math.round(length / spacing)
  const clicks = Array.from({ length: count }, (_, i) => ({ at: i * spacing, accent: isAccent(time, i % perMeasure) }))
  return { clicks, onsets: onsetQuarters(notes).map((q) => q + measure), length, countIn: measure }
}

export function secondsPerQuarter(bpm: number): number {
  return 60 / clampBpm(bpm)
}

export function clampBpm(bpm: number): number {
  return Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)))
}
