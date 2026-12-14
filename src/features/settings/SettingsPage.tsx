import { useRef, useState } from 'react'
import type { Route } from '../../app/router'
import { KEY_HELP } from '../../app/keys'
import { useSettings } from '../../lib/storage/hooks'
import { MAX_A4, MIN_A4 } from '../../lib/music/notes'
import { downloadBackup, importBackup } from '../../lib/storage/backup'
import { useTheme, type ThemeChoice } from '../../lib/theme'
import './settings.css'

function Toggle(props: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="switch">
      <span>
        <span className="settings-label">{props.label}</span>
        {props.hint && <span className="field-hint settings-hint">{props.hint}</span>}
      </span>
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.currentTarget.checked)} />
    </label>
  )
}

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

function ThemePicker() {
  const [theme, setTheme] = useTheme()
  return (
    <div className="switch">
      <span>
        <span className="settings-label">Theme</span>
        <span className="field-hint settings-hint">System follows your device.</span>
      </span>
      <div className="segmented" role="group" aria-label="Theme">
        {THEMES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={theme === t.id ? 'is-active' : ''}
            aria-pressed={theme === t.id}
            onClick={() => setTheme(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function DisplayCard() {
  const [s, update] = useSettings()
  return (
    <section className="card" aria-labelledby="display-title">
      <h2 id="display-title" className="settings-card-title">
        Display
      </h2>
      <ThemePicker />
      <Toggle
        label="Low E string at the bottom"
        hint="Chord diagrams and fretboards. Off puts the high E at the bottom."
        checked={s.lowStringBottom}
        onChange={(v) => update({ lowStringBottom: v })}
      />
      <Toggle
        label="Show tab under notation"
        checked={s.showTab}
        onChange={(v) => update({ showTab: v })}
      />
      <Toggle
        label="Flat names (Bb) instead of sharps (A#)"
        checked={s.preferFlats}
        onChange={(v) => update({ preferFlats: v })}
      />
    </section>
  )
}

function LessonsCard() {
  const [s, update] = useSettings()
  return (
    <section className="card" aria-labelledby="lessons-title">
      <h2 id="lessons-title" className="settings-card-title">
        Lessons
      </h2>
      <div className="switch">
        <span className="settings-label">New cards per day</span>
        <div className="segmented" role="group" aria-label="New cards per day">
          {[3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={s.newCardsPerDay === n ? 'is-active' : ''}
              aria-pressed={s.newCardsPerDay === n}
              onClick={() => update({ newCardsPerDay: n })}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <Toggle
        label="Listen with the microphone"
        hint="Play answers on the guitar. Off answers by tapping."
        checked={s.useMicInLessons}
        onChange={(v) => update({ useMicInLessons: v })}
      />
    </section>
  )
}

function TunerCard() {
  const [s, update] = useSettings()
  const set = (v: number) => update({ a4: Math.min(MAX_A4, Math.max(MIN_A4, v)) })
  return (
    <section className="card" aria-labelledby="tuner-title">
      <h2 id="tuner-title" className="settings-card-title">
        Tuner
      </h2>
      <div className="switch">
        <span>
          <span className="settings-label">Reference A4</span>
          <span className="field-hint settings-hint">440 Hz is standard.</span>
        </span>
        <div className="row">
          <button type="button" className="btn btn-sm btn-icon" aria-label="Lower" onClick={() => set(s.a4 - 1)}>
            −
          </button>
          <span className="settings-value">{s.a4} Hz</span>
          <button type="button" className="btn btn-sm btn-icon" aria-label="Raise" onClick={() => set(s.a4 + 1)}>
            +
          </button>
        </div>
      </div>
    </section>
  )
}

function BackupCard() {
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const result = await importBackup(file)
    setMessage(
      result.ok
        ? { ok: true, text: `Imported ${result.records} records. Newer local records were kept.` }
        : { ok: false, text: result.error },
    )
    if (input.current) input.current.value = ''
  }

  return (
    <section className="card stack" aria-labelledby="backup-title">
      <h2 id="backup-title" className="settings-card-title">
        Backup
      </h2>
      <p className="muted small">Progress, saved songs, favorites and custom tunings in one file.</p>
      <div className="row">
        <button type="button" className="btn" onClick={downloadBackup}>
          Export file
        </button>
        <button type="button" className="btn" onClick={() => input.current?.click()}>
          Import file
        </button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => void onFile(e.currentTarget.files?.[0])}
        />
      </div>
      {message && <div className={`notice ${message.ok ? 'settings-ok' : 'notice-error'}`}>{message.text}</div>}
    </section>
  )
}

function KeysCard() {
  return (
    <section className="card" aria-labelledby="keys-title">
      <h2 id="keys-title" className="settings-card-title">
        Keyboard
      </h2>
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
    </section>
  )
}

export function SettingsPage(_props: { route: Route }) {
  return (
    <div className="page settings">
      <h1 className="page-title">Settings</h1>
      <div className="settings-grid">
        <DisplayCard />
        <LessonsCard />
        <TunerCard />
        <BackupCard />
        <KeysCard />
      </div>
      <p className="muted small settings-credits">
        Photos: <a href="https://unsplash.com/@danieljschwarz" target="_blank" rel="noreferrer">Daniel J. Schwarz</a>, Unsplash.
      </p>
    </div>
  )
}
