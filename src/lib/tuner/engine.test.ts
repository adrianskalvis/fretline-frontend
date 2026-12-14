import { describe, expect, test } from 'vitest'
import { midiToFreq } from '../music/notes'
import { STANDARD } from '../music/tunings'
import { INITIAL_TUNER_STATE, SILENCE_HOLD_MS, stepTuner, type TunerConfig, type TunerState } from './engine'

const FRAME_MS = 33
const auto: TunerConfig = { notes: STANDARD.notes, a4: 440, mode: 'auto', manualIndex: 0 }

function detuned(midi: number, cents: number): number {
  return midiToFreq(midi) * 2 ** (cents / 1200)
}

/** Runs frames 33 ms apart from `startAt` and returns every state. */
function run(
  freqs: readonly (number | null)[],
  cfg: TunerConfig = auto,
  from: TunerState = INITIAL_TUNER_STATE,
  startAt = 0,
): TunerState[] {
  const out: TunerState[] = []
  let state = from
  freqs.forEach((freq, i) => {
    state = stepTuner(state, freq, startAt + i * FRAME_MS, cfg)
    out.push(state)
  })
  return out
}

const repeat = <T>(value: T, count: number): T[] => Array.from({ length: count }, () => value)
const last = (states: TunerState[]): TunerState => states[states.length - 1]!

describe('stepTuner in auto mode', () => {
  test('stays idle and returns the same object on silence', () => {
    expect(stepTuner(INITIAL_TUNER_STATE, null, 0, auto)).toBe(INITIAL_TUNER_STATE)
  })

  test('detects the A string and reports cents flat', () => {
    const state = last(run(repeat(detuned(45, -20), 6)))
    expect(state.stringIndex).toBe(1)
    expect(state.targetMidi).toBe(45)
    expect(state.cents).toBeCloseTo(-20, 5)
  })

  test('fires one tuned event after 0.6 s in tune', () => {
    const states = run(repeat(detuned(40, 2), 30))
    const events = states.map((s) => s.tunedEvent).filter((e) => e !== null)
    expect(events).toEqual([0])
    expect(states.findIndex((s) => s.tunedEvent === 0)).toBe(Math.ceil(600 / FRAME_MS))
    expect(last(states).lock.locked).toBe(true)
  })

  test('does not mark a string tuned while it is 12 cents sharp', () => {
    const states = run(repeat(detuned(40, 12), 40))
    expect(states.every((s) => s.tunedEvent === null && !s.lock.locked)).toBe(true)
  })

  test('ignores a short burst of octave errors', () => {
    const a2 = midiToFreq(45)
    const states = run([...repeat(a2, 5), a2 * 2, a2 * 2, a2, a2])
    expect(states.every((s) => s.stringIndex === 1)).toBe(true)
    expect(last(states).freq).toBeCloseTo(a2, 6)
    expect(states[5]?.guard.rejected).toBe(1)
  })

  test('follows a real octave change after the reject limit', () => {
    const e2 = midiToFreq(40)
    const states = run([...repeat(e2, 5), ...repeat(e2 * 4, 3), ...repeat(midiToFreq(52), 8)])
    expect(last(states).freq).toBeCloseTo(midiToFreq(52), 6)
  })

  test('moves to another string and restarts the lock', () => {
    const tuned = run(repeat(midiToFreq(40), 25))
    const moved = run(repeat(midiToFreq(55), 6), auto, last(tuned), 25 * FRAME_MS)
    expect(last(tuned).lock.locked).toBe(true)
    expect(last(moved).stringIndex).toBe(3)
    expect(last(moved).lock.locked).toBe(false)
  })

  test('smooths the needle toward the cents value', () => {
    const states = run([...repeat(detuned(45, -30), 5), ...repeat(detuned(45, 10), 5)])
    const afterJump = states[7]!
    expect(afterJump.needle).toBeGreaterThan(-30)
    expect(afterJump.needle).toBeLessThan(afterJump.cents!)
  })

  test('holds the reading through a short dropout', () => {
    const heard = run(repeat(midiToFreq(45), 6))
    const gap = stepTuner(last(heard), null, 6 * FRAME_MS + 100, auto)
    expect(gap.cents).not.toBeNull()
    expect(gap.lock).toEqual(last(heard).lock)
  })

  test('clears the reading after silence but keeps the string', () => {
    const heard = run(repeat(midiToFreq(45), 25))
    const quiet = stepTuner(last(heard), null, 25 * FRAME_MS + SILENCE_HOLD_MS + 50, auto)
    expect(quiet.cents).toBeNull()
    expect(quiet.needle).toBeNull()
    expect(quiet.lock.locked).toBe(false)
    expect(quiet.stringIndex).toBe(1)
  })

  test('treats a zero frequency as silence', () => {
    expect(stepTuner(INITIAL_TUNER_STATE, 0, 0, auto)).toBe(INITIAL_TUNER_STATE)
  })
})

describe('stepTuner in manual mode', () => {
  const manual: TunerConfig = { ...auto, mode: 'manual', manualIndex: 5 }

  test('measures against the locked string even when another is nearer', () => {
    const state = last(run(repeat(midiToFreq(59), 6), manual))
    expect(state.stringIndex).toBe(5)
    expect(state.cents).toBeCloseTo(-500, 4)
    expect(state.needle).toBe(-50)
  })

  test('yields no target when the locked index does not exist', () => {
    const state = last(run(repeat(midiToFreq(59), 3), { ...manual, manualIndex: 9 }))
    expect(state.targetMidi).toBeNull()
    expect(state.cents).toBeNull()
  })
})

describe('stepTuner in chromatic mode', () => {
  const chromatic: TunerConfig = { ...auto, mode: 'chromatic' }

  test('names any note and has no string', () => {
    const state = last(run(repeat(detuned(66, 8), 6), chromatic))
    expect(state.stringIndex).toBeNull()
    expect(state.targetMidi).toBe(66)
    expect(state.cents).toBeCloseTo(8, 5)
  })

  test('never fires a tuned event for a string', () => {
    const states = run(repeat(midiToFreq(66), 30), chromatic)
    expect(states.every((s) => s.tunedEvent === null)).toBe(true)
    expect(last(states).lock.locked).toBe(true)
  })
})
