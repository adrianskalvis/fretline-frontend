import { useEffect, useMemo, useRef, useState } from 'react'
import { isTypingTarget, useHotkeys } from '../../../app/keys'
import { Staff, type NoteTone } from '../../../components/Staff/Staff'
import { click, getAudioContext, playNote } from '../../../lib/audio/synth'
import type { RhythmCard } from '../../../lib/learn/cards'
import { TAP_TOLERANCE_S, scoreTaps, type TapScore } from '../../../lib/learn/check'
import { onsetIndexes, startQuarters } from '../../../lib/learn/notation'
import { BPM_STEP, DEFAULT_BPM, clampBpm, rhythmPlan, secondsPerQuarter } from '../../../lib/learn/rhythm'
import { Feedback, useAnswer, type DrillProps } from '../parts'

type Run = 'idle' | 'running' | 'done'

const LEAD_IN_S = 0.2
const TAIL_S = 0.5
const PATTERN_MIDI = 59

/** Seconds between a scheduled sound and the moment it leaves the speaker. */
function outputDelay(ctx: AudioContext): number {
  return ctx.outputLatency || ctx.baseLatency || 0
}

function scoreText(score: TapScore): string {
  const hit = score.errors.filter((e): e is number => e !== null)
  const mean = hit.length > 0 ? Math.round((hit.reduce((a, b) => a + b, 0) / hit.length) * 1000) : 0
  const lean = hit.length === 0 ? '' : mean === 0 ? ', on the beat' : `, ${Math.abs(mean)} ms ${mean > 0 ? 'late' : 'early'} on average`
  const extra = score.extras > 0 ? ` ${score.extras} extra ${score.extras === 1 ? 'tap' : 'taps'}.` : ''
  return `${score.hits} of ${score.hits + score.misses} notes in time (within ${TAP_TOLERANCE_S * 1000} ms)${lean}.${extra}`
}

/** Tap a written rhythm against the metronome. One count-in measure, then the pattern. */
export function RhythmDrill(props: DrillProps<RhythmCard>) {
  const { card, settings, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone, false)
  const [bpm, setBpm] = useState(DEFAULT_BPM)
  const [run, setRun] = useState<Run>('idle')
  const [current, setCurrent] = useState<number | null>(null)
  const [score, setScore] = useState<TapScore | null>(null)
  const [audioError, setAudioError] = useState('')
  const startRef = useRef(0)
  const tapsRef = useRef<number[]>([])
  const plan = useMemo(() => rhythmPlan(card.notes, card.time), [card])
  const starts = useMemo(() => startQuarters(card.notes), [card])
  const onsets = useMemo(() => onsetIndexes(card.notes), [card])

  const schedule = (withNotes: boolean): AudioContext | null => {
    try {
      const ctx = getAudioContext()
      const spq = secondsPerQuarter(bpm)
      const t0 = ctx.currentTime + LEAD_IN_S
      plan.clicks.forEach((c) => click(c.accent, t0 + c.at * spq))
      if (withNotes) plan.onsets.forEach((q) => playNote(PATTERN_MIDI, { when: t0 + q * spq, duration: 0.4, a4: settings.a4 }))
      startRef.current = t0
      return ctx
    } catch {
      setAudioError('This browser cannot play the metronome, so this drill cannot run here.')
      return null
    }
  }

  const start = () => {
    if (run === 'running') return
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (!schedule(false)) return
    tapsRef.current = []
    setScore(null)
    setRun('running')
  }

  const tap = () => {
    if (run !== 'running') return
    const ctx = getAudioContext()
    // The player taps to what is heard, which lags the audio clock by the output delay.
    tapsRef.current = [...tapsRef.current, ctx.currentTime - outputDelay(ctx)]
  }

  // While running: move the marker along the notes, then score the taps at the end.
  useEffect(() => {
    if (run !== 'running') return
    const ctx = getAudioContext()
    const spq = secondsPerQuarter(bpm)
    const timer = setInterval(() => {
      const q = (ctx.currentTime - outputDelay(ctx) - startRef.current) / spq - plan.countIn
      if (q >= plan.length - plan.countIn + TAIL_S / spq) {
        const result = scoreTaps(plan.onsets.map((o) => startRef.current + o * spq), tapsRef.current)
        setScore(result)
        setCurrent(null)
        setRun('done')
        return answer(result.passed, result.passed ? 'good' : 'wrong', false)
      }
      const index = starts.reduce((last, s, i) => (s <= q ? i : last), -1)
      setCurrent(q < 0 || index < 0 ? null : index)
    }, 40)
    return () => clearInterval(timer)
  }, [run, bpm, plan, starts, answer])

  // Space is read here, not through useHotkeys, because key repeat must not count as taps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      e.preventDefault()
      if (e.repeat) return
      if (run === 'idle') start()
      else if (run === 'running') tap()
      else finish()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const tempo = (by: number) => run === 'idle' && setBpm((b) => clampBpm(b + by))
  useHotkeys({ escape: onExit, up: () => tempo(BPM_STEP), down: () => tempo(-BPM_STEP) })

  const tones: Record<number, NoteTone> = score
    ? Object.fromEntries(onsets.map((noteIndex, i) => [noteIndex, score.errors[i] === null ? 'wrong' : 'correct']))
    : {}

  return (
    <div className="learn-drill">
      <p className="learn-prompt">Tap this rhythm: {card.title}</p>
      <Feedback phase={phase} onNext={finish}>
        <span>{score ? scoreText(score) : ''}</span>
        <button type="button" className="btn btn-sm" onClick={() => schedule(true)}>
          Hear it
        </button>
      </Feedback>
      <Staff notes={card.notes} timeSignature={card.time} highlight={current ?? undefined} tones={tones} label={`Rhythm in ${card.time}`} />
      {audioError && <p className="notice notice-error">{audioError}</p>}
      {run === 'idle' && (
        <div className="row learn-actions">
          <button type="button" className="btn" onClick={() => tempo(-BPM_STEP)} aria-label="Slower">
            Slower <span className="hint">S</span>
          </button>
          <span className="learn-tempo">{bpm} bpm</span>
          <button type="button" className="btn" onClick={() => tempo(BPM_STEP)} aria-label="Faster">
            Faster <span className="hint">W</span>
          </button>
          <button type="button" className="btn" onClick={() => schedule(true)}>
            Hear it
          </button>
          <button type="button" className="btn btn-primary" onClick={start}>
            Start <span className="hint">Space</span>
          </button>
        </div>
      )}
      {run === 'running' && (
        <button type="button" className="btn btn-lg learn-tap" onPointerDown={tap}>
          {current === null ? 'Count in… then tap' : 'Tap'} <span className="hint">Space</span>
        </button>
      )}
    </div>
  )
}
