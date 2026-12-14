import { useEffect, useState } from 'react'

export type Section = 'tuner' | 'chords' | 'songs' | 'learn' | 'settings'

export const SECTIONS: readonly { id: Section; label: string; key: string }[] = [
  { id: 'tuner', label: 'Tuner', key: '1' },
  { id: 'chords', label: 'Chords', key: '2' },
  { id: 'songs', label: 'Songs', key: '3' },
  { id: 'learn', label: 'Learn', key: '4' },
  { id: 'settings', label: 'Settings', key: '5' },
]

export const HOME: Section = 'learn'

export interface Route {
  section: Section
  /** Path parts after the section: "#/chords/C/m7" gives ["C", "m7"]. */
  parts: string[]
  query: URLSearchParams
}

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '')
  const [path = '', qs = ''] = clean.split('?')
  const [first = '', ...rest] = path.split('/').filter(Boolean)
  const section = SECTIONS.some((s) => s.id === first) ? (first as Section) : HOME
  try {
    return { section, parts: rest.map(decodeURIComponent), query: new URLSearchParams(qs) }
  } catch {
    // A broken escape such as "%E0%A4%A" would throw URIError and blank the page.
    return { section: HOME, parts: [], query: new URLSearchParams() }
  }
}

/** navigate('chords', ['C', 'm7'], { pos: '2' }) sets "#/chords/C/m7?pos=2". */
export function hrefFor(section: Section, parts: string[] = [], query: Record<string, string> = {}): string {
  const path = [section, ...parts.map(encodeURIComponent)].join('/')
  const qs = new URLSearchParams(query).toString()
  return `#/${path}${qs ? `?${qs}` : ''}`
}

export function navigate(section: Section, parts: string[] = [], query: Record<string, string> = {}): void {
  location.hash = hrefFor(section, parts, query)
}

/** Replaces the current hash without a history entry. */
export function replaceRoute(section: Section, parts: string[] = [], query: Record<string, string> = {}): void {
  history.replaceState(null, '', hrefFor(section, parts, query))
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
