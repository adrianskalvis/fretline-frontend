import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MicError, startListening, type Listener, type PitchReading } from '../../lib/audio/listener'
import { feedMatcher, initialMatcher, type MatchEvent } from '../../lib/learn/check'

export type MicStatus = 'off' | 'starting' | 'on' | 'error'

type FrameHandler = (frame: PitchReading | null) => void

export interface Mic {
  status: MicStatus
  /** User facing reason when status is "error". */
  error: string
  start: () => void
  stop: () => void
  /** Calls fn about 30 times per second while the microphone is on. Returns the unsubscribe function. */
  subscribe: (fn: FrameHandler) => () => void
}

/**
 * One microphone for a whole session, so the browser asks for permission once
 * and the stream stays open between cards. Stops when the owner unmounts.
 */
export function useMic(autoStart: boolean): Mic {
  const [status, setStatus] = useState<MicStatus>('off')
  const [error, setError] = useState('')
  const listenerRef = useRef<Listener | null>(null)
  const handlersRef = useRef(new Set<FrameHandler>())
  const aliveRef = useRef(true)
  const busyRef = useRef(false)

  const stop = useCallback(() => {
    listenerRef.current?.stop()
    listenerRef.current = null
    setStatus('off')
  }, [])

  const start = useCallback(() => {
    if (busyRef.current || listenerRef.current) return
    busyRef.current = true
    setStatus('starting')
    setError('')
    startListening((frame) => handlersRef.current.forEach((fn) => fn(frame)))
      .then((listener) => {
        // The owner may have unmounted while the permission prompt was open.
        if (!aliveRef.current) return listener.stop()
        listenerRef.current = listener
        setStatus('on')
      })
      .catch((err: unknown) => {
        if (!aliveRef.current) return
        setError(err instanceof MicError ? err.message : 'The microphone could not start.')
        setStatus('error')
      })
      .finally(() => {
        busyRef.current = false
      })
  }, [])

  useEffect(() => {
    aliveRef.current = true
    if (autoStart) start()
    return () => {
      aliveRef.current = false
      listenerRef.current?.stop()
      listenerRef.current = null
    }
  }, [autoStart, start])

  const subscribe = useCallback((fn: FrameHandler) => {
    handlersRef.current.add(fn)
    return () => {
      handlersRef.current.delete(fn)
    }
  }, [])

  return useMemo(() => ({ status, error, start, stop, subscribe }), [status, error, start, stop, subscribe])
}

/**
 * Listens for one target note. Calls onEvent for a match, a wrong note or a hint.
 * The matcher restarts when the target or resetKey changes. Returns the note heard right now.
 */
export function useMicMatch(
  mic: Mic,
  targetMidi: number | null,
  a4: number,
  onEvent: (event: MatchEvent, heardMidi: number) => void,
  resetKey: unknown = targetMidi,
): number | null {
  const [heard, setHeard] = useState<number | null>(null)
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

  useEffect(() => {
    if (targetMidi === null || mic.status !== 'on') return
    let state = initialMatcher()
    return mic.subscribe((frame) => {
      const step = feedMatcher(state, frame ? { freq: frame.freq, rms: frame.rms, t: frame.t } : null, targetMidi, a4)
      state = step.state
      setHeard(step.heard)
      if (step.event && step.heard !== null) onEventRef.current(step.event, step.heard)
    })
  }, [mic, targetMidi, a4, resetKey])

  return mic.status === 'on' ? heard : null
}
