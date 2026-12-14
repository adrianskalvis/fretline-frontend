import { PitchDetector } from 'pitchy'
import { createAudioContext, getAudioContext } from './synth'

export interface PitchReading {
  /** Hz. */
  freq: number
  /** 0 to 1 from the McLeod pitch method. */
  clarity: number
  /** Root mean square level of the frame, 0 to 1. */
  rms: number
  /** performance.now() of the frame. */
  t: number
}

export type MicErrorCode = 'insecure' | 'unsupported' | 'denied' | 'no-device' | 'busy' | 'unknown'

export class MicError extends Error {
  readonly code: MicErrorCode
  constructor(code: MicErrorCode, message: string) {
    super(message)
    this.name = 'MicError'
    this.code = code
  }
}

export interface ListenOptions {
  /** Samples per analysis frame. 4096 covers C2 (65 Hz). */
  fftSize?: number
  /** Frames per second. Default 30. */
  rate?: number
  /** Readings below this clarity are reported as null. Default 0.9. */
  minClarity?: number
  /** Noise gate on RMS. Default 0.004: with voice processing off, phone microphones read quieter than laptops. */
  minRms?: number
  /** Frequencies outside this range are reported as null. */
  minFreq?: number
  maxFreq?: number
}

export interface Listener {
  stop(): void
  readonly sampleRate: number
}

const ERROR_TEXT: Record<MicErrorCode, string> = {
  insecure: 'The microphone needs a secure page (https or localhost).',
  unsupported: 'This browser cannot record audio.',
  denied: 'Microphone access was blocked. Allow it in the browser site settings, then try again.',
  'no-device': 'No microphone was found.',
  busy: 'Another app is using the microphone.',
  unknown: 'The microphone could not start.',
}

export function micErrorText(code: MicErrorCode): string {
  return ERROR_TEXT[code]
}

function toMicError(err: unknown): MicError {
  const name = err instanceof DOMException || err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return new MicError('denied', ERROR_TEXT.denied)
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return new MicError('no-device', ERROR_TEXT['no-device'])
  if (name === 'NotReadableError' || name === 'AbortError') return new MicError('busy', ERROR_TEXT.busy)
  return new MicError('unknown', ERROR_TEXT.unknown)
}

async function openMicrophone(): Promise<MediaStream> {
  if (!globalThis.isSecureContext) throw new MicError('insecure', ERROR_TEXT.insecure)
  if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported', ERROR_TEXT.unsupported)
  try {
    // Browser voice processing distorts pitch, so all of it is switched off.
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    })
  } catch (err) {
    throw toMicError(err)
  }
}

function rmsOf(buf: Float32Array): number {
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!
  return Math.sqrt(sum / buf.length)
}

/** iOS can leave a context "suspended" or "interrupted", and resume() then never settles. */
export const RESUME_TIMEOUT_MS = 1500
const DEFAULT_MIN_RMS = 0.004

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Resumes the context, giving up after RESUME_TIMEOUT_MS. True when it runs. */
async function ensureRunning(ctx: AudioContext): Promise<boolean> {
  if (ctx.state === 'running') return true
  await Promise.race([ctx.resume().catch(() => undefined), wait(RESUME_TIMEOUT_MS)])
  return (ctx.state as string) === 'running'
}

/**
 * The context the microphone feeds. A new one made after getUserMedia comes first: it runs at
 * the microphone's sample rate, and iOS does not leave it in the playback session that was
 * open before recording started (that context hands the analyser silence on iPhones).
 * The shared context, unlocked in the user gesture, is the fallback.
 */
async function micContext(shared: AudioContext): Promise<AudioContext> {
  const own = createAudioContext()
  if (own && (await ensureRunning(own))) return own
  void own?.close().catch(() => undefined)
  if (await ensureRunning(shared)) return shared
  throw new MicError('unknown', ERROR_TEXT.unknown)
}

/**
 * Starts the microphone and calls onReading about 30 times per second.
 * Passes null when the frame is silent, noisy or out of range.
 * Call from a click or key handler (iOS needs a user gesture).
 */
export async function startListening(
  onReading: (r: PitchReading | null) => void,
  opts: ListenOptions = {},
): Promise<Listener> {
  // Inside the gesture: unlocks the shared context, which plays reference tones on iOS.
  const shared = getAudioContext()
  const stream = await openMicrophone()
  let ctx: AudioContext
  try {
    ctx = await micContext(shared)
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop())
    throw err
  }

  const source = ctx.createMediaStreamSource(stream)
  const analyser = ctx.createAnalyser()
  analyser.fftSize = opts.fftSize ?? 4096
  analyser.smoothingTimeConstant = 0
  // Safari and some Android builds only process nodes that reach the destination. The gain is 0, so nothing plays.
  const sink = ctx.createGain()
  sink.gain.value = 0
  source.connect(analyser)
  analyser.connect(sink)
  sink.connect(ctx.destination)

  const buf = new Float32Array(analyser.fftSize)
  const detector = PitchDetector.forFloat32Array(analyser.fftSize)
  const minClarity = opts.minClarity ?? 0.9
  const minRms = opts.minRms ?? DEFAULT_MIN_RMS
  const minFreq = opts.minFreq ?? 30
  const maxFreq = opts.maxFreq ?? 1500

  const tick = () => {
    // A phone call or another app can pause the context; ask for it back.
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined)
    analyser.getFloatTimeDomainData(buf)
    const rms = rmsOf(buf)
    if (rms < minRms) return onReading(null)
    const [freq, clarity] = detector.findPitch(buf, ctx.sampleRate)
    if (clarity < minClarity || freq < minFreq || freq > maxFreq) return onReading(null)
    onReading({ freq, clarity, rms, t: performance.now() })
  }

  const timer = setInterval(tick, 1000 / (opts.rate ?? 30))
  let stopped = false

  return {
    sampleRate: ctx.sampleRate,
    stop() {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      source.disconnect()
      analyser.disconnect()
      sink.disconnect()
      stream.getTracks().forEach((t) => t.stop())
      if (ctx !== shared) void ctx.close().catch(() => undefined)
    },
  }
}

/** Holds the screen awake while listening. Returns a release function. Fails silently where unsupported. */
export async function holdWakeLock(): Promise<() => void> {
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }
  if (!nav.wakeLock) return () => {}
  try {
    const lock = await nav.wakeLock.request('screen')
    return () => void lock.release().catch(() => {})
  } catch {
    return () => {}
  }
}
