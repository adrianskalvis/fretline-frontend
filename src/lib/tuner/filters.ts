import { centsBetween } from '../music/notes'

export const MEDIAN_WINDOW = 5
export const METER_RANGE_CENTS = 50
/** A reading this close to 2x or 0.5x the stable pitch counts as an octave error. */
export const OCTAVE_TOLERANCE_CENTS = 60
/** Octave errors are dropped for this many frames in a row, then believed. */
export const OCTAVE_MAX_REJECTS = 4
/** Time constant of the needle low pass, in milliseconds. */
export const NEEDLE_TAU_MS = 90

export function median(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/** Returns a new window with the value appended and the oldest dropped past `size`. */
export function pushWindow(window: readonly number[], value: number, size: number = MEDIAN_WINDOW): number[] {
  return [...window, value].slice(-size)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export interface OctaveGuard {
  /** Last accepted pitch in Hz. */
  stable: number | null
  /** Octave errors dropped in a row. */
  rejected: number
}

export const EMPTY_GUARD: OctaveGuard = { stable: null, rejected: 0 }

export function isOctaveJump(freq: number, stable: number, tolerance: number = OCTAVE_TOLERANCE_CENTS): boolean {
  return (
    Math.abs(centsBetween(freq, stable * 2)) <= tolerance || Math.abs(centsBetween(freq, stable / 2)) <= tolerance
  )
}

export interface GuardResult {
  guard: OctaveGuard
  accepted: boolean
  /** True when a real octave change was accepted, so older readings no longer apply. */
  jumped: boolean
}

/**
 * Pitch detectors sometimes report the first overtone or the subharmonic for a few frames.
 * Those frames are dropped. A jump that lasts longer than OCTAVE_MAX_REJECTS frames is a new note.
 */
export function guardOctave(guard: OctaveGuard, freq: number, maxRejects: number = OCTAVE_MAX_REJECTS): GuardResult {
  if (guard.stable === null || !isOctaveJump(freq, guard.stable)) {
    return { guard: { stable: freq, rejected: 0 }, accepted: true, jumped: false }
  }
  if (guard.rejected < maxRejects) {
    return { guard: { stable: guard.stable, rejected: guard.rejected + 1 }, accepted: false, jumped: false }
  }
  return { guard: { stable: freq, rejected: 0 }, accepted: true, jumped: true }
}

/**
 * One step of an exponential low pass toward the target, clamped to the meter range.
 * With no previous position the needle starts on the target.
 */
export function smoothNeedle(
  prev: number | null,
  targetCents: number,
  dtMs: number,
  tauMs: number = NEEDLE_TAU_MS,
): number {
  const target = clamp(targetCents, -METER_RANGE_CENTS, METER_RANGE_CENTS)
  if (prev === null || dtMs <= 0) return prev ?? target
  const alpha = 1 - Math.exp(-dtMs / tauMs)
  return prev + (target - prev) * alpha
}
