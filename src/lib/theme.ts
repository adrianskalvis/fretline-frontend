import { useEffect, useState } from 'react'

/** Gaišā, tumšā vai sistēmas tēma. Glabājas tikai šajā pārlūkā. */
export type ThemeChoice = 'light' | 'dark' | 'system'

const KEY = 'fretline:theme'
const CHANGE_EVENT = 'fretline:theme-change'
const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export function readTheme(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

/** Ieliek data-theme atribūtu uz <html>, lai CSS mainīgie nomainās. */
export function applyTheme(choice: ThemeChoice = readTheme()): void {
  const dark = choice === 'dark' || (choice === 'system' && darkQuery()?.matches === true)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color || '#f5f7f4')
}

export function setTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Glabātuve nav pieejama: tēma paliek līdz lapas pārlādei.
  }
  applyTheme(choice)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Seko sistēmas tēmai, ja izvēlēts "system". */
export function watchSystemTheme(): () => void {
  const query = darkQuery()
  if (!query) return () => {}
  const onChange = () => {
    if (readTheme() === 'system') applyTheme('system')
  }
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [theme, setState] = useState(readTheme)
  useEffect(() => {
    const onChange = () => setState(readTheme())
    window.addEventListener(CHANGE_EVENT, onChange)
    return () => window.removeEventListener(CHANGE_EVENT, onChange)
  }, [])
  return [theme, setTheme]
}
