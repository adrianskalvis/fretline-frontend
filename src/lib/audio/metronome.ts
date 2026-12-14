import { click, getAudioContext } from './synth'
import { beatsUntil, type BeatClock } from './tempo'

/** Clicks are scheduled this far ahead on the audio clock, so a busy main thread cannot delay them. */
const LOOKAHEAD_S = 0.12
const TICK_MS = 25
/** The first click waits this long, so it is never scheduled in the past. */
const START_DELAY_S = 0.05

export interface MetronomeSettings {
  bpm: number
  beatsPerBar: number
}

export interface Metronome {
  update(settings: MetronomeSettings): void
  stop(): void
}

/**
 * Starts clicking on the shared AudioContext. Call from a click or key handler (iOS needs a gesture).
 * onBeat fires near the moment each click sounds, for the beat lights.
 */
export function startMetronome(initial: MetronomeSettings, onBeat?: (beat: number) => void): Metronome {
  const ctx = getAudioContext()
  let settings = initial
  let clock: BeatClock = { nextTime: ctx.currentTime + START_DELAY_S, nextBeat: 0 }
  const pending = new Set<ReturnType<typeof setTimeout>>()

  const tick = () => {
    const now = ctx.currentTime
    // A hidden tab runs timers about once a second. Rejoin the beat grid at now instead of bursting clicks.
    if (clock.nextTime < now) clock = { ...clock, nextTime: now + START_DELAY_S }
    const out = beatsUntil(clock, now + LOOKAHEAD_S, settings.bpm, settings.beatsPerBar)
    clock = out.clock
    for (const { time, beat } of out.beats) {
      click(beat === 0 && settings.beatsPerBar > 1, time)
      if (!onBeat) continue
      const timer = setTimeout(() => {
        pending.delete(timer)
        onBeat(beat)
      }, Math.max(0, (time - ctx.currentTime) * 1000))
      pending.add(timer)
    }
  }

  tick()
  const interval = setInterval(tick, TICK_MS)
  return {
    update(next) {
      settings = next
      clock = { ...clock, nextBeat: clock.nextBeat % next.beatsPerBar }
    },
    stop() {
      clearInterval(interval)
      pending.forEach(clearTimeout)
      pending.clear()
    },
  }
}
