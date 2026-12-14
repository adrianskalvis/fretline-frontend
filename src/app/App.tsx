import type { JSX } from 'react'
import { useEffect, useState } from 'react'
import { HOME, SECTIONS, hrefFor, navigate, useRoute, type Route, type Section } from './router'
import { FOCUS_SEARCH_EVENT, KEY_HELP, dispatchHotkey, isTypingTarget } from './keys'
import { KeyboardIcon, SECTION_ICONS } from './icons'
import { TunerPage } from '../features/tuner/TunerPage'
import { ChordsPage } from '../features/chords/ChordsPage'
import { lazyComponent } from './lazy'
import { STORAGE_ERROR_EVENT } from '../lib/storage/db'
import { LearnPage } from '../features/learn/LearnPage'

const SongsPage = lazyComponent(() => import('../features/songs/SongsPage').then((m) => m.SongsPage))

/** Sadaļa, kas vēl tiek pārnesta. */
function ComingSoon() {
  return (
    <div className="page">
      <p className="notice">This section is coming soon.</p>
    </div>
  )
}

const PAGES: Record<Section, (props: { route: Route }) => JSX.Element> = {
  tuner: TunerPage,
  chords: ChordsPage,
  songs: SongsPage,
  learn: LearnPage,
  settings: ComingSoon,
}

function useGlobalKeys(toggleHelp: () => void, closeHelp: () => boolean): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape' && closeHelp()) return e.preventDefault()
      if (isTypingTarget(e.target)) {
        if (e.key === 'Escape') (e.target as HTMLElement).blur()
        return
      }
      const section = SECTIONS.find((s) => s.key === e.key)
      if (section) {
        e.preventDefault()
        return navigate(section.id)
      }
      if (e.key === '?') {
        e.preventDefault()
        return toggleHelp()
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        if (!location.hash.startsWith('#/songs')) navigate('songs')
        setTimeout(() => window.dispatchEvent(new Event(FOCUS_SEARCH_EVENT)), 0)
        return
      }
      if (dispatchHotkey(e)) e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleHelp, closeHelp])
}

/** True after localStorage refused a write in this page session. */
function useStorageError(): boolean {
  const [full, setFull] = useState(false)
  useEffect(() => {
    const onError = () => setFull(true)
    window.addEventListener(STORAGE_ERROR_EVENT, onError)
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, onError)
  }, [])
  return full
}

function Nav({ current, onHelp }: { current: Section; onHelp: () => void }) {
  return (
    <nav className="nav" aria-label="Sections">
      <div className="nav-brand" aria-hidden="true">
        Fretline
      </div>
      {SECTIONS.map((s) => {
        const Icon = SECTION_ICONS[s.id]
        const active = s.id === current
        return (
          <a
            key={s.id}
            className={`nav-item${active ? ' is-active' : ''}`}
            href={hrefFor(s.id)}
            aria-current={active ? 'page' : undefined}
            title={`${s.label} (${s.key})`}
          >
            <Icon />
            <span className="nav-label">{s.label}</span>
            <kbd className="nav-key">{s.key}</kbd>
          </a>
        )
      })}
      <button type="button" className="nav-item nav-help" onClick={onHelp} title="Keyboard keys (?)">
        <KeyboardIcon />
        <span className="nav-label">Keys</span>
      </button>
    </nav>
  )
}

function KeyHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Keyboard keys" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h2 className="dialog-title">Keyboard</h2>
        <table className="key-table">
          <tbody>
            {KEY_HELP.map(([k, what]) => (
              <tr key={k}>
                <td>
                  <kbd>{k}</kbd>
                </td>
                <td>{what}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}

export function App() {
  const route = useRoute()
  const [help, setHelp] = useState(false)
  const toggleHelp = () => setHelp((h) => !h)
  const closeHelp = () => {
    if (!help) return false
    setHelp(false)
    return true
  }
  useGlobalKeys(toggleHelp, closeHelp)

  useEffect(() => {
    if (!location.hash) history.replaceState(null, '', hrefFor(HOME))
  }, [])

  const storageFull = useStorageError()

  const Page = PAGES[route.section]
  return (
    <div className="app">
      <Nav current={route.section} onHelp={toggleHelp} />
      <main className="main" id="main">
        {storageFull && (
          <div className="page storage-banner">
            <div className="notice notice-error" role="alert">
              This browser's storage is full, so recent changes will be lost on reload. Remove some saved songs
              or export a backup in Settings.
            </div>
          </div>
        )}
        <Page route={route} />
      </main>
      {help && <KeyHelp onClose={() => setHelp(false)} />}
    </div>
  )
}
