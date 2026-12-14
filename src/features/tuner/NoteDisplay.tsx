import { noteName, octaveOf } from '../../lib/music/notes'
import { HINT_TEXT, tuneHint } from '../../lib/tuner/inTune'
import type { TunerStatus } from './useTuner'

export interface NoteDisplayProps {
  status: TunerStatus
  /** Note to show. Null when there is nothing to name yet. */
  midi: number | null
  /** Cents from that note. Null while nothing is heard. */
  cents: number | null
  freq: number | null
  locked: boolean
  preferFlats: boolean
}

function formatCents(cents: number): string {
  const rounded = Math.round(cents)
  if (rounded === 0) return '0 cents'
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} cents`
}

function idleText(status: TunerStatus): string {
  if (status === 'starting') return 'Waiting for the microphone'
  if (status === 'listening') return 'Listening. Play one string.'
  return 'Press Start, then play one string.'
}

/** Big note name with octave, cents readout and the tune up / down / in tune line. */
export function NoteDisplay({ status, midi, cents, freq, locked, preferFlats }: NoteDisplayProps) {
  const heard = cents !== null
  const hint = heard ? tuneHint(cents) : null
  const state = !heard ? ' is-idle' : hint === 'ok' ? ' is-in-tune' : ''
  return (
    <div className={`tuner-note${state}`}>
      <div className="tuner-note-name" aria-live="off">
        {midi === null ? (
          <span className="tuner-note-blank">–</span>
        ) : (
          <>
            {noteName(midi, preferFlats)}
            <sub>{octaveOf(midi)}</sub>
          </>
        )}
      </div>
      <div className="tuner-readout">
        {heard ? formatCents(cents) : ' '}
        {heard && freq !== null && <span className="tuner-hz muted">{freq.toFixed(1)} Hz</span>}
      </div>
      <div className={`tuner-hint${locked ? ' is-locked' : ''}`} role="status">
        {hint ? HINT_TEXT[hint] : idleText(status)}
      </div>
    </div>
  )
}
