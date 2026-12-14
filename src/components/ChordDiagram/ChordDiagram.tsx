import type { ChordDiagramProps, ChordShape } from './types'
import { STRING_COUNT, barreFinger, describeShape, diagramLayout, dotMarks, type DiagramLayout } from './layout'
import './ChordDiagram.css'

/**
 * Horizontal chord chart: nut on the left, frets left to right, strings as horizontal lines.
 * Drawn in real pixels per size (no viewBox scaling), so lines stay crisp.
 */
export function ChordDiagram(props: ChordDiagramProps) {
  const { name, shape, size = 'md', highlight = false, lowStringBottom = true, hideName = false } = props
  const layout = diagramLayout(shape, size, lowStringBottom, hideName)
  const cls = `chord-diagram chord-diagram-${size}${highlight ? ' is-highlight' : ''}`
  return (
    <svg
      className={cls}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={describeShape(name, shape)}
    >
      {!hideName && <NameLabel name={name} layout={layout} />}
      <Grid layout={layout} />
      <FretNumbers layout={layout} />
      <OpenAndMuted shape={shape} layout={layout} />
      <Barres shape={shape} layout={layout} />
      <Dots shape={shape} layout={layout} />
    </svg>
  )
}

interface PartProps {
  layout: DiagramLayout
}

interface ShapeProps extends PartProps {
  shape: ChordShape
}

function NameLabel({ name, layout }: PartProps & { name: string }) {
  const { spec, width } = layout
  // Long names shrink so "C#mmaj7b5" still fits the width.
  const fits = Math.min(spec.nameFont, (width - 4) / (name.length * 0.62))
  return (
    <text
      className="cd-name"
      x={width / 2}
      y={spec.nameHeight * 0.68}
      textAnchor="middle"
      fontSize={Math.max(8, fits)}
    >
      {name}
    </text>
  )
}

function Grid({ layout }: PartProps) {
  const { window, gridLeft, gridRight, gridTop, gridBottom } = layout
  const atNut = window.start === 1
  // The nut covers the string ends, so it runs past the outer strings by half their width.
  const overhang = layout.stringWidth(0) / 2
  const fretLines = Array.from({ length: window.count }, (_, j) => j + 1)
  return (
    <g className="cd-grid" shapeRendering="crispEdges">
      {Array.from({ length: STRING_COUNT }, (_, i) => (
        <line
          key={`s${i}`}
          x1={gridLeft}
          x2={gridRight}
          y1={layout.stringY(i)}
          y2={layout.stringY(i)}
          strokeWidth={layout.stringWidth(i)}
        />
      ))}
      {fretLines.map((j) => (
        <line
          key={`f${j}`}
          x1={layout.lineX(j)}
          x2={layout.lineX(j)}
          y1={gridTop}
          y2={gridBottom}
          strokeWidth={layout.fretLineWidth}
        />
      ))}
      <line
        className={atNut ? 'cd-nut' : undefined}
        x1={atNut ? gridLeft - layout.nutWidth / 2 : gridLeft}
        x2={atNut ? gridLeft - layout.nutWidth / 2 : gridLeft}
        y1={gridTop - overhang}
        y2={gridBottom + overhang}
        strokeWidth={atNut ? layout.nutWidth : layout.fretLineWidth}
      />
    </g>
  )
}

function FretNumbers({ layout }: PartProps) {
  const { window, spec, gridBottom } = layout
  const y = gridBottom + spec.dotRadius * 0.6 + spec.numberHeight * 0.72
  return (
    <g className="cd-numbers" fontSize={spec.numberFont} textAnchor="middle">
      {Array.from({ length: window.count }, (_, j) => (
        <text key={j} x={layout.fretX(window.start + j)} y={y}>
          {window.start + j}
        </text>
      ))}
    </g>
  )
}

/** Left of the nut: a ring for an open string, a cross for a muted one. */
function OpenAndMuted({ shape, layout }: ShapeProps) {
  const { spec, markX } = layout
  const r = spec.dotRadius * 0.52
  const width = Math.max(1, 1.5 * spec.stroke)
  return (
    <g className="cd-marks" strokeWidth={width}>
      {shape.frets.map((fret, i) => {
        const y = layout.stringY(i)
        if (fret === 0) return <circle key={i} cx={markX} cy={y} r={r} fill="none" />
        if (fret > 0) return null
        return (
          <path
            key={i}
            d={`M${markX - r} ${y - r}L${markX + r} ${y + r}M${markX - r} ${y + r}L${markX + r} ${y - r}`}
          />
        )
      })}
    </g>
  )
}

function FingerNumber({ x, y, finger, layout }: PartProps & { x: number; y: number; finger: number }) {
  if (finger < 1) return null
  return (
    <text className="cd-finger" x={x} y={y} dy="0.36em" textAnchor="middle" fontSize={layout.spec.fingerFont}>
      {finger}
    </text>
  )
}

/** One rounded bar per barre, spanning its strings, with the finger number in the middle. */
function Barres({ shape, layout }: ShapeProps) {
  const r = layout.spec.dotRadius
  return (
    <g className="cd-dots">
      {shape.barres.map((barre, n) => {
        const x = layout.fretX(barre.fret)
        const ya = layout.stringY(barre.from)
        const yb = layout.stringY(barre.to)
        const top = Math.min(ya, yb)
        return (
          <g key={n}>
            <rect x={x - r} y={top - r} width={r * 2} height={Math.abs(ya - yb) + r * 2} rx={r} />
            <FingerNumber x={x} y={(ya + yb) / 2} finger={barreFinger(shape, barre)} layout={layout} />
          </g>
        )
      })}
    </g>
  )
}

function Dots({ shape, layout }: ShapeProps) {
  return (
    <g className="cd-dots">
      {dotMarks(shape).map((dot) => {
        const x = layout.fretX(dot.fret)
        const y = layout.stringY(dot.string)
        return (
          <g key={dot.string}>
            <circle cx={x} cy={y} r={layout.spec.dotRadius} />
            <FingerNumber x={x} y={y} finger={dot.finger} layout={layout} />
          </g>
        )
      })}
    </g>
  )
}
