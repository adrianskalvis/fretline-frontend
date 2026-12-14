import { useCallback, useEffect, useMemo, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import type { Route } from '../../app/router'
import { playNote } from '../../lib/audio/synth'
import { DEFAULT_A4, MAX_A4, MIN_A4 } from '../../lib/music/notes'
import { findTuning, tuningLabel, type Tuning } from '../../lib/music/tunings'
import { put, remove } from '../../lib/storage/db'
import { useCollection, useSettings } from '../../lib/storage/hooks'
import { clampA4, FALLBACK_TUNING_ID, readCustomTunings, STRING_COUNT } from '../../lib/tuner/customTuning'
import type { TunerMode } from '../../lib/tuner/engine'
import { isInTune } from '../../lib/tuner/inTune'
import { stepString } from '../../lib/tuner/strings'
import { Headstock } from './Headstock'
import { Meter } from './Meter'
import { MicErrorScreen } from './MicErrorScreen'
import { NoteDisplay } from './NoteDisplay'
import { TuningPicker } from './TuningPicker'
import { useTuner } from './useTuner'
import './tuner.css'

/** The microphone is ignored this long after a reference tone starts, so the tone cannot tune a string. */
const REFERENCE_TONE_MS = 2000
const NO_CHECKS: readonly boolean[] = Array.from({ length: STRING_COUNT }, () => false)

const MODES: readonly { id: TunerMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'manual', label: 'Manual' },
  { id: 'chromatic', label: 'Chromatic' },
]

function A4Control({ a4, onChange }: { a4: number; onChange(next: number): void }) {
  return (
    <div className="tuner-a4">
      <span className="tuner-a4-label">A4 reference</span>
      <button
        type="button"
        className="btn btn-icon"
        aria-label="Lower A4 by 1 Hz"
        disabled={a4 <= MIN_A4}
        onClick={() => onChange(a4 - 1)}
      >
        −
      </button>
      <output className="tuner-a4-value">{a4} Hz</output>
      <button
        type="button"
        className="btn btn-icon"
        aria-label="Raise A4 by 1 Hz"
        disabled={a4 >= MAX_A4}
        onClick={() => onChange(a4 + 1)}
      >
        +
      </button>
      {a4 !== DEFAULT_A4 && (
        <button type="button" className="btn btn-sm" onClick={() => onChange(DEFAULT_A4)}>
          Back to {DEFAULT_A4}
        </button>
      )}
    </div>
  )
}

