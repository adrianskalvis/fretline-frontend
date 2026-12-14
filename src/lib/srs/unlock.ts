import type { CardState } from './leitner'

/** A stage is complete when this share of its cards sits in box 3 or higher. */
export const UNLOCK_RATIO = 0.8
export const UNLOCK_BOX = 3

export interface StageProgress {
  total: number
  /** Cards answered at least once. */
  seen: number
  /** Cards in box 3 or higher. */
  mastered: number
  /** mastered / total, 0 for an empty stage. */
  ratio: number
  complete: boolean
}

export function stageProgress(
  cardIds: readonly string[],
  states: Readonly<Record<string, CardState>>,
): StageProgress {
  const total = cardIds.length
  const seen = cardIds.filter((id) => (states[id]?.box ?? 0) >= 1).length
  const mastered = cardIds.filter((id) => (states[id]?.box ?? 0) >= UNLOCK_BOX).length
  const ratio = total === 0 ? 0 : mastered / total
  return { total, seen, mastered, ratio, complete: total > 0 && ratio >= UNLOCK_RATIO }
}

/**
 * Highest unlocked stage. Stage n+1 opens when stage n is complete.
 * The result never drops below `current`, so a lapse does not lock a stage again.
 */
export function computeUnlocked(
  stageCards: readonly (readonly string[])[],
  states: Readonly<Record<string, CardState>>,
  current: number,
): number {
  const last = stageCards.length
  let unlocked = Math.max(1, Math.min(last, Math.round(current) || 1))
  while (unlocked < last && stageProgress(stageCards[unlocked - 1] ?? [], states).complete) unlocked += 1
  return unlocked
}
