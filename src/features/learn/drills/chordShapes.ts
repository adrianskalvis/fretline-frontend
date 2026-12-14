import type { ChordShape } from '../../../components/ChordDiagram/types'
import { findChord } from '../../../lib/chords/library'
import { OPEN_CHORDS } from '../../../lib/learn/stageCards'

/** A shape without finger numbers, for chords the library does not hold. */
function plainShape(frets: readonly number[]): ChordShape {
  return { frets, fingers: frets.map(() => 0), barres: [], baseFret: 1 }
}

/** Every library shape of a chord. The eight open chords of stage 8 always have one. */
export function shapesFor(chord: string): readonly ChordShape[] {
  const found = findChord(chord)?.shapes ?? []
  if (found.length > 0) return found
  const open = OPEN_CHORDS[chord]
  return open ? [plainShape(open)] : []
}

/** The library shape with these frets (it carries fingerings), else a plain shape. */
export function shapeFor(chord: string, frets: readonly number[]): ChordShape {
  const same = shapesFor(chord).find((s) => s.frets.join() === frets.join())
  return same ?? plainShape(frets)
}

/** Highest fret of a shape, at least 4, so the fretboard window fits the shape. */
export function fretWindow(shape: ChordShape | undefined, base: readonly [number, number]): [number, number] {
  const highest = Math.max(0, ...(shape?.frets ?? []))
  return [base[0], Math.max(base[1], highest + 1)]
}

export function isKnownChord(chord: string): boolean {
  return shapesFor(chord).length > 0
}
