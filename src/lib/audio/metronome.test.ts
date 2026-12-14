import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const clicks: Array<{ accent: boolean; when: number }> = []
const ctx = { currentTime: 0 }

vi.mock('./synth', () => ({
  getAudioContext: () => ctx,
  click: (accent: boolean, when: number) => clicks.push({ accent, when }),
}))

const { startMetronome } = await import('./metronome')

beforeEach(() => {
  vi.useFakeTimers()
  clicks.length = 0
  ctx.currentTime = 0
})

afterEach(() => {
  vi.useRealTimers()
})

/** Moves the fake audio clock and the timers together. */
function advance(seconds: number, stepMs = 25): void {
  for (let t = 0; t < seconds * 1000; t += stepMs) {
    ctx.currentTime += stepMs / 1000
    vi.advanceTimersByTime(stepMs)
  }
}

describe('startMetronome', () => {
  test('clicks once per beat with the first of each bar accented', () => {
    const m = startMetronome({ bpm: 120, beatsPerBar: 4 })
    advance(2)
    m.stop()

    expect(clicks.length).toBeGreaterThanOrEqual(4)
    expect(clicks.map((c) => c.accent).slice(0, 5)).toEqual([true, false, false, false, true])
    const gaps = clicks.slice(1).map((c, i) => c.when - clicks[i]!.when)
    gaps.forEach((g) => expect(g).toBeCloseTo(0.5, 5))
  })

  test('a new tempo takes effect without restarting', () => {
    const m = startMetronome({ bpm: 60, beatsPerBar: 4 })
    advance(1.1)
    m.update({ bpm: 120, beatsPerBar: 4 })
    const before = clicks.length
    advance(2)
    m.stop()

    const later = clicks.slice(before)
    const gaps = later.slice(1).map((c, i) => c.when - later[i]!.when)
    expect(gaps.length).toBeGreaterThan(1)
    gaps.forEach((g) => expect(g).toBeCloseTo(0.5, 5))
  })

  test('reports each beat to the lights and stops cleanly', () => {
    const beats: number[] = []
    const m = startMetronome({ bpm: 120, beatsPerBar: 3 }, (b) => beats.push(b))
    advance(1.6)
    m.stop()
    const count = clicks.length
    advance(2)

    expect(beats.slice(0, 3)).toEqual([0, 1, 2])
    expect(clicks.length).toBe(count)
  })

  test('rejoins the beat after the timers stalled in a hidden tab', () => {
    const m = startMetronome({ bpm: 120, beatsPerBar: 4 })
    ctx.currentTime += 5
    advance(0.2)
    m.stop()

    const late = clicks.filter((c) => c.when < ctx.currentTime - 1)
    expect(late.length).toBeLessThanOrEqual(1)
  })
})
