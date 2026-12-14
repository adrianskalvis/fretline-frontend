import { useEffect, useState } from 'react'
import type { Collection } from '@shared/types'
import { get, getAll, put, subscribe, type LiveRec } from './db'
import { DEFAULT_A4 } from '../music/notes'

/** Re-renders when the collection changes. */
export function useCollection<T>(c: Collection): LiveRec<T>[] {
  const [items, setItems] = useState(() => getAll<T>(c))
  useEffect(
    () =>
      subscribe((changed) => {
        if (changed === c || changed === 'all') setItems(getAll<T>(c))
      }),
    [c],
  )
  return items
}

export function useRecord<T>(c: Collection, id: string): T | undefined {
  const [value, setValue] = useState(() => get<T>(c, id))
  useEffect(() => {
    setValue(get<T>(c, id))
    return subscribe((changed) => {
      if (changed === c || changed === 'all') setValue(get<T>(c, id))
    })
  }, [c, id])
  return value
}

// ---------------------------------------------------------------------------
// Synced app settings: one record "main" in the settings collection.
// ---------------------------------------------------------------------------

export interface AppSettings {
  /** Tuner reference pitch, 430 to 450 Hz. */
  a4: number
  /** Selected tuning id (preset or custom). */
  tuningId: string
  /** Chord diagrams draw the low E string at the bottom (true) or top (false). */
  lowStringBottom: boolean
  /** Show tablature under the staff in lessons and songs. */
  showTab: boolean
  /** New cards per daily lesson session, 3 to 5. */
  newCardsPerDay: number
  /** Lessons listen through the microphone when allowed. */
  useMicInLessons: boolean
  /** Prefer flat names (Bb) over sharps (A#) where a key does not decide. */
  preferFlats: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  a4: DEFAULT_A4,
  tuningId: 'standard',
  lowStringBottom: true,
  showTab: true,
  newCardsPerDay: 4,
  useMicInLessons: true,
  preferFlats: false,
}

const SETTINGS_ID = 'main'

export function readSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...(get<Partial<AppSettings>>('settings', SETTINGS_ID) ?? {}) }
}

export function updateSettings(patch: Partial<AppSettings>): void {
  put('settings', SETTINGS_ID, { ...readSettings(), ...patch })
}

export function useSettings(): [AppSettings, (patch: Partial<AppSettings>) => void] {
  const stored = useRecord<Partial<AppSettings>>('settings', SETTINGS_ID)
  return [{ ...DEFAULT_SETTINGS, ...(stored ?? {}) }, updateSettings]
}
