import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const SAMPLE_RATE = 48000

/** Samples the fake analyser hands out: a sine of this frequency and amplitude. */
const signal = { freq: 110, amplitude: 0 }

class FakeNode {
  readonly targets: unknown[] = []
  connect<T>(target: T): T {
    this.targets.push(target)
    return target
  }
  disconnect(): void {}
}

class FakeAnalyser extends FakeNode {
  fftSize = 2048
  smoothingTimeConstant = 0.8
  getFloatTimeDomainData(buf: Float32Array): void {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = signal.amplitude * Math.sin((2 * Math.PI * signal.freq * i) / SAMPLE_RATE)
    }
  }
}

class FakeGain extends FakeNode {
  readonly gain = { value: 1 }
}

/** How each new context behaves: "run" starts on resume, "stuck" never settles resume(). */
const plan: { modes: Array<'run' | 'stuck'> } = { modes: [] }
const made: FakeContext[] = []

class FakeContext {
  state: AudioContextState = 'suspended'
  readonly sampleRate = SAMPLE_RATE
  readonly destination = { name: 'destination' }
  readonly mode: 'run' | 'stuck'
  closed = false
  analyser: FakeAnalyser | null = null
  constructor() {
    this.mode = plan.modes.shift() ?? 'run'
    made.push(this)
  }
  resume(): Promise<void> {
    if (this.mode === 'stuck') return new Promise(() => {})
    this.state = 'running'
    return Promise.resolve()
  }
  close(): Promise<void> {
    this.closed = true
    this.state = 'closed'
    return Promise.resolve()
  }
  createMediaStreamSource(): FakeNode {
    return new FakeNode()
  }
  createAnalyser(): FakeAnalyser {
    this.analyser = new FakeAnalyser()
    return this.analyser
  }
  createGain(): FakeGain {
    return new FakeGain()
  }
}

const track = { stop: vi.fn() }
const stream = { getTracks: () => [track] }

async function loadListener() {
  vi.resetModules()
  return import('./listener')
}

beforeEach(() => {
  made.length = 0
  plan.modes = []
  signal.amplitude = 0
  track.stop.mockClear()
  vi.stubGlobal('AudioContext', FakeContext)
  vi.stubGlobal('isSecureContext', true)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startListening', () => {
  test('feeds a context made after the microphone opened, routed to the output through a silent gain', async () => {
    const { startListening } = await loadListener()

    const listener = await startListening(() => {})

    // made[0] is the shared playback context, made[1] the microphone context.
    expect(made).toHaveLength(2)
    const mic = made[1]!
    expect(mic.state).toBe('running')
    const sink = mic.analyser!.targets[0] as FakeGain
    expect(sink.gain.value).toBe(0)
    expect(sink.targets).toEqual([mic.destination])
    listener.stop()
  })

  test('falls back to the shared context when the new one never starts', async () => {
    vi.useFakeTimers()
    plan.modes = ['run', 'stuck']
    const { RESUME_TIMEOUT_MS, startListening } = await loadListener()

    const pending = startListening(() => {})
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS + 10)
    const listener = await pending

    expect(made[1]!.closed).toBe(true)
    expect(made[0]!.analyser).not.toBeNull()
    listener.stop()
    expect(made[0]!.closed).toBe(false)
  })

  test('rejects and releases the microphone when no context starts', async () => {
    vi.useFakeTimers()
    plan.modes = ['stuck', 'stuck']
    const { MicError, RESUME_TIMEOUT_MS, startListening } = await loadListener()

    const pending = startListening(() => {})
    const settled = pending.catch((err: unknown) => err)
    await vi.advanceTimersByTimeAsync(RESUME_TIMEOUT_MS * 2 + 10)

    expect(await settled).toBeInstanceOf(MicError)
    expect(track.stop).toHaveBeenCalled()
  })

  test('stop closes the microphone context and ends the stream', async () => {
    const { startListening } = await loadListener()

    const listener = await startListening(() => {})
    listener.stop()

    expect(made[1]!.closed).toBe(true)
    expect(made[0]!.closed).toBe(false)
    expect(track.stop).toHaveBeenCalled()
  })

  test('hears a quiet phone-level note that the old 0.01 gate dropped', async () => {
    vi.useFakeTimers()
    const { startListening } = await loadListener()
    const readings: Array<number | null> = []
    // A sine of amplitude 0.008 has an RMS of about 0.0057.
    signal.amplitude = 0.008

    const listener = await startListening((r) => readings.push(r ? r.freq : null))
    await vi.advanceTimersByTimeAsync(100)
    listener.stop()

    const heard = readings.filter((f): f is number => f !== null)
    expect(heard.length).toBeGreaterThan(0)
    expect(heard[0]!).toBeCloseTo(110, 0)
  })

  test('reports silence below the gate as null', async () => {
    vi.useFakeTimers()
    const { startListening } = await loadListener()
    const readings: unknown[] = []
    signal.amplitude = 0.001

    const listener = await startListening((r) => readings.push(r))
    await vi.advanceTimersByTimeAsync(100)
    listener.stop()

    expect(readings.length).toBeGreaterThan(0)
    expect(readings.every((r) => r === null)).toBe(true)
  })
})