export function TunerPage(_props: { route: Route }) {
  const [settings, setSettings] = useSettings()
  const records = useCollection<Tuning>('tunings')
  const custom = useMemo(() => readCustomTunings(records), [records])
  const tuning = findTuning(settings.tuningId, custom)
  const a4 = clampA4(settings.a4)
  const preferFlats = settings.preferFlats

  const [mode, setMode] = useState<TunerMode>('auto')
  const [manualIndex, setManualIndex] = useState(0)
  const [tuned, setTuned] = useState<readonly boolean[]>(NO_CHECKS)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [toneError, setToneError] = useState<string | null>(null)

  const markTuned = useCallback((index: number) => {
    setTuned((prev) => (prev[index] ? prev : prev.map((done, i) => done || i === index)))
  }, [])

  const tuner = useTuner({ notes: tuning.notes, a4, mode, manualIndex }, markTuned)
  const { view, status } = tuner
  const resetReading = tuner.reset

  // A different tuning or reference pitch makes the old checks wrong.
  const tuningKey = `${tuning.id}:${tuning.notes.join(',')}:${a4}`
  useEffect(() => {
    setTuned(NO_CHECKS)
    resetReading()
  }, [tuningKey, resetReading])

  const playReference = (midi: number) => {
    try {
      playNote(midi, { a4, duration: REFERENCE_TONE_MS / 1000 })
      tuner.mute(REFERENCE_TONE_MS)
      setToneError(null)
    } catch (err) {
      setToneError(err instanceof Error ? err.message : 'The reference tone could not play.')
    }
  }

  const lockString = (index: number) => {
    setMode('manual')
    setManualIndex(index)
  }

  const pickString = (index: number) => {
    const midi = tuning.notes[index]
    if (midi === undefined) return
    lockString(index)
    playReference(midi)
  }

  const activeIndex = mode === 'manual' ? manualIndex : mode === 'auto' ? view.stringIndex : null
  const moveString = (delta: number) =>
    lockString(stepString(activeIndex ?? (delta > 0 ? -1 : 0), delta, tuning.notes.length))

  useHotkeys({ toggle: tuner.toggle, prev: () => moveString(-1), next: () => moveString(1) })

  const saveTuning = (next: Tuning) => {
    put('tunings', next.id, next)
    setSettings({ tuningId: next.id })
  }

  const deleteTuning = (id: string) => {
    remove('tunings', id)
    if (settings.tuningId === id) setSettings({ tuningId: FALLBACK_TUNING_ID })
  }

  const selectTuning = (id: string) => {
    setSettings({ tuningId: id })
    setPickerOpen(false)
  }

  const displayMidi = view.targetMidi ?? (mode === 'manual' ? (tuning.notes[manualIndex] ?? null) : null)
  const inTune = view.cents !== null && isInTune(view.cents)
  const allTuned = mode !== 'chromatic' && tuned.every(Boolean)
  const anyTuned = tuned.some(Boolean)
  const running = status === 'listening' || status === 'starting'

  return (
    <div className="page tuner">
      <div className="page-head">
        <h1 className="page-title">Tuner</h1>
        <button type="button" className="btn tuner-tuning-btn" onClick={() => setPickerOpen(true)}>
          <span>{tuning.name}</span>
          <span className="muted small">{tuningLabel(tuning, preferFlats)}</span>
        </button>
      </div>

      {status === 'error' && tuner.error ? (
        <MicErrorScreen code={tuner.error} onRetry={tuner.start} />
      ) : (
        <>
          <div className="tuner-modes">
            <div className="segmented" role="group" aria-label="Mode">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={mode === m.id ? 'is-active' : ''}
                  aria-pressed={mode === m.id}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`tuner-stage${mode === 'chromatic' ? ' is-chromatic' : ''}`}>
            <div className="tuner-main">
              <NoteDisplay
                status={status}
                midi={displayMidi}
                cents={view.cents}
                freq={view.freq}
                locked={view.lock.locked}
                preferFlats={preferFlats}
              />
              <Meter needle={view.needle} inTune={inTune} />
            </div>
            {mode !== 'chromatic' && (
              <Headstock
                notes={tuning.notes}
                tuned={tuned}
                activeIndex={activeIndex}
                preferFlats={preferFlats}
                onPick={pickString}
              />
            )}
          </div>

          {allTuned && (
            <div className="tuner-all-tuned" role="status">
              All tuned
            </div>
          )}
          {toneError && (
            <div className="notice notice-error" role="alert">
              {toneError}
            </div>
          )}

          <div className="tuner-actions">
            <button
              type="button"
              className={`btn btn-lg tuner-start${running ? '' : ' btn-primary'}`}
              disabled={status === 'starting'}
              onClick={tuner.toggle}
            >
              {status === 'starting' ? 'Starting' : running ? 'Stop' : 'Start'}
              <kbd>Space</kbd>
            </button>
            {mode !== 'chromatic' && (
              <button type="button" className="btn btn-lg" disabled={!anyTuned} onClick={() => setTuned(NO_CHECKS)}>
                Reset
              </button>
            )}
          </div>
          <p className="tuner-keys muted small">
            <span className="tuner-keys-only">
              <kbd>Q</kbd> <kbd>E</kbd> previous or next string.{' '}
            </span>
            Tap a string to hear its note.
          </p>

          <details className="tuner-more">
            <summary>More</summary>
            <A4Control a4={a4} onChange={(next) => setSettings({ a4: clampA4(next) })} />
          </details>
        </>
      )}

      {pickerOpen && (
        <TuningPicker
          current={tuning}
          custom={custom}
          preferFlats={preferFlats}
          onSelect={selectTuning}
          onSave={saveTuning}
          onDelete={deleteTuning}
          onClose={() => setPickerOpen(false)}
          onPreview={playReference}
        />
      )}
    </div>
  )
}
