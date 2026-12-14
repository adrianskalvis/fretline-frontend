import { useState, type FormEvent } from 'react'
import { noteLabel } from '../../lib/music/notes'
import { stringNumber, TUNING_RANGE, type Tuning } from '../../lib/music/tunings'
import {
  buildCustomTuning,
  DRAFT_ERROR_TEXT,
  MAX_TUNING_NAME,
  stepStringNote,
  validateDraft,
  type TuningDraftError,
} from '../../lib/tuner/customTuning'

export interface TuningEditorProps {
  /** Starting values. For a new tuning this is a copy of the current one with a fresh id. */
  draft: Tuning
  /** True when the draft is already saved, so it can be deleted. */
  existing: boolean
  preferFlats: boolean
  onSave(tuning: Tuning): void
  onDelete(id: string): void
  onCancel(): void
  /** Plays a string's note so the change can be heard. */
  onPreview(midi: number): void
}

interface StepperProps {
  index: number
  midi: number
  preferFlats: boolean
  onStep(index: number, delta: number): void
}

function StringStepper({ index, midi, preferFlats, onStep }: StepperProps) {
  const label = noteLabel(midi, preferFlats)
  const n = stringNumber(index)
  return (
    <div className="tuner-stepper">
      <span className="tuner-stepper-label">String {n}</span>
      <button
        type="button"
        className="btn btn-icon"
        aria-label={`String ${n} down a semitone`}
        disabled={midi <= TUNING_RANGE.min}
        onClick={() => onStep(index, -1)}
      >
        −
      </button>
      <output className="tuner-stepper-value" aria-live="polite">
        {label}
      </output>
      <button
        type="button"
        className="btn btn-icon"
        aria-label={`String ${n} up a semitone`}
        disabled={midi >= TUNING_RANGE.max}
        onClick={() => onStep(index, 1)}
      >
        +
      </button>
    </div>
  )
}

/** Name plus one semitone stepper per string. Saves a Tuning with custom: true. */
export function TuningEditor(props: TuningEditorProps) {
  const { draft, existing, preferFlats, onSave, onDelete, onCancel, onPreview } = props
  const [name, setName] = useState(existing ? draft.name : '')
  const [notes, setNotes] = useState<readonly number[]>(draft.notes)
  const [error, setError] = useState<TuningDraftError | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const step = (index: number, delta: number) => {
    const next = stepStringNote(notes, index, delta)
    setNotes(next)
    const midi = next[index]
    if (midi !== undefined && midi !== notes[index]) onPreview(midi)
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    const problem = validateDraft(name, notes)
    setError(problem)
    if (problem === null) onSave(buildCustomTuning(draft.id, name, notes))
  }

  return (
    <form className="stack" onSubmit={save} noValidate>
      <h2 className="dialog-title">{existing ? 'Edit tuning' : 'New tuning'}</h2>
      <label className="field">
        <span className="field-label">Name</span>
        <input
          className="input"
          type="text"
          value={name}
          maxLength={MAX_TUNING_NAME}
          placeholder="Open C"
          autoComplete="off"
          onChange={(e) => setName(e.currentTarget.value)}
        />
      </label>
      <div className="tuner-steppers">
        {notes.map((midi, index) => (
          <StringStepper key={index} index={index} midi={midi} preferFlats={preferFlats} onStep={step} />
        ))}
      </div>
      {error && (
        <div className="notice notice-error" role="alert">
          {DRAFT_ERROR_TEXT[error]}
        </div>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary">
          Save
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Back
        </button>
        <span className="tuner-grow" />
        {existing && !confirmDelete && (
          <button type="button" className="btn" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        )}
        {existing && confirmDelete && (
          <button type="button" className="btn tuner-danger" onClick={() => onDelete(draft.id)}>
            Delete for good
          </button>
        )}
      </div>
    </form>
  )
}
