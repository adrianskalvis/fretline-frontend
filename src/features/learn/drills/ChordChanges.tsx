import { useEffect, useState } from 'react'
import { useHotkeys } from '../../../app/keys'
import { ChordDiagram } from '../../../components/ChordDiagram/ChordDiagram'
import { prettyName } from '../../../lib/learn/cards'
import { bestChordChange, chordPairKey, type Progress } from '../../../lib/learn/progress'
import { saveChordChange } from '../../../lib/learn/store'
import type { AppSettings } from '../../../lib/storage/hooks'
import { shapesFor } from './chordShapes'

const SECONDS = 60

type Run = 'pick' | 'running' | 'count' | 'saved'

interface Props {
  chords: readonly string[]
  progress: Progress
  settings: AppSettings
  onExit: () => void
}

function ChordPicker(props: { label: string; chords: readonly string[]; value: string; other: string; onPick: (c: string) => void }) {
  return (
    <div>
      <div className="section-title">{props.label}</div>
      <div className="chips">
        {props.chords.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${c === props.value ? ' is-active' : ''}`}
            disabled={c === props.other}
            onClick={() => props.onPick(c)}
          >
            {prettyName(c)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Two chords alternate for 60 seconds. The player counts clean changes and logs the number. */
export function ChordChanges({ chords, progress, settings, onExit }: Props) {
  const [a, setA] = useState(chords[0] ?? '')
  const [b, setB] = useState(chords[1] ?? '')
  const [run, setRun] = useState<Run>('pick')
  const [left, setLeft] = useState(SECONDS)
  const [count, setCount] = useState(0)
  const best = bestChordChange(progress, a, b)
  const last = (progress.chordChanges[chordPairKey(a, b)] ?? []).slice(-5)

  // Counts down against the clock, so a throttled background tab still ends on time.
  useEffect(() => {
    if (run !== 'running') return
    const end = Date.now() + SECONDS * 1000
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setLeft(remaining)
      if (remaining === 0) setRun('count')
    }, 200)
    return () => clearInterval(timer)
  }, [run])

  const start = () => {
    setCount(0)
    setLeft(SECONDS)
    setRun('running')
  }
  const save = () => {
    saveChordChange(a, b, count, Date.now())
    setRun('saved')
  }
  const bump = (by: number) => setCount((c) => Math.max(0, c + by))
  const space = run === 'pick' || run === 'saved' ? start : run === 'running' ? () => bump(1) : save

  useHotkeys({
    escape: onExit,
    toggle: space,
    up: run === 'count' ? () => bump(1) : undefined,
    down: run === 'count' ? () => bump(-1) : undefined,
  })

  if (chords.length < 2) return <p className="notice">This drill needs at least two chords.</p>

  return (
    <div className="learn-drill">
      <p className="learn-prompt">Change between two chords for 60 seconds. Count each clean change.</p>
      {(run === 'pick' || run === 'saved') && (
        <>
          <ChordPicker label="First chord" chords={chords} value={a} other={b} onPick={setA} />
          <ChordPicker label="Second chord" chords={chords} value={b} other={a} onPick={setB} />
        </>
      )}
      <div className="learn-pair">
        {[a, b].map((name) => {
          const shape = shapesFor(name)[0]
          return shape ? <ChordDiagram key={name} name={name} shape={shape} size="md" lowStringBottom={settings.lowStringBottom} /> : null
        })}
      </div>
      {run === 'running' && (
        <>
          <div className="learn-clock" role="timer" aria-live="off">
            {left} s
          </div>
          <button type="button" className="btn btn-lg learn-tap" onPointerDown={() => bump(1)}>
            {count} changes: tap to add one <span className="hint">Space</span>
          </button>
          <p className="muted small">Counting in your head works too. You can correct the number after the bell.</p>
        </>
      )}
      {run === 'count' && (
        <div className="row learn-actions">
          <span className="learn-tempo">Time is up. Changes: {count}</span>
          <button type="button" className="btn" onClick={() => bump(-1)} aria-label="One less">
            − <span className="hint">S</span>
          </button>
          <button type="button" className="btn" onClick={() => bump(1)} aria-label="One more">
            + <span className="hint">W</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={save}>
            Log it <span className="hint">Space</span>
          </button>
        </div>
      )}
      {(run === 'pick' || run === 'saved') && (
        <div className="row learn-actions">
          {run === 'saved' && <span className="badge badge-accent">Logged: {count}</span>}
          <button type="button" className="btn btn-primary" onClick={start}>
            {run === 'saved' ? 'Again' : 'Start 60 seconds'} <span className="hint">Space</span>
          </button>
        </div>
      )}
      <p className="muted small">
        {prettyName(a)} and {prettyName(b)}: best {best}
        {last.length > 0 ? `. Last: ${last.map((e) => e.count).join(', ')}` : '. No log yet.'}
      </p>
    </div>
  )
}
