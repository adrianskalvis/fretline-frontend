import { describe, expect, test } from 'vitest'
import { HINT_TEXT, IN_TUNE_HOLD_MS, isInTune, stepLock, tuneHint, UNLOCKED, type LockState } from './inTune'

/** Feeds readings 33 ms apart and returns the lock after each one. */
function run(centsPerFrame: readonly number[], frameMs = 33): LockState[] {
  const out: LockState[] = []
  let state = UNLOCKED
  centsPerFrame.forEach((cents, i) => {
    state = stepLock(state, cents, i * frameMs)
    out.push(state)
  })
  return out
}

describe('isInTune', () => {
  test('accepts exactly 5 cents either side', () => {
    expect(isInTune(5)).toBe(true)
    expect(isInTune(-5)).toBe(true)
  })

  test('rejects 5.1 cents', () => {
    expect(isInTune(5.1)).toBe(false)
  })
})

describe('stepLock', () => {
  test('starts the clock on the first in tune reading without locking', () => {
    expect(stepLock(UNLOCKED, 2, 1000)).toEqual({ since: 1000, locked: false })
  })

  test('is not locked at 0.59 s inside the zone', () => {
    const started = stepLock(UNLOCKED, 1, 0)
    expect(stepLock(started, -1, IN_TUNE_HOLD_MS - 10).locked).toBe(false)
  })

  test('locks after 0.6 s inside the zone', () => {
    const started = stepLock(UNLOCKED, 1, 0)
    expect(stepLock(started, -1, IN_TUNE_HOLD_MS).locked).toBe(true)
  })

  test('locks on the frame that passes 0.6 s at 30 frames per second', () => {
    const states = run(Array.from({ length: 25 }, () => 3))
    const first = states.findIndex((s) => s.locked)
    expect(first).toBe(Math.ceil(IN_TUNE_HOLD_MS / 33))
  })

  test('one reading outside the zone restarts the clock', () => {
    const cents = [...Array.from({ length: 15 }, () => 2), 9, ...Array.from({ length: 15 }, () => 2)]
    const states = run(cents)
    expect(states.some((s) => s.locked)).toBe(false)
    expect(states[15]).toEqual(UNLOCKED)
    expect(states[16]?.since).toBe(16 * 33)
  })

  test('drops the lock when the pitch drifts out', () => {
    const locked: LockState = { since: 0, locked: true }
    expect(stepLock(locked, -12, 2000)).toEqual(UNLOCKED)
  })

  test('stays locked while the pitch stays in the zone', () => {
    const locked: LockState = { since: 0, locked: true }
    expect(stepLock(locked, 4, 5000)).toEqual({ since: 0, locked: true })
  })
})

describe('tuneHint', () => {
  test('says tune up when flat', () => {
    expect(HINT_TEXT[tuneHint(-14)]).toBe('Tune up')
  })

  test('says tune down when sharp', () => {
    expect(HINT_TEXT[tuneHint(14)]).toBe('Tune down')
  })

  test('says in tune inside 5 cents', () => {
    expect(HINT_TEXT[tuneHint(-4.9)]).toBe('In tune')
  })
})
