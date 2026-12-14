import { useMemo } from 'react'
import type { Card } from '../../lib/learn/cards'
import { PROGRESS_ID, parseProgress, todayTotals, type Progress } from '../../lib/learn/progress'
import { chordsFromSongs } from '../../lib/learn/songChords'
import { buildDeck, deckIndex, stageCardIds } from '../../lib/learn/stages'
import { parseCardState, type CardState } from '../../lib/srs/leitner'
import { buildSession, type SessionPlan } from '../../lib/srs/session'
import { computeUnlocked } from '../../lib/srs/unlock'
import { useCollection, useRecord, useSettings, type AppSettings } from '../../lib/storage/hooks'
import { isKnownChord } from './drills/chordShapes'

export interface LearnData {
  deck: Card[]
  byId: Record<string, Card>
  states: Record<string, CardState>
  progress: Progress
  settings: AppSettings
  /** Highest open stage: the stored value or what the card boxes allow, whichever is higher. */
  unlockedStage: number
}

/** Live Learn data from the local db. Re-renders when cards, songs, progress or settings change. */
export function useLearnData(): LearnData {
  const cardRecords = useCollection<unknown>('cards')
  const songRecords = useCollection<unknown>('songs')
  const progressRaw = useRecord<unknown>('progress', PROGRESS_ID)
  const [settings] = useSettings()

  const states = useMemo(() => {
    const parsed = cardRecords.map((r) => parseCardState(r.data)).filter((s): s is CardState => s !== null)
    return Object.fromEntries(parsed.map((s) => [s.id, s]))
  }, [cardRecords])

  // Only chords the library can draw become recall cards.
  const deck = useMemo(
    () => buildDeck(chordsFromSongs(songRecords.map((r) => r.data)).filter(isKnownChord)),
    [songRecords],
  )
  const byId = useMemo(() => deckIndex(deck), [deck])
  const progress = useMemo(() => parseProgress(progressRaw), [progressRaw])
  const unlockedStage = useMemo(
    () => computeUnlocked(stageCardIds(), states, progress.unlockedStage),
    [states, progress.unlockedStage],
  )

  return { deck, byId, states, progress, settings, unlockedStage }
}

/**
 * Today's session. New cards come only from stages whose lesson was read,
 * so a note is explained before it is asked.
 */
export function planSession(data: LearnData, now: number): SessionPlan {
  const ready = data.deck.filter(
    (c) => c.stage === 0 || data.progress.lessonsRead.includes(c.stage) || (data.states[c.id]?.box ?? 0) > 0,
  )
  return buildSession({
    deck: ready,
    states: data.states,
    now,
    newPerDay: data.settings.newCardsPerDay,
    newDoneToday: todayTotals(data.progress, now).newCards,
    unlockedStage: data.unlockedStage,
  })
}

/** The first open stage whose lesson is not read yet, or null. */
export function nextLesson(data: LearnData): number | null {
  for (let n = 1; n <= data.unlockedStage; n++) if (!data.progress.lessonsRead.includes(n)) return n
  return null
}
