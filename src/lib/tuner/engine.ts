import { EMPTY_GUARD, guardOctave, median, pushWindow, smoothNeedle, type OctaveGuard } from './filters'
import { stepLock, UNLOCKED, type LockState } from './inTune'
import { centsFromMidi, pickNote, pickString } from './strings'

export type TunerMode = 'auto' | 'manual' | 'chromatic'

export interface TunerConfig {
  /** Six MIDI notes, low string first. */
  notes: readonly number[]
  a4: number
  mode: TunerMode
  /** String locked in manual mode. */
  manualIndex: number
}

export interface TunerState {
  window: readonly number[]
  guard: OctaveGuard
  /** Active string. Null in chromatic mode or before the first note in auto mode. */
  stringIndex: number | null
  /** Note the meter measures against. */
  targetMidi: number | null
  /** Median filtered pitch in Hz. Null while silent. */
  freq: number | null
  /** Cents from target to the heard pitch. Null while silent. */
  cents: number | null
  /** Smoothed meter position, -50 to +50. Null while silent. */
  needle: number | null
  lock: LockState
  /** Time of the last voiced frame. */
  lastHeard: number | null
  /** String index on the one step where it became tuned, otherwise null. */
  tunedEvent: number | null
}

/** A plucked note fades through a few unvoiced frames. The display holds this long before it clears. */
export const SILENCE_HOLD_MS = 400

export const INITIAL_TUNER_STATE: TunerState = {
  window: [],
  guard: EMPTY_GUARD,
  stringIndex: null,
  targetMidi: null,
  freq: null,
  cents: null,
  needle: null,
  lock: UNLOCKED,
  lastHeard: null,
  tunedEvent: null,
}

interface Target {
  stringIndex: number | null
  midi: number | null
}

function chooseTarget(freq: number, prev: TunerState, cfg: TunerConfig): Target {
  if (cfg.mode === 'chromatic') {
    const current = prev.stringIndex === null ? prev.targetMidi : null
    return { stringIndex: null, midi: pickNote(freq, cfg.a4, current) }
  }
  const index = cfg.mode === 'manual' ? cfg.manualIndex : pickString(freq, cfg.notes, cfg.a4, prev.stringIndex)
  const midi = index === null ? undefined : cfg.notes[index]
  return midi === undefined ? { stringIndex: null, midi: null } : { stringIndex: index, midi }
}

function onSilence(prev: TunerState, now: number): TunerState {
  if (prev.lastHeard === null) return prev.tunedEvent === null ? prev : { ...prev, tunedEvent: null }
  if (now - prev.lastHeard <= SILENCE_HOLD_MS) return prev.tunedEvent === null ? prev : { ...prev, tunedEvent: null }
  // The note has ended. The active string stays highlighted, the reading clears.
  return { ...INITIAL_TUNER_STATE, stringIndex: prev.stringIndex, targetMidi: prev.targetMidi }
}

/**
 * One frame of the tuner. Pure: returns the next state.
 * freq is the detector's pitch in Hz, or null for a silent or unclear frame.
 */
export function stepTuner(prev: TunerState, freq: number | null, now: number, cfg: TunerConfig): TunerState {
  if (freq === null || !(freq > 0)) return onSilence(prev, now)

  const guarded = guardOctave(prev.guard, freq)
  if (!guarded.accepted) return { ...prev, guard: guarded.guard, lastHeard: now, tunedEvent: null }

  const window = guarded.jumped ? [freq] : pushWindow(prev.window, freq)
  const pitch = median(window)
  const target = chooseTarget(pitch, prev, cfg)
  if (target.midi === null) {
    return { ...INITIAL_TUNER_STATE, window, guard: guarded.guard, freq: pitch, lastHeard: now }
  }

  const sameTarget = target.midi === prev.targetMidi && target.stringIndex === prev.stringIndex
  const cents = centsFromMidi(pitch, target.midi, cfg.a4)
  const dt = prev.lastHeard === null ? 0 : now - prev.lastHeard
  const lock = stepLock(sameTarget ? prev.lock : UNLOCKED, cents, now)
  const justLocked = lock.locked && !(sameTarget && prev.lock.locked)

  return {
    window,
    guard: guarded.guard,
    stringIndex: target.stringIndex,
    targetMidi: target.midi,
    freq: pitch,
    cents,
    // A new target moves the needle at once. The same target is low pass filtered.
    needle: smoothNeedle(sameTarget ? prev.needle : null, cents, dt),
    lock,
    lastHeard: now,
    tunedEvent: justLocked ? target.stringIndex : null,
  }
}
