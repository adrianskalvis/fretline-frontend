import { useState } from 'react'
import { LibraryList } from './LibraryList'
import { PasteBox } from './PasteBox'

/** Paste box and the saved library. */
export function SongsHome() {
  const [pasteOpen, setPasteOpen] = useState(false)

  return (
    <div className="page songs-home">
      <h1 className="page-title">Songs</h1>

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
