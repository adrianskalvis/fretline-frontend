import { useEffect, useRef, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate, replaceRoute } from '../../app/router'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import type { ChordEntry } from '../../components/ChordDiagram/types'
import { shapeToMidi, strum } from '../../lib/audio/synth'
import { positionIndex } from '../../lib/chords/filter'
import { chordNotes, findChord, shapeText } from '../../lib/chords/library'
import { STANDARD } from '../../lib/music/tunings'
import { useSettings } from '../../lib/storage/hooks'
import { setFavorite, useFavorites } from './favorites'

interface DetailProps {
  /** Chord name from the route, any spelling ("Db", "Cmin7"). */
  name: string
  /** "pos" query value, 1 based. */
  pos: string | null
}

export function ChordDetail({ name, pos }: DetailProps) {
  const entry = findChord(name)
  const back = () => navigate('chords')
  if (!entry) return <NotFound name={name} onBack={back} />
  return <Detail entry={entry} index={positionIndex(pos, entry.shapes.length)} onBack={back} />
}

function NotFound({ name, onBack }: { name: string; onBack: () => void }) {
  useHotkeys({ escape: onBack })
  return (
    <div className="page chords-page">
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('chords')}>
          Back <kbd>Esc</kbd>
        </a>
      </div>
      <div className="notice">
        The library has no chord named "{name}". Go back and search by name, for example Am or F#m7.
      </div>
    </div>
  )
}

function Detail({ entry, index, onBack }: { entry: ChordEntry; index: number; onBack: () => void }) {
  const [settings] = useSettings()
  const [soundError, setSoundError] = useState<string | null>(null)
  const favorites = useFavorites()
  const count = entry.shapes.length
  const shape = entry.shapes[index]!
  const isFavorite = favorites.names.has(entry.name)

  // Positions wrap around, so Q on the first position opens the last one.
  const go = (next: number) => replaceRoute('chords', [entry.name], { pos: String(((next + count) % count) + 1) })
  const play = () => {
    try {
      strum(shapeToMidi(shape.frets, STANDARD.notes), { a4: settings.a4 })
      setSoundError(null)
    } catch {
      setSoundError('Sound could not start in this browser. Check that audio is allowed for this page.')
    }
  }

  useHotkeys({ prev: () => go(index - 1), next: () => go(index + 1), toggle: play, escape: onBack })

  return (
    <div className="page chords-page">
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('chords')}>
          Back <kbd>Esc</kbd>
        </a>
        <button
          type="button"
          className={`btn btn-sm${isFavorite ? ' btn-primary' : ''}`}
          aria-pressed={isFavorite}
          onClick={() => setFavorite(entry.name, !isFavorite)}
        >
          {isFavorite ? '★ Favorite' : '☆ Favorite'}
        </button>
      </div>

      <div className="chord-hero">
        <ChordDiagram name={entry.name} shape={shape} size="lg" lowStringBottom={settings.lowStringBottom} />
      </div>

      <dl className="chord-facts">
        <div>
          <dt>Notes</dt>
          <dd>{chordNotes(entry, shape, STANDARD.notes).join(' ')}</dd>
        </div>
        <div>
          <dt>Frets, low E first</dt>
          <dd className="chord-frets">{shapeText(shape)}</dd>
        </div>
        <div>
          <dt>Level</dt>
          <dd>{entry.level === 'basic' ? 'Basic' : 'Advanced'}</dd>
        </div>
      </dl>

      <div className="chord-controls">
        <button type="button" className="btn" disabled={count < 2} onClick={() => go(index - 1)} aria-label="Previous position">
          ‹ <kbd>Q</kbd>
        </button>
        <span className="chord-position" aria-live="polite">
          Position {index + 1} of {count}
        </span>
        <button type="button" className="btn" disabled={count < 2} onClick={() => go(index + 1)} aria-label="Next position">
          <kbd>E</kbd> ›
        </button>
        <button type="button" className="btn btn-primary" onClick={play}>
          Play <kbd>Space</kbd>
        </button>
      </div>
      {soundError && <div className="notice notice-error">{soundError}</div>}

      <h2 className="section-title">All positions</h2>
      <PositionStrip entry={entry} index={index} lowStringBottom={settings.lowStringBottom} onSelect={go} />
    </div>
  )
}

interface StripProps {
  entry: ChordEntry
  index: number
  lowStringBottom: boolean
  onSelect: (index: number) => void
}

/** Horizontal scroll-snap list of every voicing. The current one scrolls into view. */
function PositionStrip({ entry, index, lowStringBottom, onSelect }: StripProps) {
  const current = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    current.current?.scrollIntoView?.({ inline: 'center', block: 'nearest' })
  }, [index])
  return (
    <div className="chord-strip chord-positions">
      {entry.shapes.map((shape, i) => (
        <button
          key={i}
          ref={i === index ? current : undefined}
          type="button"
          className={`chord-cell${i === index ? ' is-current' : ''}`}
          aria-pressed={i === index}
          aria-label={`Position ${i + 1} of ${entry.shapes.length}`}
          onClick={() => onSelect(i)}
        >
          <ChordDiagram name={entry.name} shape={shape} size="md" hideName lowStringBottom={lowStringBottom} />
          <span className="chord-cell-label">
            {i + 1} · fret {shape.baseFret}
          </span>
        </button>
      ))}
    </div>
  )
}
