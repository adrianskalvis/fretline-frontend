import { DEFAULT_A4, midiToFreq } from '../music/notes'

let shared: AudioContext | null = null

type AudioContextCtor = typeof AudioContext

function contextCtor(): AudioContextCtor | null {
  const w = globalThis as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

/** A separate AudioContext, or null where Web Audio is missing or the browser refuses one. */
export function createAudioContext(): AudioContext | null {
  const Ctor = contextCtor()
  if (!Ctor) return null
  try {
    return new Ctor({ latencyHint: 'interactive' })
  } catch {
    return null
  }
}

/**
 * One AudioContext for the whole app. Call from a click or key handler the first time:
 * iOS Safari only starts audio inside a user gesture.
 */
export function getAudioContext(): AudioContext {
  if (!shared || shared.state === 'closed') {
    const Ctor = contextCtor()
    if (!Ctor) throw new Error('Web Audio is not supported in this browser.')
    shared = new Ctor({ latencyHint: 'interactive' })
  }
  if (shared.state === 'suspended') void shared.resume()
  return shared
}

const HARMONICS = 10
let pluckWave: PeriodicWave | null = null

/** Harmonic amplitudes of a plucked string near the bridge, roughly 1/n. */
function pluckPeriodicWave(ctx: AudioContext): PeriodicWave {
  if (pluckWave) return pluckWave
  const real = new Float32Array(HARMONICS + 1)
  const imag = new Float32Array(HARMONICS + 1)
  for (let n = 1; n <= HARMONICS; n++) imag[n] = (1 / n) * (n % 7 === 0 ? 0.3 : 1)
  pluckWave = ctx.createPeriodicWave(real, imag)
  return pluckWave
}

export interface NoteOptions {
  /** Seconds. Default 2. */
  duration?: number
  /** Start time in AudioContext seconds. Default now. */
  when?: number
  /** 0 to 1. Default 0.35. */
  gain?: number
  a4?: number
}

/**
 * Plays a plucked guitar like tone at the exact equal tempered pitch.
 * An oscillator with a fixed harmonic recipe plus a closing low pass filter
 * keeps the pitch exact, which a reference tone for tuning needs.
 */
export function playNote(midi: number, opts: NoteOptions = {}): void {
  const ctx = getAudioContext()
  const duration = opts.duration ?? 2
  const t0 = opts.when ?? ctx.currentTime + 0.01
  const freq = midiToFreq(midi, opts.a4 ?? DEFAULT_A4)

  const osc = ctx.createOscillator()
  osc.setPeriodicWave(pluckPeriodicWave(ctx))
  osc.frequency.setValueAtTime(freq, t0)

  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.7
  filter.frequency.setValueAtTime(Math.min(freq * 8, 12000), t0)
  filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 200), t0 + duration * 0.6)

  const amp = ctx.createGain()
  const peak = opts.gain ?? 0.35
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(peak, t0 + 0.004)
  amp.gain.exponentialRampToValueAtTime(peak * 0.4, t0 + 0.25)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)

  osc.connect(filter).connect(amp).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.05)
}

export interface StrumOptions {
  /** Low to high when true. Default true. */
  down?: boolean
  /** Milliseconds between strings. Default 28. */
  spreadMs?: number
  duration?: number
  a4?: number
}

/** Strums MIDI notes in order, like a pick across the strings. */
export function strum(midis: readonly number[], opts: StrumOptions = {}): void {
  if (midis.length === 0) return
  const ctx = getAudioContext()
  const order = opts.down === false ? [...midis].reverse() : [...midis]
  const spread = (opts.spreadMs ?? 28) / 1000
  const start = ctx.currentTime + 0.02
  const gain = Math.min(0.3, 0.9 / order.length)
  order.forEach((m, i) =>
    playNote(m, { when: start + i * spread, duration: opts.duration ?? 2.5, gain, a4: opts.a4 }),
  )
}

/** Short metronome click. Accented clicks are higher. */
export function click(accent = false, when?: number): void {
  const ctx = getAudioContext()
  const t0 = when ?? ctx.currentTime + 0.005
  const osc = ctx.createOscillator()
  osc.type = 'square'
  osc.frequency.setValueAtTime(accent ? 1800 : 1200, t0)
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(accent ? 0.25 : 0.15, t0 + 0.001)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + 0.06)
}

/** MIDI notes sounded by a chord shape. frets: index 0 = low E, -1 muted. */
export function shapeToMidi(frets: readonly number[], tuning: readonly number[]): number[] {
  return frets.flatMap((f, i) => (f >= 0 && tuning[i] !== undefined ? [tuning[i]! + f] : []))
}
