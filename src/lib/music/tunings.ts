import { noteName } from './notes'

export interface Tuning {
  id: string
  name: string
  /** Six MIDI numbers, low (6th) string first. */
  notes: readonly number[]
  custom?: boolean
}

export const STANDARD: Tuning = { id: 'standard', name: 'Standard', notes: [40, 45, 50, 55, 59, 64] }

export const PRESET_TUNINGS: readonly Tuning[] = [
  STANDARD,
  { id: 'drop-d', name: 'Drop D', notes: [38, 45, 50, 55, 59, 64] },
  { id: 'double-drop-d', name: 'Double Drop D', notes: [38, 45, 50, 55, 59, 62] },
  { id: 'dadgad', name: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
  { id: 'open-g', name: 'Open G', notes: [38, 43, 50, 55, 59, 62] },
  { id: 'open-d', name: 'Open D', notes: [38, 45, 50, 54, 57, 62] },
  { id: 'open-e', name: 'Open E', notes: [40, 47, 52, 56, 59, 64] },
  { id: 'open-a', name: 'Open A', notes: [40, 45, 52, 57, 61, 64] },
  { id: 'half-down', name: 'Half step down', notes: [39, 44, 49, 54, 58, 63] },
  { id: 'whole-down', name: 'Whole step down', notes: [38, 43, 48, 53, 57, 62] },
  { id: 'drop-c-sharp', name: 'Drop C#', notes: [37, 44, 49, 54, 58, 63] },
  { id: 'drop-c', name: 'Drop C', notes: [36, 43, 48, 53, 57, 62] },
]

/** Lowest and highest MIDI note a tuning editor may choose per string. */
export const TUNING_RANGE = { min: 33, max: 69 } as const

export function tuningLabel(t: Tuning, preferFlats = false): string {
  return t.notes.map((n) => noteName(n, preferFlats)).join(' ')
}

export function findTuning(id: string, custom: readonly Tuning[] = []): Tuning {
  return PRESET_TUNINGS.find((t) => t.id === id) ?? custom.find((t) => t.id === id) ?? STANDARD
}

/** String number as guitarists count it: index 0 (low E) is string 6. */
export function stringNumber(index: number): number {
  return 6 - index
}

export function isValidTuning(notes: readonly number[]): boolean {
  return (
    notes.length === 6 &&
    notes.every((n) => Number.isInteger(n) && n >= TUNING_RANGE.min && n <= TUNING_RANGE.max)
  )
}
