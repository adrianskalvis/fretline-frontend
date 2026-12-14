import { noteName, octaveOf } from '../../lib/music/notes'
import { stringNumber } from '../../lib/music/tunings'

export interface HeadstockProps {
  /** Six MIDI notes, low string first. */
  notes: readonly number[]
  tuned: readonly boolean[]
  activeIndex: number | null
  preferFlats: boolean
  onPick(index: number): void
}

function CheckMark() {
  return (
    <svg className="tuner-check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * Six string buttons. On wide screens they sit like tuning pegs: strings 6, 5, 4 up the left side,
 * strings 3, 2, 1 down the right side. Phones show one row, low string first.
 */
export function Headstock({ notes, tuned, activeIndex, preferFlats, onPick }: HeadstockProps) {
  return (
    <div className="tuner-headstock" role="group" aria-label="Strings">
      {notes.map((midi, index) => {
        const isTuned = tuned[index] === true
        const isActive = index === activeIndex
        const name = noteName(midi, preferFlats)
        const cls = `tuner-string${isActive ? ' is-active' : ''}${isTuned ? ' is-tuned' : ''}`
        const label = `String ${stringNumber(index)}, ${name}${octaveOf(midi)}${isTuned ? ', tuned' : ''}. Play tone`
        return (
          <button
            key={index}
            type="button"
            className={cls}
            style={{ gridArea: `s${index}` }}
            aria-pressed={isActive}
            aria-label={label}
            onClick={() => onPick(index)}
          >
            <span className="tuner-string-note">
              {name}
              <sub>{octaveOf(midi)}</sub>
            </span>
            <span className="tuner-string-mark">{isTuned ? <CheckMark /> : stringNumber(index)}</span>
          </button>
        )
      })}
    </div>
  )
}
