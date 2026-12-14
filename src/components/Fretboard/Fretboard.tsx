import { noteName } from '../../lib/music/notes'
import { STANDARD, stringNumber } from '../../lib/music/tunings'
import './Fretboard.css'

export interface FretMark {
  string: number /* 0 = low E */
  fret: number
  label?: string
  tone?: 'default' | 'correct' | 'wrong' | 'hint'
}

export interface FretboardProps {
  fromFret: number
  toFret: number
  marks?: readonly FretMark[]
  onTap?: (stringIndex: number, fret: number) => void
  lowStringBottom?: boolean
  showNoteNames?: boolean
}

const STRINGS = 6
/** Cell size in px. Both sides stay above the 40 px tap target; the wrapper scrolls sideways. */
const COLUMN = 46
const ROW = 40
const PAD_X = 8
const PAD_TOP = 6
const NUMBER_ROW = 22
const MARK_RADIUS = 14
const NUT_WIDTH = 6
const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE_INLAYS = [12, 24]

/** Same string widths as the chord diagram: 3.2 px (low E) down to 1 px (high E). */
function stringWidth(i: number): number {
  return 1 + (2.2 * (STRINGS - 1 - i)) / (STRINGS - 1)
}

interface Geometry {
  frets: number[]
  width: number
  height: number
  top: number
  bottom: number
  /** x where the strings start: the nut, or the left fret line. */
  boardLeft: number
  columnLeft: (fret: number) => number
  columnCenter: (fret: number) => number
  rowY: (stringIndex: number) => number
}

function geometry(fromFret: number, toFret: number, lowStringBottom: boolean): Geometry {
  const first = Math.max(0, Math.min(fromFret, toFret))
  const last = Math.max(first, Math.max(fromFret, toFret))
  const frets = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  const top = PAD_TOP + ROW / 2
  const columnLeft = (fret: number) => PAD_X + (fret - first) * COLUMN
  return {
    frets,
    width: PAD_X * 2 + frets.length * COLUMN,
    height: PAD_TOP + STRINGS * ROW + NUMBER_ROW,
    top,
    bottom: top + (STRINGS - 1) * ROW,
    boardLeft: first === 0 ? columnLeft(1) : columnLeft(first),
    columnLeft,
    columnCenter: (fret) => columnLeft(fret) + COLUMN / 2,
    rowY: (i) => top + (lowStringBottom ? STRINGS - 1 - i : i) * ROW,
  }
}

/** Horizontal fretboard. Fret 0 is the open string, a column left of the nut. */
export function Fretboard(props: FretboardProps) {
  const { marks = [], onTap, lowStringBottom = true, showNoteNames = false } = props
  const g = geometry(props.fromFret, props.toFret, lowStringBottom)
  const visible = marks.filter((m) => g.frets.includes(m.fret) && m.string >= 0 && m.string < STRINGS)
  return (
    <div className="fretboard">
      <svg
        className="fretboard-svg"
        width={g.width}
        height={g.height}
        viewBox={`0 0 ${g.width} ${g.height}`}
        role="img"
        aria-label={`Fretboard, frets ${g.frets[0]} to ${g.frets[g.frets.length - 1]}`}
      >
        <Inlays g={g} />
        <Board g={g} />
        <FretNumbers g={g} />
        {visible.map((mark) => (
          <Mark key={`${mark.string}-${mark.fret}`} mark={mark} g={g} showNoteNames={showNoteNames} />
        ))}
        {onTap && <TapLayer g={g} onTap={onTap} />}
      </svg>
    </div>
  )
}

function Inlays({ g }: { g: Geometry }) {
  const middle = (g.top + g.bottom) / 2
  return (
    <g className="fb-inlays">
      {g.frets.flatMap((fret) => {
        const x = g.columnCenter(fret)
        if (SINGLE_INLAYS.includes(fret)) return [<circle key={fret} cx={x} cy={middle} r={6} />]
        if (!DOUBLE_INLAYS.includes(fret)) return []
        return [
          <circle key={`${fret}a`} cx={x} cy={middle - ROW} r={6} />,
          <circle key={`${fret}b`} cx={x} cy={middle + ROW} r={6} />,
        ]
      })}
    </g>
  )
}

function Board({ g }: { g: Geometry }) {
  const fretted = g.frets.filter((f) => f > 0)
  const right = g.width - PAD_X
  const hasNut = fretted[0] === 1
  return (
    <g className="fb-board" shapeRendering="crispEdges">
      {fretted.map((fret) => (
        <line
          key={`f${fret}`}
          x1={g.columnLeft(fret) + COLUMN}
          x2={g.columnLeft(fret) + COLUMN}
          y1={g.top}
          y2={g.bottom}
          strokeWidth={1.5}
        />
      ))}
      {fretted.length > 0 && (
        <line
          x1={hasNut ? g.boardLeft - NUT_WIDTH / 2 : g.boardLeft}
          x2={hasNut ? g.boardLeft - NUT_WIDTH / 2 : g.boardLeft}
          y1={g.top - 2}
          y2={g.bottom + 2}
          strokeWidth={hasNut ? NUT_WIDTH : 1.5}
        />
      )}
      {Array.from({ length: STRINGS }, (_, i) => (
        <line key={`s${i}`} x1={g.boardLeft} x2={right} y1={g.rowY(i)} y2={g.rowY(i)} strokeWidth={stringWidth(i)} />
      ))}
    </g>
  )
}

function FretNumbers({ g }: { g: Geometry }) {
  return (
    <g className="fb-numbers" textAnchor="middle" fontSize={12}>
      {g.frets.map((fret) => (
        <text key={fret} x={g.columnCenter(fret)} y={g.height - 6}>
          {fret}
        </text>
      ))}
    </g>
  )
}

function Mark({ mark, g, showNoteNames }: { mark: FretMark; g: Geometry; showNoteNames: boolean }) {
  const open = STANDARD.notes[mark.string] ?? 0
  const label = mark.label ?? (showNoteNames ? noteName(open + mark.fret) : '')
  const x = g.columnCenter(mark.fret)
  const y = g.rowY(mark.string)
  // An open string is drawn as a ring, like the "o" of a chord chart.
  const cls = `fb-mark fb-mark-${mark.tone ?? 'default'}${mark.fret === 0 ? ' is-open' : ''}`
  return (
    <g className={cls}>
      <circle cx={x} cy={y} r={MARK_RADIUS} />
      {label && (
        <text x={x} y={y} dy="0.36em" textAnchor="middle" fontSize={label.length > 2 ? 10 : 12.5}>
          {label}
        </text>
      )}
    </g>
  )
}

function TapLayer({ g, onTap }: { g: Geometry; onTap: (stringIndex: number, fret: number) => void }) {
  return (
    <g className="fb-taps">
      {g.frets.flatMap((fret) =>
        Array.from({ length: STRINGS }, (_, i) => (
          <rect
            key={`${fret}-${i}`}
            x={g.columnLeft(fret)}
            y={g.rowY(i) - ROW / 2}
            width={COLUMN}
            height={ROW}
            role="button"
            aria-label={`String ${stringNumber(i)}, ${fret === 0 ? 'open' : `fret ${fret}`}`}
            onClick={() => onTap(i, fret)}
          />
        )),
      )}
    </g>
  )
}
