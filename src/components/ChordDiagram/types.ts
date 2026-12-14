/**
 * Chord shape contract used by ChordDiagram, the chord library, songs and lessons.
 * Strings are indexed low to high: index 0 is the low E (6th) string.
 */
export interface ChordShape {
  /** Absolute fret per string. -1 muted, 0 open. */
  frets: readonly number[]
  /** 0 no finger, 1 index, 2 middle, 3 ring, 4 pinky. Same order as frets. */
  fingers: readonly number[]
  /** Absolute fret; from and to are string indexes (inclusive), from < to. */
  barres: readonly { fret: number; from: number; to: number }[]
  /** First fret column shown in the diagram window. 1 when the shape sits at the nut. */
  baseFret: number
}

export type ChordLevel = 'basic' | 'advanced'

export interface ChordEntry {
  /** Display name, for example "F#m7". */
  name: string
  root: string
  /** Normalized suffix ("", "m", "7", "maj7", ...). */
  suffix: string
  /** All voicings, easiest first. */
  shapes: readonly ChordShape[]
  level: ChordLevel
}

export interface ChordDiagramProps {
  name: string
  shape: ChordShape
  /** sm: song strip, md: lists, lg: detail view. */
  size?: 'sm' | 'md' | 'lg'
  /** Draws an accent outline, used for the current chord in a song. */
  highlight?: boolean
  /** Low E drawn at the bottom (default) or top. */
  lowStringBottom?: boolean
  /** Hides the name label (when the parent shows it). */
  hideName?: boolean
}
