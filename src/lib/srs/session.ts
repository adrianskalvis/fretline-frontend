import { isDue, isNew, type CardState, type Grade } from './leitner'

/** Song chord cards use stage 0: they are available from the first day. */
export const ALWAYS_STAGE = 0
export const MIN_NEW_PER_DAY = 3
export const MAX_NEW_PER_DAY = 5
/** Due cards per session. Keeps a session near 5 to 10 minutes. */
export const MAX_DUE_PER_SESSION = 30
/** A wrong card comes back within this many cards. */
export const RESHOW_WITHIN = 4
/** One card is shown at most this many times in a session. After that it waits for the next session. */
export const MAX_SHOWS = 4

export interface DeckCard {
  id: string
  stage: number
}

export interface SessionPlan {
  due: string[]
  fresh: string[]
  /** Due cards first, then new cards. */
  queue: string[]
}

export interface SessionState {
  queue: readonly string[]
  /** Times each card was answered in this session. */
  shown: Readonly<Record<string, number>>
}

export interface BuildOptions {
  /** All cards in teaching order. */
  deck: readonly DeckCard[]
  states: Readonly<Record<string, CardState>>
  now: number
  /** settings.newCardsPerDay, clamped to 3 to 5. */
  newPerDay: number
  /** New cards already introduced today. */
  newDoneToday: number
  unlockedStage: number
  maxDue?: number
}

export function clampNewPerDay(n: number): number {
  if (!Number.isFinite(n)) return MIN_NEW_PER_DAY
  return Math.max(MIN_NEW_PER_DAY, Math.min(MAX_NEW_PER_DAY, Math.round(n)))
}

function dueCards(o: BuildOptions): string[] {
  return o.deck
    .filter((c) => isDue(o.states[c.id], o.now))
    .map((c) => o.states[c.id]!)
    .sort((a, b) => a.due - b.due || a.box - b.box)
    .slice(0, o.maxDue ?? MAX_DUE_PER_SESSION)
    .map((s) => s.id)
}

/**
 * New cards come from unlocked stages in deck order.
 * One slot goes to a song chord (stage 0) when one is waiting, so song chords enter the deck steadily.
 */
function freshCards(o: BuildOptions): string[] {
  const slots = Math.max(0, clampNewPerDay(o.newPerDay) - o.newDoneToday)
  if (slots === 0) return []
  const unseen = o.deck.filter((c) => isNew(o.states[c.id]))
  const staged = unseen.filter((c) => c.stage !== ALWAYS_STAGE && c.stage <= o.unlockedStage)
  const always = unseen.filter((c) => c.stage === ALWAYS_STAGE)
  const reserved = always.length > 0 && staged.length >= slots ? 1 : 0
  const fromStages = staged.slice(0, slots - reserved)
  const fromAlways = always.slice(0, slots - fromStages.length)
  return [...fromStages, ...fromAlways].map((c) => c.id)
}

export function buildSession(o: BuildOptions): SessionPlan {
  const due = dueCards(o)
  const fresh = freshCards(o)
  return { due, fresh, queue: [...due, ...fresh] }
}

export function startSession(plan: SessionPlan): SessionState {
  return { queue: plan.queue, shown: {} }
}

export function currentCard(s: SessionState): string | null {
  return s.queue[0] ?? null
}

function insertAt(list: readonly string[], index: number, id: string): string[] {
  const i = Math.min(index, list.length)
  return [...list.slice(0, i), id, ...list.slice(i)]
}

/**
 * Removes the answered card from the front of the queue.
 * wrong: the card returns as the 4th card at the latest.
 * A card still due now (box 1, same session) returns at the end.
 * A card already shown MAX_SHOWS times is left for the next session.
 */
export function advance(s: SessionState, grade: Grade, next: CardState, now: number): SessionState {
  const [id, ...rest] = s.queue
  if (id === undefined) return s
  const shown = { ...s.shown, [id]: (s.shown[id] ?? 0) + 1 }
  if (shown[id]! >= MAX_SHOWS) return { queue: rest, shown }
  if (grade === 'wrong') return { queue: insertAt(rest, RESHOW_WITHIN - 1, id), shown }
  if (isDue(next, now)) return { queue: [...rest, id], shown }
  return { queue: rest, shown }
}
