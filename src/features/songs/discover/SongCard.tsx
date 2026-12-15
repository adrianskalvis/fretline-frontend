import { hrefFor } from '../../../app/router'
import { Cover } from '../../../components/Cover/Cover'
import { DIFFICULTY_LABELS, type ApiSongListItem } from '../../../lib/api/types'

/** Viena dziesma sarakstā: vāks, nosaukums, mākslinieks, grūtība. */
export function SongCard({ song }: { song: ApiSongListItem }) {
  return (
    <a className="card card-link song-card" href={hrefFor('songs', ['song', String(song.id)])}>
      <Cover className="song-card-cover" src={song.cover_url} lazy />
      <span className="song-card-body">
        <span className="song-card-title">{song.title}</span>
        <span className="muted small">{song.artist.name}</span>
        <span className="song-card-meta small">
          <span className="badge">{DIFFICULTY_LABELS[song.difficulty]}</span>
          {song.key && <span>Key {song.key}</span>}
          <span>{song.views} views</span>
        </span>
      </span>
    </a>
  )
}

export function SongGrid({ songs }: { songs: readonly ApiSongListItem[] }) {
  if (songs.length === 0) return <p className="muted">No songs here yet.</p>
  return (
    <div className="song-grid">
      {songs.map((song) => (
        <SongCard key={song.id} song={song} />
      ))}
    </div>
  )
}
