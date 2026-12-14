import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from 'react'
import { useHotkeys } from '../../app/keys'
import { PRESET_TUNINGS, tuningLabel, type Tuning } from '../../lib/music/tunings'
import { newCustomId } from '../../lib/tuner/customTuning'
import { TuningEditor } from './TuningEditor'
import './picker.css'

export interface TuningPickerProps {
  current: Tuning
  custom: readonly Tuning[]
  preferFlats: boolean
  onSelect(id: string): void
  onSave(tuning: Tuning): void
  onDelete(id: string): void
  onClose(): void
  onPreview(midi: number): void
}

interface RowProps {
  tuning: Tuning
  active: boolean
  preferFlats: boolean
  onSelect(id: string): void
  onEdit?(tuning: Tuning): void
}

function TuningRow({ tuning, active, preferFlats, onSelect, onEdit }: RowProps) {
  return (
    <div className="tuner-tuning-row">
      <button
        type="button"
        className={`list-item${active ? ' is-active' : ''}`}
        aria-pressed={active}
        onClick={() => onSelect(tuning.id)}
      >
        <span className="tuner-tuning-name">{tuning.name}</span>
        <span className="tuner-tuning-notes muted small">{tuningLabel(tuning, preferFlats)}</span>
      </button>
      {onEdit && (
        <button type="button" className="btn btn-sm tuner-tuning-edit" onClick={() => onEdit(tuning)}>
          Edit
        </button>
      )}
    </div>
  )
}

/** Dialog that lists preset and custom tunings and opens the custom editor. Esc closes it. */
export function TuningPicker(props: TuningPickerProps) {
  const { current, custom, preferFlats, onSelect, onSave, onDelete, onClose, onPreview } = props
  const [editing, setEditing] = useState<{ draft: Tuning; existing: boolean } | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  // Mounted last, so this map takes the keys: Esc closes, Q, E and Space do nothing while open.
  useHotkeys({ escape: onClose })

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  const startNew = () =>
    setEditing({ draft: { ...current, id: newCustomId(Date.now()), custom: true }, existing: false })

  const closeOnBackdrop = (e: ReactMouseEvent) => {
    if (e.target === e.currentTarget) onClose()
  }

  const closeOnEscape = (e: ReactKeyboardEvent) => {
    // Esc inside the name field only blurs it in the global handler. Close here instead.
    if (e.key !== 'Escape') return
    e.stopPropagation()
    onClose()
  }

  return (
    <div className="overlay" onClick={closeOnBackdrop}>
      <div
        className="dialog tuner-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Tuning"
        tabIndex={-1}
        ref={dialogRef}
        onKeyDown={closeOnEscape}
      >
        {editing ? (
          <TuningEditor
            draft={editing.draft}
            existing={editing.existing}
            preferFlats={preferFlats}
            onPreview={onPreview}
            onCancel={() => setEditing(null)}
            onSave={(tuning) => {
              onSave(tuning)
              setEditing(null)
            }}
            onDelete={(id) => {
              onDelete(id)
              setEditing(null)
            }}
          />
        ) : (
          <>
            <div className="tuner-picker-head">
              <h2 className="dialog-title">Tuning</h2>
              <button type="button" className="btn btn-sm" onClick={onClose}>
                Close <kbd>Esc</kbd>
              </button>
            </div>
            <div className="list">
              {PRESET_TUNINGS.map((tuning) => (
                <TuningRow
                  key={tuning.id}
                  tuning={tuning}
                  active={tuning.id === current.id}
                  preferFlats={preferFlats}
                  onSelect={onSelect}
                />
              ))}
            </div>
            <h3 className="section-title tuner-picker-section">Custom</h3>
            {custom.length === 0 ? (
              <p className="muted small tuner-picker-empty">No custom tunings yet.</p>
            ) : (
              <div className="list">
                {custom.map((tuning) => (
                  <TuningRow
                    key={tuning.id}
                    tuning={tuning}
                    active={tuning.id === current.id}
                    preferFlats={preferFlats}
                    onSelect={onSelect}
                    onEdit={(t) => setEditing({ draft: t, existing: true })}
                  />
                ))}
              </div>
            )}
            <button type="button" className="btn" onClick={startNew}>
              New custom tuning
            </button>
          </>
        )}
      </div>
    </div>
  )
}
