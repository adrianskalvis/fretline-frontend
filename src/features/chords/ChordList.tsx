import { useState } from 'react'
import { hrefFor } from '../../app/router'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import type { ChordEntry, ChordLevel } from '../../components/ChordDiagram/types'
import { filterChords, typeLabel, typesForLevel, withLevel, type ChordFilter } from '../../lib/chords/filter'
import { ROOTS } from '../../lib/chords/library'
import { useSettings } from '../../lib/storage/hooks'
import { useFavorites } from './favorites'
import { ChordTips } from './ChordTips'

/** Diagrams drawn at once. "Show more" adds another page, so 500 advanced chords never render together. */
const PAGE_SIZE = 48

const LEVELS: readonly { id: ChordLevel; label: string }[] = [
  { id: 'basic', label: 'Basic' },
  { id: 'advanced', label: 'Advanced' },
]

interface ListProps {
  filter: ChordFilter
  onFilter: (next: ChordFilter) => void
}

export function ChordList({ filter, onFilter }: ListProps) {
  const [settings] = useSettings()
  const [limit, setLimit] = useState(PAGE_SIZE)
  const favorites = useFavorites()
  const searching = filter.query.trim() !== ''
  const chords = filterChords(filter)
  const shown = chords.slice(0, limit)
  const change = (next: ChordFilter) => {
    setLimit(PAGE_SIZE)
    onFilter(next)
  }

  return (
    <div className="page chords-page">
      <h1 className="page-title">Chords</h1>
      <input
        className="input"
        type="search"
        placeholder="Search by name, for example F#m7"
        aria-label="Search chords by name"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={filter.query}
        onChange={(e) => change({ ...filter, query: e.currentTarget.value })}
      />

      {!searching && <Filters filter={filter} onFilter={change} />}

      <ChordTips />
      <h2 className="section-title">Favorites</h2>
      {favorites.entries.length === 0 ? (
        <p className="muted small">No favorites yet. Open a chord and choose Favorite.</p>
      ) : (
        <div className="chord-strip">
          {favorites.entries.map((entry) => (
            <ChordCell key={entry.name} entry={entry} lowStringBottom={settings.lowStringBottom} />
          ))}
        </div>
      )}

      <h2 className="section-title">
        {searching ? `Results for "${filter.query.trim()}"` : `${filter.level === 'basic' ? 'Basic' : 'Advanced'} chords`}
        {chords.length > 0 && ` (${chords.length})`}
      </h2>
      {chords.length === 0 ? (
        <div className="empty">
          {searching
            ? `No chord starts with "${filter.query.trim()}". Try a name like Am, G7 or F#m7.`
            : 'No chord matches these filters. Choose another root or type.'}
        </div>
      ) : (
        <div className="chord-grid">
          {shown.map((entry) => (
            <ChordCell key={entry.name} entry={entry} lowStringBottom={settings.lowStringBottom} />
          ))}
        </div>
      )}
      {chords.length > shown.length && (
        <div className="chords-more">
          <button type="button" className="btn" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Show more ({chords.length - shown.length} left)
          </button>
        </div>
      )}
    </div>
  )
}

function Filters({ filter, onFilter }: ListProps) {
  const types = typesForLevel(filter.level)
  return (
    <div className="chords-filters">
      <div className="segmented" role="group" aria-label="Level">
        {LEVELS.map((level) => (
          <button
            key={level.id}
            type="button"
            className={filter.level === level.id ? 'is-active' : ''}
            aria-pressed={filter.level === level.id}
            onClick={() => onFilter(withLevel(filter, level.id))}
          >
            {level.label}
          </button>
        ))}
      </div>
      <ChipRow
        label="Root"
        options={ROOTS.map((root) => ({ id: root, label: root }))}
        selected={filter.root}
        onSelect={(root) => onFilter({ ...filter, root })}
      />
      <ChipRow
        label="Type"
        options={types.map((type) => ({ id: type, label: typeLabel(type) }))}
        selected={filter.type}
        onSelect={(type) => onFilter({ ...filter, type })}
      />
    </div>
  )
}

interface ChipRowProps {
  label: string
  options: readonly { id: string; label: string }[]
  selected: string | null
  onSelect: (id: string | null) => void
}

/** One row of chips with "All" first. Choosing the active chip again clears it. */
function ChipRow({ label, options, selected, onSelect }: ChipRowProps) {
  return (
    <div className="chips" role="group" aria-label={label}>
      <button
        type="button"
        className={`chip${selected === null ? ' is-active' : ''}`}
        aria-pressed={selected === null}
        onClick={() => onSelect(null)}
      >
        All
      </button>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`chip${selected === option.id ? ' is-active' : ''}`}
          aria-pressed={selected === option.id}
          onClick={() => onSelect(selected === option.id ? null : option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function ChordCell({ entry, lowStringBottom }: { entry: ChordEntry; lowStringBottom: boolean }) {
  const shape = entry.shapes[0]
  if (!shape) return null
  return (
    <a className="chord-cell" href={hrefFor('chords', [entry.name])} aria-label={`${entry.name}, ${entry.shapes.length} positions`}>
      <ChordDiagram name={entry.name} shape={shape} size="md" lowStringBottom={lowStringBottom} />
    </a>
  )
}
