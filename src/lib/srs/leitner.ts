/**
 * Leitner card state. Box 0 is a card never answered. Boxes 1 to 5 repeat at:
 * same session, 1 day, 3 days, 7 days, 21 days. All functions take `now` (ms) as input.
 */

export const BOX_COUNT = 5
/** Days until the next review, indexed by box. Box 1 repeats in the same session. */
export const INTERVAL_DAYS: readonly number[] = [0, 0, 1, 3, 7, 21]
/** Answers slower than this count as hard. */
export const SLOW_MS = 4000

export type Grade = 'good' | 'hard' | 'wrong'

export interface CardState {
  id: string
  /** 0 new, 1 to 5 Leitner boxes. */
  box: number
  /** Timestamp (ms) from which the card is due. */
  due: number
  /** Number of graded answers. */
  reps: number
  /** Number of wrong answers. */
  lapses: number
  /** Timestamp of the last answer, 0 when never answered. */
  last: number
}

export function newCardState(id: string): CardState {
  return { id, box: 0, due: 0, reps: 0, lapses: 0, last: 0 }
}

/** Correct and fast is good. Correct and slower than 4 s is hard. */
export function gradeFor(correct: boolean, ms: number): Grade {
  if (!correct) return 'wrong'
  return ms > SLOW_MS ? 'hard' : 'good'
}

/** Local midnight of the day that contains t. */
export function startOfDay(t: number): number {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** Local midnight n days after the day that contains t. Calendar math keeps daylight saving shifts out. */
export function addDays(t: number, n: number): number {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime()
}

/** Due time for a card that lands in `box` now. Box 1 is due at once (same session). */
export function dueAfter(box: number, now: number): number {
  const days = INTERVAL_DAYS[Math.max(0, Math.min(BOX_COUNT, box))] ?? 0
  return days === 0 ? now : addDays(now, days)
}

function clampBox(box: number): number {
  return Math.max(1, Math.min(BOX_COUNT, box))
}

/**
 * good: one box up. hard: the box stays (a new card enters box 1). wrong: back to box 1.
 * The due date is always the interval of the resulting box.
 */
export function applyGrade(state: CardState, grade: Grade, now: number): CardState {
  const box = grade === 'wrong' ? 1 : grade === 'good' ? clampBox(state.box + 1) : clampBox(state.box)
  return {
    id: state.id,
    box,
    due: dueAfter(box, now),
    reps: state.reps + 1,
    lapses: state.lapses + (grade === 'wrong' ? 1 : 0),
    last: now,
  }
}

export function isNew(state: CardState | undefined): boolean {
  return !state || state.box === 0
}

export function isDue(state: CardState | undefined, now: number): boolean {
  return !!state && state.box >= 1 && state.due <= now
}

/** Reads a stored record defensively. Returns null for anything that is not a card state. */
export function parseCardState(raw: unknown): CardState | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string') return null
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  return {
    id: r.id,
    box: Math.max(0, Math.min(BOX_COUNT, Math.round(num(r.box)))),
    due: num(r.due),
    reps: num(r.reps),
    lapses: num(r.lapses),
    last: num(r.last),
  }
}
