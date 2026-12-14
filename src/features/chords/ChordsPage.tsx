import { useState } from 'react'
import type { Route } from '../../app/router'
import { DEFAULT_FILTER, type ChordFilter } from '../../lib/chords/filter'
import { ChordDetail } from './ChordDetail'
import { ChordList } from './ChordList'
import './chords.css'

/**
 * #/chords shows the library, #/chords/<name>?pos=<n> one chord.
 * The filter lives here, so it survives opening a chord and coming back.
 */
export function ChordsPage({ route }: { route: Route }) {
  const [filter, setFilter] = useState<ChordFilter>(DEFAULT_FILTER)
  // A slash chord arrives as one encoded part ("C%2FE"); a hand typed "#/chords/C/E" arrives as two.
  const name = route.parts.join('/')
  if (name !== '') return <ChordDetail key={name} name={name} pos={route.query.get('pos')} />
  return <ChordList filter={filter} onFilter={setFilter} />
}
