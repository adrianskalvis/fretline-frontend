import { useState } from 'react'
import { Hero } from '../../components/Hero/Hero'
import { LibraryList } from './LibraryList'
import { Discover } from './discover/Discover'
import { PasteBox } from './PasteBox'

/** Dziesmas no API, Paste chords un saglabātās dziesmas. */
export function SongsHome() {
  const [pasteOpen, setPasteOpen] = useState(false)

  return (
    <div className="page songs-home">
      <Hero title="Songs" subtitle="Chords to play by the lake, or anywhere else." />
      <Discover />

      <div className="row paste-toggle">
        <button type="button" className="btn" aria-expanded={pasteOpen} onClick={() => setPasteOpen((v) => !v)}>
          Paste chords
        </button>
        <span className="muted small">Turn any plain text chord sheet into a song.</span>
      </div>
      {pasteOpen && <PasteBox suggestedTitle="" />}

      <LibraryList />
    </div>
  )
}
