import type { ChordShape } from './types'

/** Pixel geometry of a chord diagram for one size. Pure, so it is unit tested. */

export type DiagramSize = 'sm' | 'md' | 'lg'

interface SizeSpec {
  /** Width of the 4 fret grid. A 5 fret window squeezes into the same width. */
  gridWidth: number
  /** Distance between two strings. */
  stringGap: number
  /** Room left of the nut for the o and x marks. */
  left: number
  right: number
  /** Height of the chord name row. */
  nameHeight: number
  nameFont: number
  /** Height of the fret number row. */
  numberHeight: number
  numberFont: number
  dotRadius: number
  fingerFont: number
  /** Multiplier for line widths: string widths are 3.2 px to 1 px at lg. */
  stroke: number
}

const SPECS: Record<DiagramSize, SizeSpec> = {
  sm: {
    gridWidth: 76, stringGap: 9, left: 13, right: 7, nameHeight: 17, nameFont: 12,
    numberHeight: 12, numberFont: 8, dotRadius: 4.2, fingerFont: 7, stroke: 0.5,
  },
  md: {
    gridWidth: 116, stringGap: 14, left: 20, right: 10, nameHeight: 28, nameFont: 18,
    numberHeight: 17, numberFont: 10.5, dotRadius: 6.4, fingerFont: 9.5, stroke: 0.72,
  },
  lg: {
    gridWidth: 232, stringGap: 27, left: 36, right: 16, nameHeight: 50, nameFont: 32,
    numberHeight: 30, numberFont: 17, dotRadius: 12, fingerFont: 17, stroke: 1,
  },
}

export const STRING_COUNT = 6
const MIN_WINDOW = 4
const LOW_E_WIDTH = 3.2
const HIGH_E_WIDTH = 1

export interface FretWindow {
  /** First fret column. */
  start: number
  /** Number of fret columns: 4, or more when the shape spans more. */
  count: number
}

/** The window starts at baseFret (or lower if a fretted note sits below it) and covers every fretted note. */
export function fretWindow(shape: ChordShape): FretWindow {
  const fretted = shape.frets.filter((f) => f > 0)
  if (fretted.length === 0) return { start: Math.max(1, shape.baseFret), count: MIN_WINDOW }
  const start = Math.max(1, Math.min(shape.baseFret, ...fretted))
  return { start, count: Math.max(MIN_WINDOW, Math.max(...fretted) - start + 1) }
}

export interface DiagramLayout {
  spec: SizeSpec
  width: number
  height: number
  window: FretWindow
  /** x of the nut (or the first fret line). */
  gridLeft: number
  gridRight: number
  gridTop: number
  gridBottom: number
  columnWidth: number
  /** x of the o and x marks. */
  markX: number
  nutWidth: number
  fretLineWidth: number
  stringY: (stringIndex: number) => number
  stringWidth: (stringIndex: number) => number
  /** x of the middle of a fret column, where the finger presses. */
  fretX: (fret: number) => number
  /** x of the fret line at the right edge of column j (j = 0 is the nut side). */
  lineX: (j: number) => number
}

export function diagramLayout(
  shape: ChordShape,
  size: DiagramSize,
  lowStringBottom: boolean,
  hideName: boolean,
): DiagramLayout {
  const spec = SPECS[size]
  const window = fretWindow(shape)
  const columnWidth = spec.gridWidth / window.count
  const nameHeight = hideName ? Math.round(spec.dotRadius + 2) : spec.nameHeight
  const gridLeft = spec.left
  const gridTop = nameHeight + Math.round(spec.dotRadius * 0.6)
  const gridBottom = gridTop + spec.stringGap * (STRING_COUNT - 1)
  const row = (i: number) => (lowStringBottom ? STRING_COUNT - 1 - i : i)
  return {
    spec,
    window,
    width: spec.left + spec.gridWidth + spec.right,
    height: Math.round(gridBottom + spec.dotRadius * 0.6 + spec.numberHeight),
    gridLeft,
    gridRight: gridLeft + spec.gridWidth,
    gridTop,
    gridBottom,
    columnWidth,
    markX: spec.left * 0.42,
    nutWidth: Math.max(2.5, 6 * spec.stroke),
    fretLineWidth: Math.max(1, 1.4 * spec.stroke),
    stringY: (i) => gridTop + row(i) * spec.stringGap,
    stringWidth: (i) =>
      Math.max(0.6, (HIGH_E_WIDTH + ((LOW_E_WIDTH - HIGH_E_WIDTH) * (STRING_COUNT - 1 - i)) / (STRING_COUNT - 1)) * spec.stroke),
    fretX: (fret) => gridLeft + (fret - window.start + 0.5) * columnWidth,
    lineX: (j) => gridLeft + j * columnWidth,
  }
}

export interface DotMark {
  string: number
  fret: number
  finger: number
}

/** Fretted strings that need their own dot: those not already covered by a barre at the same fret. */
export function dotMarks(shape: ChordShape): DotMark[] {
  const underBarre = (i: number, fret: number) =>
    shape.barres.some((b) => b.fret === fret && i >= b.from && i <= b.to)
  return shape.frets.flatMap((fret, i) =>
    fret > 0 && !underBarre(i, fret) ? [{ string: i, fret, finger: shape.fingers[i] ?? 0 }] : [],
  )
}

/** Finger that holds a barre: the finger on its lowest string, or 1 when the data has none. */
export function barreFinger(shape: ChordShape, barre: { from: number }): number {
  return shape.fingers[barre.from] || 1
}

/** Spoken description for screen readers: "C chord, strings low to high: x 3 2 0 1 0". */
export function describeShape(name: string, shape: ChordShape): string {
  const frets = shape.frets.map((f) => (f < 0 ? 'x' : String(f))).join(' ')
  return `${name} chord, strings low to high: ${frets}`
}
