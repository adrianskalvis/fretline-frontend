import type { Grade } from '../srs/leitner'

/**
 * Learn progress, stored as record "main" in the db collection "progress".
 * Every function returns a new object.
 */

export interface DayTotals {
  /** Graded answers. */
  reviews: number
  /** Answers graded good or hard. */
  correct: number
  /** New cards introduced. */
  newCards: number
}

export interface ChordChangeLog {
  /** Local day, "2026-11-19". */
  date: string
  count: number
}

export interface Progress {
  streak: number
  /** Last local day with at least one answer, "" when none. */
  lastDay: string
  days: Readonly<Record<string, DayTotals>>
  unlockedStage: number
  /** Chord change counts per pair, key "Am|C" (sorted). */
  chordChanges: Readonly<Record<string, readonly ChordChangeLog[]>>
  /** Stages whose intro lesson was read to the end. */
  lessonsRead: readonly number[]
}

export const PROGRESS_ID = 'main'
/** Days of totals kept in the record, so it stays small for sync. */
const KEEP_DAYS = 120
const KEEP_LOGS = 30

export function emptyProgress(): Progress {
  return { streak: 0, lastDay: '', days: {}, unlockedStage: 1, chordChanges: {}, lessonsRead: [] }
}

/** Local calendar day of a timestamp: "2026-11-19". */
export function dayKey(t: number): string {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function previousDay(t: number): string {
  const d = new Date(t)
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime())
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function isObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/** Reads a stored record defensively: synced data may be old or partial. */
export function parseProgress(raw: unknown): Progress {
  if (!isObject(raw)) return emptyProgress()
  const days = isObject(raw.days)
    ? Object.fromEntries(
        Object.entries(raw.days)
          .filter(([, v]) => isObject(v))
          .map(([k, v]) => {
            const d = v as Record<string, unknown>
            return [k, { reviews: num(d.reviews), correct: num(d.correct), newCards: num(d.newCards) }]
          }),
      )
    : {}
  const chordChanges = isObject(raw.chordChanges)
    ? Object.fromEntries(
        Object.entries(raw.chordChanges)
          .filter(([, v]) => Array.isArray(v))
          .map(([k, v]) => [
            k,
            (v as unknown[]).filter(isObject).map((e) => ({ date: String(e.date ?? ''), count: num(e.count) })),
          ]),
      )
    : {}
  return {
    streak: num(raw.streak),
    lastDay: typeof raw.lastDay === 'string' ? raw.lastDay : '',
    days,
    unlockedStage: Math.max(1, num(raw.unlockedStage, 1)),
    chordChanges,
    lessonsRead: Array.isArray(raw.lessonsRead) ? raw.lessonsRead.filter((n): n is number => typeof n === 'number') : [],
  }
}

/** The streak as it stands today: 0 when the last practice day is older than yesterday. */
export function currentStreak(p: Progress, now: number): number {
  return p.lastDay === dayKey(now) || p.lastDay === previousDay(now) ? p.streak : 0
}

export function todayTotals(p: Progress, now: number): DayTotals {
  return p.days[dayKey(now)] ?? { reviews: 0, correct: 0, newCards: 0 }
}

function trimDays(days: Readonly<Record<string, DayTotals>>): Record<string, DayTotals> {
  const keys = Object.keys(days).sort()
  return Object.fromEntries(keys.slice(-KEEP_DAYS).map((k) => [k, days[k]!]))
}

/**
 * Counts one graded answer. The first answer of a day extends the streak when
 * yesterday had practice, and restarts it at 1 otherwise.
 */
export function recordAnswer(p: Progress, grade: Grade, wasNew: boolean, now: number): Progress {
  const today = dayKey(now)
  const before = todayTotals(p, now)
  const totals: DayTotals = {
    reviews: before.reviews + 1,
    correct: before.correct + (grade === 'wrong' ? 0 : 1),
    newCards: before.newCards + (wasNew ? 1 : 0),
  }
  const streak = p.lastDay === today ? p.streak : p.lastDay === previousDay(now) ? p.streak + 1 : 1
  return { ...p, streak, lastDay: today, days: trimDays({ ...p.days, [today]: totals }) }
}

export function chordPairKey(a: string, b: string): string {
  return [a, b].sort().join('|')
}

export function logChordChange(p: Progress, a: string, b: string, count: number, now: number): Progress {
  const key = chordPairKey(a, b)
  const entry: ChordChangeLog = { date: dayKey(now), count: Math.max(0, Math.round(count)) }
  const logs = [...(p.chordChanges[key] ?? []), entry].slice(-KEEP_LOGS)
  return { ...p, chordChanges: { ...p.chordChanges, [key]: logs } }
}

export function bestChordChange(p: Progress, a: string, b: string): number {
  return (p.chordChanges[chordPairKey(a, b)] ?? []).reduce((max, e) => Math.max(max, e.count), 0)
}

export function withUnlocked(p: Progress, unlockedStage: number): Progress {
  return unlockedStage > p.unlockedStage ? { ...p, unlockedStage } : p
}

export function withLessonRead(p: Progress, stage: number): Progress {
  return p.lessonsRead.includes(stage) ? p : { ...p, lessonsRead: [...p.lessonsRead, stage].sort((x, y) => x - y) }
}
