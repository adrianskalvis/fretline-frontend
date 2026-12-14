import type { ReactNode } from 'react'
import { FONT_SIZES, MAX_CAPO, MAX_TRANSPOSE, MIN_TRANSPOSE, SCROLL_SPEEDS } from '../../lib/songs/display'

export interface ViewSettings {
  transpose: number
  capo: number
  simplify: boolean
  fontIndex: number
  speedIndex: number
}

interface Props {
  settings: ViewSettings
  /** Chord sheets get transpose, capo, simplify and font size; notation only gets scroll. */
  chordControls: boolean
  scrolling: boolean
  onChange: (patch: Partial<ViewSettings>) => void
  onToggleScroll: () => void
  /** Extra controls in the same row, such as the metronome. */
  children?: ReactNode
}

interface StepperProps {
  label: string
  value: ReactNode
  canDown: boolean
  canUp: boolean
  downLabel: string
  upLabel: string
  downKey?: string
  upKey?: string
  onDown: () => void
  onUp: () => void
}

function Stepper(p: StepperProps) {
  return (
    <div className="song-control" role="group" aria-label={p.label}>
      <span className="song-control-label">{p.label}</span>
      <div className="song-stepper">
        <button type="button" className="btn btn-icon" disabled={!p.canDown} aria-label={p.downLabel} onClick={p.onDown}>
          −{p.downKey && <kbd className="hint">{p.downKey}</kbd>}
        </button>
        <output className="song-stepper-value">{p.value}</output>
        <button type="button" className="btn btn-icon" disabled={!p.canUp} aria-label={p.upLabel} onClick={p.onUp}>
          +{p.upKey && <kbd className="hint">{p.upKey}</kbd>}
        </button>
      </div>
    </div>
  )
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value)
}

export function SongControls({ settings, chordControls, scrolling, onChange, onToggleScroll, children }: Props) {
  const { transpose, capo, simplify, fontIndex, speedIndex } = settings
  return (
    <div className="song-controls">
      {chordControls && (
        <>
          <Stepper
            label="Transpose"
            value={signed(transpose)}
            canDown={transpose > MIN_TRANSPOSE}
            canUp={transpose < MAX_TRANSPOSE}
            downLabel="Transpose down a semitone"
            upLabel="Transpose up a semitone"
            downKey="S"
            upKey="W"
            onDown={() => onChange({ transpose: transpose - 1 })}
            onUp={() => onChange({ transpose: transpose + 1 })}
          />
          <Stepper
            label="Capo"
            value={capo === 0 ? 'none' : `fret ${capo}`}
            canDown={capo > 0}
            canUp={capo < MAX_CAPO}
            downLabel="Capo one fret lower"
            upLabel="Capo one fret higher"
            onDown={() => onChange({ capo: capo - 1 })}
            onUp={() => onChange({ capo: capo + 1 })}
          />
          <div className="song-control">
            <span className="song-control-label">Simplify</span>
            <label className="switch song-switch">
              <input type="checkbox" checked={simplify} onChange={(e) => onChange({ simplify: e.currentTarget.checked })} />
              <span>Easy chords</span>
            </label>
          </div>
          <Stepper
            label="Text size"
            value={`${FONT_SIZES[fontIndex]} px`}
            canDown={fontIndex > 0}
            canUp={fontIndex < FONT_SIZES.length - 1}
            downLabel="Smaller text"
            upLabel="Larger text"
            onDown={() => onChange({ fontIndex: fontIndex - 1 })}
            onUp={() => onChange({ fontIndex: fontIndex + 1 })}
          />
        </>
      )}
      <div className="song-control" role="group" aria-label="Auto scroll">
        <span className="song-control-label">Auto scroll</span>
        <div className="song-stepper">
          <button type="button" className={`btn${scrolling ? ' btn-accent' : ''}`} aria-pressed={scrolling} onClick={onToggleScroll}>
            {scrolling ? 'Stop' : 'Start'} <kbd className="hint">Space</kbd>
          </button>
          <button
            type="button"
            className="btn btn-icon"
            disabled={speedIndex === 0}
            aria-label="Scroll slower"
            onClick={() => onChange({ speedIndex: speedIndex - 1 })}
          >
            −<kbd className="hint">Q</kbd>
          </button>
          <output className="song-stepper-value" aria-label="Scroll speed">
            {speedIndex + 1}/{SCROLL_SPEEDS.length}
          </output>
          <button
            type="button"
            className="btn btn-icon"
            disabled={speedIndex === SCROLL_SPEEDS.length - 1}
            aria-label="Scroll faster"
            onClick={() => onChange({ speedIndex: speedIndex + 1 })}
          >
            +<kbd className="hint">E</kbd>
          </button>
        </div>
      </div>
      {children}
    </div>
  )
}
