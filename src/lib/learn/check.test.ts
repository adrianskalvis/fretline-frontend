import { describe, expect, test } from 'vitest'
import { midiToFreq } from '../music/notes'
import {
  checkChordShape,
  checkNoteName,
  checkPlacement,
  checkTap,
  feedMatcher,
  gradeMistakes,
  initialMatcher,
  scoreTaps,
  timingScore,
  type MatchEvent,
  type MatcherState,
  type MicFrame,
} from './check'
import { staffStep } from './notation'

const E4 = 64
const FRAME_MS = 33

/** Feeds frames 33 ms apart and returns every event with its time. */
function run(
  frames: (Partial<MicFrame> | null)[],
  target: number,
  start: MatcherState = initialMatcher(),
): { events: { event: MatchEvent; t: number }[]; state: MatcherState } {
  let state = start
  const events: { event: MatchEvent; t: number }[] = []
  frames.forEach((f, i) => {
    const t = i * FRAME_MS
    const frame = f ? { freq: midiToFreq(E4), rms: 0.1, ...f, t } : null
    const step = feedMatcher(state, frame, target)
    state = step.state
    if (step.event) events.push({ event: step.event, t })
  })
  return { events, state }
}

function held(midi: number, count: number, cents = 0): Partial<MicFrame>[] {
  return Array.from({ length: count }, () => ({ freq: midiToFreq(midi + cents / 100) }))
}

describe('microphone matcher', () => {
  test('matches the target after it holds for 150 ms', () => {
    const { events } = run([null, ...held(E4, 8)], E4)

    expect(events).toHaveLength(1)
    expect(events[0]!.event).toBe('match')
    expect(events[0]!.t - FRAME_MS).toBeGreaterThanOrEqual(150)
  })

  test('does not match a note shorter than 150 ms', () => {
    expect(run([null, ...held(E4, 4), null], E4).events).toEqual([])
  })

  test('accepts 30 cents off and reports 40 cents off as out of tune', () => {
    expect(run([null, ...held(E4, 8, 29)], E4).events[0]?.event).toBe('match')
    expect(run([null, ...held(E4, 8, -29)], E4).events[0]?.event).toBe('match')
    expect(run([null, ...held(E4, 30, 40)], E4).events.map((e) => e.event)).toEqual(['tune'])
  })

  test('uses the reference pitch a4', () => {
    const frame = { freq: midiToFreq(E4, 432), rms: 0.1, t: 0 }
    let state = feedMatcher(initialMatcher(), null, E4, 432).state
    let last: MatchEvent | null = null
    for (let i = 0; i < 8; i++) {
      const step = feedMatcher(state, { ...frame, t: i * FRAME_MS }, E4, 432)
      state = step.state
      last = step.event ?? last
    }
    expect(last).toBe('match')
  })

  test('reports the same note in another octave as a hint', () => {
    expect(run([null, ...held(E4 - 12, 8)], E4).events[0]?.event).toBe('octave')
  })

  test('reports a different note as wrong only after 600 ms', () => {
    const short = run([null, ...held(E4 + 1, 15)], E4)
    const long = run([null, ...held(E4 + 1, 22)], E4)

    expect(short.events).toEqual([])
    expect(long.events.map((e) => e.event)).toEqual(['wrong'])
  })

  test('reports each held note once', () => {
    expect(run([null, ...held(E4, 30)], E4).events).toHaveLength(1)
  })

  test('ignores a note that still rings from the card before', () => {
    expect(run(held(E4, 20), E4).events).toEqual([])
  })

  test('arms on a new pluck of the ringing note', () => {
    const frames = [...held(E4, 5).map((f) => ({ ...f, rms: 0.05 })), ...held(E4, 8).map((f) => ({ ...f, rms: 0.2 }))]
    expect(run(frames, E4).events.map((e) => e.event)).toEqual(['match'])
  })

  test('arms when the pitch changes from the ringing note', () => {
    expect(run([...held(E4 - 5, 5), ...held(E4, 8)], E4).events.map((e) => e.event)).toEqual(['match'])
  })

  test('silence restarts the hold time', () => {
    expect(run([null, ...held(E4, 3), null, ...held(E4, 3), null], E4).events).toEqual([])
  })

  test('returns the heard MIDI note for display', () => {
    expect(feedMatcher(initialMatcher(), { freq: midiToFreq(59), rms: 0.1, t: 0 }, E4).heard).toBe(59)
    expect(feedMatcher(initialMatcher(), null, E4).heard).toBeNull()
  })
})

describe('tap answers', () => {
  const openE = { midi: 64, string: 5, fret: 0 }

  test('any position with the right pitch counts', () => {
    expect(checkTap(5, 0, openE)).toBe(true)
    expect(checkTap(4, 5, openE)).toBe(true)
    expect(checkTap(3, 9, openE)).toBe(true)
  })

  test('a wrong pitch or an unknown string fails', () => {
    expect(checkTap(5, 1, openE)).toBe(false)
    expect(checkTap(9, 0, openE)).toBe(false)
  })

  test('a position card accepts only its own string and fret', () => {
    const fifth = { midi: 64, string: 4, fret: 5, position: true }
    expect(checkTap(4, 5, fifth)).toBe(true)
    expect(checkTap(5, 0, fifth)).toBe(false)
  })

  test('uses the given tuning', () => {
    expect(checkTap(0, 2, { midi: 40, string: 0, fret: 2 }, [38, 45, 50, 55, 59, 64])).toBe(true)
  })
})

