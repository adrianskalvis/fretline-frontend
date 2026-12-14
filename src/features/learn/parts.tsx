import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import type { DrillType } from '../../lib/learn/cards'
import type { Grade } from '../../lib/srs/leitner'
import type { AppSettings } from '../../lib/storage/hooks'
import type { Mic } from './useMic'

/** What a drill reports for one card. */
export interface DrillResult {
  correct: boolean
  /** Milliseconds from the card appearing to the answer. 0 when time is not judged. */
  ms: number
  /** Set when the drill grades by its own rule (melody, rhythm, chords). */
  grade?: Grade
}

/** Props every drill view receives. A view is mounted once per card showing. */
export interface DrillProps<C> {
  card: C
  drill: DrillType
  settings: AppSettings
  mic: Mic
  /** Fret window of the fretboard. */
  frets: readonly [number, number]
  onDone: (result: DrillResult) => void
  /** Esc: the runner asks before it leaves. */
  onExit: () => void
}

export type Phase = 'ask' | 'right' | 'wrong'

/** After a correct answer the next card comes by itself after this pause. */
const AUTO_NEXT_MS = 900

/**
 * Answer state of one card: takes the first answer, measures the time,
 * moves on after a correct answer and waits for Space after a wrong one.
 * autoNext false keeps a correct result on screen until Space (drills that show a score).
 */
export function useAnswer(onDone: (r: DrillResult) => void, autoNext = true) {
  const startRef = useRef(performance.now())
  const resultRef = useRef<DrillResult | null>(null)
  const sentRef = useRef(false)
  const [phase, setPhase] = useState<Phase>('ask')
  // A ref keeps the auto-next timer running when the parent passes a new callback.
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone

  const answer = useCallback((correct: boolean, grade?: Grade, timed = true) => {
    if (resultRef.current) return
    const ms = timed ? performance.now() - startRef.current : 0
    resultRef.current = grade ? { correct, ms, grade } : { correct, ms }
    setPhase(correct ? 'right' : 'wrong')
  }, [])

  const finish = useCallback(() => {
    if (!resultRef.current || sentRef.current) return
    sentRef.current = true
    onDoneRef.current(resultRef.current)
  }, [])

  useEffect(() => {
    if (phase !== 'right' || !autoNext) return
    const timer = setTimeout(finish, AUTO_NEXT_MS)
    return () => clearTimeout(timer)
  }, [phase, finish, autoNext])

  return { phase, answer, finish }
}

/** Shown under a drill after the answer: green for correct, the right answer for wrong. */
export function Feedback(props: { phase: Phase; children?: ReactNode; onNext: () => void }) {
  if (props.phase === 'ask') return null
  const right = props.phase === 'right'
  return (
    <div className={`learn-feedback ${right ? 'is-right' : 'is-wrong'}`} role="status">
      <div className="learn-feedback-text">
        <strong>{right ? 'Correct' : 'Not yet'}</strong>
        {props.children}
      </div>
      <button type="button" className={`btn ${right ? 'btn-accent' : 'btn-primary'}`} onClick={props.onNext}>
        Next <span className="hint">Space</span>
      </button>
    </div>
  )
}

export function ProgressBar(props: { value: number; max: number; label?: string }) {
  const ratio = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0
  return (
    <div
      className="learn-bar"
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={props.max}
      aria-valuenow={props.value}
    >
      <div className={`learn-bar-fill${ratio >= 0.8 ? ' is-full' : ''}`} style={{ width: `${ratio * 100}%` }} />
    </div>
  )
}

/** Asks before leaving a running session. Esc stays, Space leaves. */
export function ConfirmLeave(props: { text: string; onStay: () => void; onLeave: () => void }) {
  useHotkeys({ escape: props.onStay, toggle: props.onLeave })
  return (
    <div className="overlay" onClick={props.onStay}>
      <div className="dialog" role="alertdialog" aria-label="Leave" onClick={(e) => e.stopPropagation()}>
        <h2 className="dialog-title">Leave now?</h2>
        <p className="muted">{props.text}</p>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={props.onStay}>
            Stay <span className="hint">Esc</span>
          </button>
          <button type="button" className="btn" onClick={props.onLeave}>
            Leave <span className="hint">Space</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/** Microphone state line with the switch. Tapping works in every drill, so off is a normal state. */
export function MicBar({ mic }: { mic: Mic }) {
  const on = mic.status === 'on'
  const text =
    mic.status === 'on'
      ? 'Microphone on. Play the note.'
      : mic.status === 'starting'
        ? 'Starting the microphone…'
        : mic.status === 'error'
          ? `${mic.error} You can answer by tapping.`
          : 'Microphone off. Answer by tapping.'
  return (
    <div className={`learn-mic${mic.status === 'error' ? ' is-error' : ''}`}>
      <span className={`learn-mic-dot${on ? ' is-on' : ''}`} aria-hidden="true" />
      <span className="small">{text}</span>
      <button type="button" className="btn btn-sm" onClick={on ? mic.stop : mic.start} disabled={mic.status === 'starting'}>
        {on ? 'Turn off' : 'Turn on'}
      </button>
    </div>
  )
}

/** Fisher-Yates shuffle into a new array. */
export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = out[i]!
    out[i] = out[j]!
    out[j] = tmp
  }
  return out
}
