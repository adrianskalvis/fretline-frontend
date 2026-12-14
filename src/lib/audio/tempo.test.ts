import { describe, expect, test } from 'vitest'
import { beatsUntil, clampBpm, DEFAULT_BPM, MAX_BPM, MIN_BPM, recentTaps, tapBpm } from './tempo'

describe('clampBpm', () => {
  test('rounds and keeps the tempo in range', () => {
    expect(clampBpm(87.6)).toBe(88)
    expect(clampBpm(5)).toBe(MIN_BPM)
    expect(clampBpm(999)).toBe(MAX_BPM)
    expect(clampBpm(Number.NaN)).toBe(DEFAULT_BPM)
  })
})

describe('tapBpm', () => {
  test('needs two taps', () => {
    expect(tapBpm([1])).toBeNull()
  })

  test('half a second between taps is 120 BPM', () => {
    expect(tapBpm([0, 0.5, 1, 1.5])).toBe(120)
  })

  test('the median ignores one sloppy tap', () => {
    expect(tapBpm([0, 0.5, 1, 1.9, 2.4, 2.9])).toBe(120)
  })

  test('a pause over 2 seconds starts a new count', () => {
    expect(recentTaps([0, 0.5, 1, 5, 5.75])).toEqual([5, 5.75])
    expect(tapBpm([0, 0.5, 1, 5, 5.75])).toBe(80)
  })
})

describe('beatsUntil', () => {
  test('schedules every beat before the horizon and wraps the bar', () => {
    const out = beatsUntil({ nextTime: 0, nextBeat: 0 }, 2.1, 120, 4)

    expect(out.beats).toEqual([
      { time: 0, beat: 0 },
      { time: 0.5, beat: 1 },
      { time: 1, beat: 2 },
      { time: 1.5, beat: 3 },
      { time: 2, beat: 0 },
    ])
    expect(out.clock).toEqual({ nextTime: 2.5, nextBeat: 1 })
  })

  test('schedules nothing when the next beat is past the horizon', () => {
    const clock = { nextTime: 3, nextBeat: 2 }

    expect(beatsUntil(clock, 2.9, 90, 3)).toEqual({ beats: [], clock })
  })

  test('a 3/4 bar accents every third beat', () => {
    const beats = beatsUntil({ nextTime: 0, nextBeat: 0 }, 3, 60, 3).beats.map((b) => b.beat)

    expect(beats).toEqual([0, 1, 2])
  })
})