describe('note name answers', () => {
  test('accepts the name in any octave and both spellings', () => {
    expect(checkNoteName('E', 64)).toBe(true)
    expect(checkNoteName('E', 40)).toBe(true)
    expect(checkNoteName('F#', 66)).toBe(true)
    expect(checkNoteName('Gb', 66)).toBe(true)
  })

  test('rejects another name and junk', () => {
    expect(checkNoteName('F', 64)).toBe(false)
    expect(checkNoteName('H', 64)).toBe(false)
    expect(checkNoteName('', 64)).toBe(false)
  })
})

describe('staff placement answers', () => {
  test('accepts the right line or space', () => {
    expect(checkPlacement(staffStep(64), 64)).toBe(true)
    expect(checkPlacement(staffStep(40), 40)).toBe(true)
  })

  test('rejects the same letter in another octave and a neighbor step', () => {
    expect(checkPlacement(staffStep(52), 64)).toBe(false)
    expect(checkPlacement(staffStep(64) + 1, 64)).toBe(false)
  })

  test('a sharp note goes on the line of its letter', () => {
    expect(checkPlacement(staffStep(65), 66, 'F#')).toBe(true)
    expect(checkPlacement(staffStep(67), 66, 'F#')).toBe(false)
  })

  test('a flat note goes on the line of its letter', () => {
    expect(checkPlacement(staffStep(59), 58, 'Bb')).toBe(true)
    expect(checkPlacement(staffStep(57), 58, 'Bb')).toBe(false)
  })
})

describe('chord shape answers', () => {
  const C = { frets: [-1, 3, 2, 0, 1, 0] }
  const barreC = { frets: [-1, 3, 5, 5, 5, 3] }

  test('accepts any library shape; open and muted strings are not judged', () => {
    expect(checkChordShape([-1, 3, 2, -1, 1, -1], [C, barreC])).toBe(true)
    expect(checkChordShape([0, 3, 2, 0, 1, 0], [C, barreC])).toBe(true)
    expect(checkChordShape([-1, 3, 5, 5, 5, 3], [C, barreC])).toBe(true)
  })

  test('rejects a missing, extra or moved finger and an empty answer', () => {
    expect(checkChordShape([-1, 3, 2, -1, -1, -1], [C])).toBe(false)
    expect(checkChordShape([-1, 3, 2, -1, 1, 3], [C])).toBe(false)
    expect(checkChordShape([-1, 3, 2, -1, 2, -1], [C])).toBe(false)
    expect(checkChordShape([-1, -1, -1, -1, -1, -1], [C])).toBe(false)
    expect(checkChordShape([-1, 3, 2, -1, 1, -1], [])).toBe(false)
  })
})

describe('rhythm tap score', () => {
  test('a tap within 80 ms counts, later does not', () => {
    const s = scoreTaps([1, 2, 3, 4], [1.07, 1.93, 3.09, 4])

    expect(s.hits).toBe(3)
    expect(s.misses).toBe(1)
    expect(s.extras).toBe(1)
    expect(s.errors[2]).toBeNull()
    expect(s.errors[0]).toBeCloseTo(0.07)
  })

  test('passes at 80% hits with at most one extra tap', () => {
    expect(scoreTaps([1, 2, 3, 4, 5], [1, 2, 3, 4]).passed).toBe(true)
    expect(scoreTaps([1, 2, 3, 4, 5], [1, 2, 3]).passed).toBe(false)
    expect(scoreTaps([1, 2], [1, 2, 2.5, 2.7]).passed).toBe(false)
    expect(scoreTaps([], []).passed).toBe(false)
  })

  test('one tap answers only one note', () => {
    const s = scoreTaps([1, 1.1], [1.05])
    expect(s.hits).toBe(1)
    expect(s.misses).toBe(1)
  })
})

describe('melody timing score', () => {
  test('a steady player scores 100 at any tempo', () => {
    const s = timingScore([0, 1, 2, 4], [0, 800, 1600, 3200])
    expect(s.percent).toBe(100)
    expect(s.bpm).toBe(75)
  })

  test('counts a gap more than a quarter beat off', () => {
    const s = timingScore([0, 1, 2, 3, 4], [0, 1000, 2000, 2400, 4000])
    expect(s.percent).toBe(50)
    expect(s.errors[2]).toBeCloseTo(-0.6)
  })

  test('returns 100 for fewer than two notes or no time span', () => {
    expect(timingScore([0], [0]).percent).toBe(100)
    expect(timingScore([0, 1], [5, 5]).percent).toBe(100)
  })

  test('grades by mistakes', () => {
    expect([0, 1, 2, 3].map(gradeMistakes)).toEqual(['good', 'hard', 'hard', 'wrong'])
  })
})
