import { useEffect, useRef } from 'react'

/**
 * Left hand keyboard map. Global keys (1-5, F, ?, Esc for overlays) live in App.
 * Pages register actions with useHotkeys. The most recently mounted handler set wins,
 * so a dialog opened over a page takes the keys while it is open.
 */
/** Window event that asks the Songs page to focus its search box (F key). */
export const FOCUS_SEARCH_EVENT = 'fretline:focus-search'

export type HotkeyAction ='prev' | 'next' | 'up' | 'down' | 'toggle' | 'escape'

export const ACTION_KEYS: Record<HotkeyAction, string> = {
  prev: 'q',
  next: 'e',
  up: 'w',
  down: 's',
  toggle: ' ',
  escape: 'Escape',
}

export type HotkeyMap = Partial<Record<HotkeyAction, () => void>> & {
  /** Extra single keys (lowercase letters or digits not used globally), for example { a: fn }. */
  keys?: Record<string, () => void>
}

const stack: { current: HotkeyMap }[] = []

export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function actionFor(key: string): HotkeyAction | null {
  const k = key.length === 1 ? key.toLowerCase() : key
  for (const [action, bound] of Object.entries(ACTION_KEYS)) if (bound === k) return action as HotkeyAction
  return null
}

/** Runs the top handler for the key. Returns true when something handled it. */
export function dispatchHotkey(e: KeyboardEvent): boolean {
  const top = stack[stack.length - 1]?.current
  if (!top) return false
  const action = actionFor(e.key)
  const fn = action ? top[action] : top.keys?.[e.key.toLowerCase()]
  if (!fn) return false
  fn()
  return true
}

export function useHotkeys(map: HotkeyMap): void {
  const ref = useRef(map)
  ref.current = map
  useEffect(() => {
    const entry = { get current() { return ref.current } }
    stack.push(entry)
    return () => {
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
    }
  }, [])
}

export const KEY_HELP: readonly [string, string][] = [
  ['1 to 5', 'Tuner, Chords, Songs, Learn, Settings'],
  ['Q / E', 'Previous / next (string, chord, card)'],
  ['W / S', 'Up / down (transpose, tempo, value)'],
  ['Space', 'Start or stop (tuner, metronome, scroll)'],
  ['M / T', 'Song metronome: start or stop, tap tempo'],
  ['F', 'Find a song'],
  ['Esc', 'Close or go back'],
  ['?', 'Show this list'],
]
