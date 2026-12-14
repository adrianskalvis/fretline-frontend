import { useCallback, useEffect, useRef, useState } from 'react'
import {
  holdWakeLock,
  MicError,
  startListening,
  type Listener,
  type MicErrorCode,
  type PitchReading,
} from '../../lib/audio/listener'
import { INITIAL_TUNER_STATE, stepTuner, type TunerConfig, type TunerState } from '../../lib/tuner/engine'

export type TunerStatus = 'idle' | 'starting' | 'listening' | 'error'

/** A second toggle inside this window is dropped. Space on a focused button can fire both a key and a click. */
const TOGGLE_GUARD_MS = 300
/** Lowest and highest pitch the tuner accepts: below C2, above the 12th fret of the high string. */
const LISTEN_RANGE = { minFreq: 55, maxFreq: 1400 } as const

export interface TunerHandle {
  status: TunerStatus
  error: MicErrorCode | null
  view: TunerState
  start(): void
  stop(): void
  toggle(): void
  /** Ignores the microphone for `ms`. Used while a reference tone plays through the speaker. */
  mute(ms: number): void
  /** Clears the current reading and lock. */
  reset(): void
}

function errorCode(err: unknown): MicErrorCode {
  if (err instanceof MicError) return err.code
  // getAudioContext throws a plain Error when Web Audio is missing.
  return err instanceof Error && /not supported/i.test(err.message) ? 'unsupported' : 'unknown'
}

/**
 * Owns the microphone session. Each pitch frame runs through the pure engine in lib/tuner.
 * start() must run inside a click or key handler: iOS only opens audio on a user gesture.
 */
export function useTuner(cfg: TunerConfig, onTuned: (stringIndex: number) => void): TunerHandle {
  const [status, setStatus] = useState<TunerStatus>('idle')
  const [error, setError] = useState<MicErrorCode | null>(null)
  const [view, setView] = useState<TunerState>(INITIAL_TUNER_STATE)

  const cfgRef = useRef(cfg)
  cfgRef.current = cfg
  const onTunedRef = useRef(onTuned)
  onTunedRef.current = onTuned

  const engineRef = useRef<TunerState>(INITIAL_TUNER_STATE)
  const listenerRef = useRef<Listener | null>(null)
  const releaseLockRef = useRef<(() => void) | null>(null)
  const statusRef = useRef<TunerStatus>('idle')
  const sessionRef = useRef(0)
  const muteUntilRef = useRef(0)
  // -Infinity: the first toggle is never dropped, even within 300 ms of page load.
  const lastToggleRef = useRef(Number.NEGATIVE_INFINITY)

  const setStatusBoth = (next: TunerStatus) => {
    statusRef.current = next
    setStatus(next)
  }

  const onReading = useCallback((reading: PitchReading | null) => {
    const now = performance.now()
    const freq = reading && now >= muteUntilRef.current ? reading.freq : null
    const prev = engineRef.current
    const next = stepTuner(prev, freq, now, cfgRef.current)
    if (next === prev) return
    engineRef.current = next
    setView(next)
    if (next.tunedEvent !== null) onTunedRef.current(next.tunedEvent)
  }, [])

  const releaseAll = useCallback(() => {
    sessionRef.current += 1
    listenerRef.current?.stop()
    listenerRef.current = null
    releaseLockRef.current?.()
    releaseLockRef.current = null
  }, [])

  const reset = useCallback(() => {
    engineRef.current = INITIAL_TUNER_STATE
    setView(INITIAL_TUNER_STATE)
  }, [])

  const stop = useCallback(() => {
    releaseAll()
    reset()
    setStatusBoth('idle')
  }, [releaseAll, reset])

  const takeWakeLock = useCallback((session: number) => {
    void holdWakeLock().then((release) => {
      // The session ended while the lock was pending: give it back at once.
      if (sessionRef.current !== session) return release()
      releaseLockRef.current?.()
      releaseLockRef.current = release
    })
  }, [])

  const start = useCallback(() => {
    if (statusRef.current === 'starting' || statusRef.current === 'listening') return
    const session = sessionRef.current + 1
    sessionRef.current = session
    setError(null)
    setStatusBoth('starting')
    let pending: Promise<Listener>
    try {
      // Called synchronously so getUserMedia and AudioContext.resume stay inside the user gesture.
      pending = startListening(onReading, LISTEN_RANGE)
    } catch (err) {
      pending = Promise.reject(err)
    }
    pending.then(
      (listener) => {
        // Unmounted or stopped while the permission prompt was open: close the microphone.
        if (sessionRef.current !== session) return listener.stop()
        listenerRef.current = listener
        setStatusBoth('listening')
        takeWakeLock(session)
      },
      (err: unknown) => {
        if (sessionRef.current !== session) return
        setError(errorCode(err))
        setStatusBoth('error')
      },
    )
  }, [onReading, takeWakeLock])

  const toggle = useCallback(() => {
    const now = performance.now()
    if (now - lastToggleRef.current < TOGGLE_GUARD_MS) return
    lastToggleRef.current = now
    if (statusRef.current === 'listening' || statusRef.current === 'starting') stop()
    else start()
  }, [start, stop])

  const mute = useCallback((ms: number) => {
    muteUntilRef.current = performance.now() + ms
  }, [])

  // The browser drops the wake lock when the tab is hidden. Take it again on return.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && statusRef.current === 'listening') {
        takeWakeLock(sessionRef.current)
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [takeWakeLock])

  // Leaving the page closes the microphone and the wake lock.
  useEffect(() => releaseAll, [releaseAll])

  return { status, error, view, start, stop, toggle, mute, reset }
}
