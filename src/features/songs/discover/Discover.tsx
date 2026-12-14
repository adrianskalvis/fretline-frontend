import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FOCUS_SEARCH_EVENT } from '../../../app/keys'
import { hrefFor, navigate } from '../../../app/router'
import { ApiView } from '../../../components/ApiState/ApiState'
import { getHome, getSongs } from '../../../lib/api/fretline'
import { DIFFICULTY_LABELS, type ApiHome, type ApiSongListItem, type Difficulty } from '../../../lib/api/types'
import { useApi } from '../../../lib/api/useApi'
import { SongGrid } from './SongCard'
import './discover.css'

const DIFFICULTIES = Object.keys(DIFFICULTY_LABELS) as Difficulty[]

/** "Dziesma nedēļā" ar vāku un audio. */
function FeaturedSong({ song }: { song: ApiSongListItem }) {
  return (
    <a className="featured-song card card-link" href={hrefFor('songs', ['song', String(song.id)])}>
      <img className="featured-cover" src={song.cover_url ?? './images/gosau-wide-1200.webp'} alt="" />
      <span>
        <span className="featured-label small">Song of the week</span>
        <span className="featured-title">{song.title}</span>
        <span className="muted">{song.artist.name}</span>
        <span className="badge">{DIFFICULTY_LABELS[song.difficulty]}</span>
      </span>
    </a>
  )
}

function HomeSections({ home }: { home: ApiHome }) {
  const surprise = () => {
    const all = [...home.popular, ...home.newest]
    const pick = all[Math.floor(Math.random() * all.length)]
    if (pick) navigate('songs', ['song', String(pick.id)])
  }
  return (
    <>
      {home.featured && <FeaturedSong song={home.featured} />}
      <div className="row discover-head">
        <h2 className="section-title">Popular</h2>
        <button type="button" className="btn btn-sm" onClick={surprise}>
          Surprise me
        </button>
      </div>
      <SongGrid songs={home.popular} />
      <h2 className="section-title">New</h2>
      <SongGrid songs={home.newest} />
      {home.collections.length > 0 && (
        <>
          <h2 className="section-title">Collections</h2>
          <div className="song-grid">
            {home.collections.map((c) => (
              <a key={c.id} className="card card-link collection-card" href={hrefFor('songs', ['collection', String(c.id)])}>
                <img className="song-card-cover" src={c.cover_url ?? './images/gosau-wide-1200.webp'} alt="" loading="lazy" />
                <span className="song-card-body">
                  <span className="song-card-title">{c.title}</span>
                  <span className="muted small">{c.songs_count} songs</span>
                </span>
              </a>
            ))}
          </div>
        </>
      )}
    </>
  )
}

/** Meklēšana un filtri. Bez meklēšanas rāda sākuma sadaļas no /api/home. */
export function Discover() {
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const filtering = query !== '' || difficulty !== ''
  const [home, retryHome] = useApi(getHome, 'home')
  const [results, retryResults] = useApi(() => getSongs({ q: query, difficulty, sort: 'popular' }), `${query}|${difficulty}`)

  useEffect(() => {
    const focus = () => inputRef.current?.focus()
    window.addEventListener(FOCUS_SEARCH_EVENT, focus)
    return () => window.removeEventListener(FOCUS_SEARCH_EVENT, focus)
  }, [])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setQuery(input.trim())
  }

  return (
    <section className="discover">
      <form className="song-search" role="search" onSubmit={submit}>
        <input
          ref={inputRef}
          className="input"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Find a song"
          placeholder="Song or artist"
          value={input}
          onChange={(e) => setInput(e.currentTarget.value)}
        />
        <button type="submit" className="btn btn-primary">
          Search <kbd className="hint">F</kbd>
        </button>
      </form>
      <div className="chips" role="group" aria-label="Difficulty">
        <button type="button" className={`chip${difficulty === '' ? ' is-active' : ''}`} onClick={() => setDifficulty('')}>
          All
        </button>
        {DIFFICULTIES.map((d) => (
          <button key={d} type="button" className={`chip${difficulty === d ? ' is-active' : ''}`} onClick={() => setDifficulty(d)}>
            {DIFFICULTY_LABELS[d]}
          </button>
        ))}
      </div>
      {filtering ? (
        <ApiView state={results} retry={retryResults}>
          {(songs) => (
            <>
              <h2 className="section-title">{query ? `Results for "${query}"` : 'Songs'}</h2>
              <SongGrid songs={songs} />
            </>
          )}
        </ApiView>
      ) : (
        <ApiView state={home} retry={retryHome}>
          {(data) => <HomeSections home={data} />}
        </ApiView>
      )}
    </section>
  )
}
