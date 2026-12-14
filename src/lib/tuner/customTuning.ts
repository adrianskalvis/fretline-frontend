import { MAX_A4, MIN_A4 } from '../music/notes'
import { isValidTuning, PRESET_TUNINGS, STANDARD, TUNING_RANGE, type Tuning } from '../music/tunings'
import { clamp } from './filters'

export const STRING_COUNT = 6
export const MAX_TUNING_NAME = 30
export const CUSTOM_ID_PREFIX = 'custom-'

/** Moves one string by `delta` semitones inside TUNING_RANGE. Returns new notes. */
export function stepStringNote(notes: readonly number[], index: number, delta: number): number[] {
  return notes.map((n, i) => (i === index ? clamp(n + delta, TUNING_RANGE.min, TUNING_RANGE.max) : n))
}

export function cleanTuningName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, MAX_TUNING_NAME)
}

export function newCustomId(now: number, random: number = Math.random()): string {
  return `${CUSTOM_ID_PREFIX}${now.toString(36)}${Math.floor(random * 1296).toString(36)}`
}

export type TuningDraftError = 'name' | 'notes'

export const DRAFT_ERROR_TEXT: Record<TuningDraftError, string> = {
  name: 'Give the tuning a name.',
  notes: 'Each string must be between A1 and A4.',
}

export function validateDraft(name: string, notes: readonly number[]): TuningDraftError | null {
  if (cleanTuningName(name) === '') return 'name'
  return isValidTuning(notes) ? null : 'notes'
}

export function buildCustomTuning(id: string, name: string, notes: readonly number[]): Tuning {
  return { id, name: cleanTuningName(name), notes: [...notes], custom: true }
}

/** Keeps only well formed custom records. Stored data can come from sync or an older version. */
export function readCustomTunings(records: readonly { id: string; data: unknown }[]): Tuning[] {
  return records.flatMap((rec) => {
    const data = rec.data as Partial<Tuning> | null
    if (!data || typeof data.name !== 'string' || !Array.isArray(data.notes) || !isValidTuning(data.notes)) return []
    return [{ id: rec.id, name: data.name, notes: [...data.notes], custom: true }]
  })
}

export function allTunings(custom: readonly Tuning[]): Tuning[] {
  return [...PRESET_TUNINGS, ...custom]
}

/** The tuning to fall back to when the selected one is deleted. */
export const FALLBACK_TUNING_ID = STANDARD.id

export function clampA4(value: number): number {
  return clamp(Math.round(value), MIN_A4, MAX_A4)
}
