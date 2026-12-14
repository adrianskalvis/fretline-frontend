import { get, getAll, put } from '../storage/db'
import { applyGrade, newCardState, parseCardState, type CardState, type Grade } from '../srs/leitner'
import { computeUnlocked } from '../srs/unlock'
import {
  PROGRESS_ID,
  logChordChange,
  parseProgress,
  recordAnswer,
  withLessonRead,
  withUnlocked,
  type Progress,
} from './progress'
import { chordsFromSongs } from './songChords'
import { stageCardIds } from './stages'

/**
 * Reads and writes Learn data in the local db.
 * Card states: collection "cards", record id = card id. Progress: collection "progress", record "main".
 */

export function loadCardStates(): Record<string, CardState> {
  const states = getAll<unknown>('cards')
    .map((rec) => parseCardState(rec.data))
    .filter((s): s is CardState => s !== null)
  return Object.fromEntries(states.map((s) => [s.id, s]))
}

export function loadProgress(): Progress {
  return parseProgress(get<unknown>('progress', PROGRESS_ID))
}

function saveProgress(p: Progress): void {
  put('progress', PROGRESS_ID, p)
}

/** Chord names from every saved song. */
export function loadSongChords(): string[] {
  return chordsFromSongs(getAll<unknown>('songs').map((rec) => rec.data))
}

export interface AnswerResult {
  state: CardState
  progress: Progress
  /** Set when this answer opened a new stage. */
  unlocked: number | null
}

/**
 * Grades one card: saves its new state, counts the answer for today
 * and opens the next stage when the unlock rule is met.
 */
export function saveAnswer(cardId: string, grade: Grade, now: number): AnswerResult {
  const states = loadCardStates()
  const before = states[cardId] ?? newCardState(cardId)
  const state = applyGrade(before, grade, now)
  put('cards', cardId, state)

  const progress = loadProgress()
  const counted = recordAnswer(progress, grade, before.box === 0, now)
  const unlockedStage = computeUnlocked(stageCardIds(), { ...states, [cardId]: state }, counted.unlockedStage)
  const next = withUnlocked(counted, unlockedStage)
  saveProgress(next)
  return { state, progress: next, unlocked: unlockedStage > progress.unlockedStage ? unlockedStage : null }
}

/** Counts a practice answer for today's totals and the streak. Boxes do not move. */
export function savePracticeAnswer(correct: boolean, now: number): void {
  saveProgress(recordAnswer(loadProgress(), correct ? 'good' : 'wrong', false, now))
}

export function saveChordChange(a: string, b: string, count: number, now: number): Progress {
  const next = logChordChange(loadProgress(), a, b, count, now)
  saveProgress(next)
  return next
}

export function saveLessonRead(stage: number): void {
  const before = loadProgress()
  const next = withLessonRead(before, stage)
  if (next !== before) saveProgress(next)
}
