/** Metronome range in beats per minute. */
export const MIN_BPM = 30
export const MAX_BPM = 260
/** Used when the song gives no tempo. */
export const DEFAULT_BPM = 100
/** Beats per bar the metronome offers. The first beat of each bar is accented. */
export const BEAT_CHOICES = [2, 3, 4, 6] as const
export const DEFAULT_BEATS = 4

/** Taps further apart than this start a new count. */
export const TAP_RESET_S = 2
/** Only the most recent taps count, so a tempo change shows after a few taps. */
const TAP_WINDOW = 6

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_BPM
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)))
}

/** The taps that belong to the current count: the run after the last gap over TAP_RESET_S. */
export function recentTaps(taps: readonly number[]): number[] {
  let start = 0
  for (let i = 1; i < taps.length; i++) if (taps[i]! - taps[i - 1]! > TAP_RESET_S) start = i
  return taps.slice(start).slice(-TAP_WINDOW)
}

/** Tempo from tap times in seconds: the median gap. Null until there are 2 taps in one count. */
export function tapBpm(taps: readonly number[]): number | null {
  const run = recentTaps(taps)
  if (run.length < 2) return null
  const gaps = run.slice(1).map((t, i) => t - run[i]!).sort((a, b) => a - b)
  const mid = gaps.length >> 1
  const gap = gaps.length % 2 === 1 ? gaps[mid]! : (gaps[mid - 1]! + gaps[mid]!) / 2
  return gap > 0 ? clampBpm(60 / gap) : null
}

export interface BeatClock {
  /** AudioContext time of the next beat to schedule. */
  nextTime: number
  /** Beat index within the bar of that beat, 0 is the accented one. */
  nextBeat: number
}

export interface ScheduledBeat {
  time: number
  beat: number
}

/**
 * Beats that fall before `until`, and the clock after them. Pure: the
 * metronome calls it every few milliseconds with a short look-ahead.
 */
export function beatsUntil(
  clock: BeatClock,
  until: number,
  bpm: number,
  beatsPerBar: number,
): { beats: ScheduledBeat[]; clock: BeatClock } {
  const step = 60 / clampBpm(bpm)
  const beats: ScheduledBeat[] = []
  let { nextTime, nextBeat } = clock
  while (nextTime < until) {
    beats.push({ time: nextTime, beat: nextBeat })
    nextTime += step
    nextBeat = (nextBeat + 1) % beatsPerBar
  }
  return { beats, clock: { nextTime, nextBeat } }
}
