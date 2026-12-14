export const IN_TUNE_CENTS = 5
export const IN_TUNE_HOLD_MS = 600

export interface LockState {
  /** Time the pitch entered the in tune zone. Null while outside it. */
  since: number | null
  /** True once the pitch stayed in the zone for IN_TUNE_HOLD_MS. */
  locked: boolean
}

export const UNLOCKED: LockState = { since: null, locked: false }

export function isInTune(cents: number, tolerance: number = IN_TUNE_CENTS): boolean {
  return Math.abs(cents) <= tolerance
}

/** Advances the lock by one reading taken at time t (milliseconds). Leaving the zone restarts the clock. */
export function stepLock(
  state: LockState,
  cents: number,
  t: number,
  tolerance: number = IN_TUNE_CENTS,
  holdMs: number = IN_TUNE_HOLD_MS,
): LockState {
  if (!isInTune(cents, tolerance)) return UNLOCKED
  const since = state.since ?? t
  return { since, locked: t - since >= holdMs }
}

export type TuneHint = 'up' | 'down' | 'ok'

/** Flat pitches need tuning up, sharp ones down. */
export function tuneHint(cents: number, tolerance: number = IN_TUNE_CENTS): TuneHint {
  if (isInTune(cents, tolerance)) return 'ok'
  return cents < 0 ? 'up' : 'down'
}

export const HINT_TEXT: Record<TuneHint, string> = { up: 'Tune up', down: 'Tune down', ok: 'In tune' }
