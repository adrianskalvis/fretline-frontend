import { useState, type FormEvent } from 'react'
import { hasMusic, pastedSong } from '../../lib/songs/paste'
import { openSong } from './openSong'

const PLACEHOLDER = `[Verse]
G              D
Chord names on the line above the words
Em             C
or an ASCII tab: e|--0--2--3--|`

/** Converts a pasted plain text chord sheet into a song. Works without the Worker. */
export function PasteBox({ suggestedTitle }: { suggestedTitle: string }) {
  const [title, setTitle] = useState(suggestedTitle)
  const [artist, setArtist] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim() === '') return setError('Paste a chord sheet first.')
    const song = pastedSong(text, title, artist, Date.now())
    if (!hasMusic(song.sections ?? [])) {
      return setError('No chords or tab found. Put chord names on their own line above the lyrics.')
    }
    setError(null)
    openSong(song)
  }

  return (
    <form className="card stack paste-box" onSubmit={submit}>
      <div className="paste-fields">
        <label className="field">
          <span className="field-label">Title</span>
          <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.currentTarget.value)} />
        </label>
        <label className="field">
          <span className="field-label">Artist</span>
          <input className="input" value={artist} maxLength={120} onChange={(e) => setArtist(e.currentTarget.value)} />
        </label>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="paste-sheet">
          Chord sheet
        </label>
        <textarea
          id="paste-sheet"
          className="input"
          rows={10}
          spellCheck={false}
          placeholder={PLACEHOLDER}
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        <span className="field-hint">Labels like [Chorus] or "Verse 1:" start a section. Nothing is sent anywhere.</span>
      </div>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary">
          Open song
        </button>
      </div>
    </form>
  )
}
