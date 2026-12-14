import { useCallback, useEffect, useRef, useState } from 'react'
import { startMetronome, type Metronome } from '../../lib/audio/metronome'

export interface MetronomeHandle {
  running: boolean
  /** Beat that just sounded, 0 is the accented one. Null while stopped. */
  beat: number | null
  error: string | null
  toggle(): void
  stop(): void
}

/** Owns one metronome. Changing bpm or beats while it runs takes effect on the next click. */
export function useMetronome(bpm: number, beatsPerBar: number): MetronomeHandle {
  const [running, setRunning] = useState(false)
  const [beat, setBeat] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<Metronome | null>(null)
  const settings = useRef({ bpm, beatsPerBar })
  settings.current = { bpm, beatsPerBar }

  const stop = useCallback(() => {
    ref.current?.stop()
    ref.current = null
    setRunning(false)
    setBeat(null)
  }, [])

  const toggle = useCallback(() => {
    if (ref.current) return stop()
    try {
      ref.current = startMetronome(settings.current, setBeat)
      setError(null)
      setRunning(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The metronome could not start.')
    }
  }, [stop])

  useEffect(() => {
    ref.current?.update({ bpm, beatsPerBar })
  }, [bpm, beatsPerBar])

  // Leaving the song stops the clicks.
  useEffect(() => stop, [stop])

  return { running, beat, error, toggle, stop }
}
