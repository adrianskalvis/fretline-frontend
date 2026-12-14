import { useMemo, useState } from 'react'
import type { SongKind, SourceId } from '@shared/types'
import { hrefFor } from '../../app/router'
import { useCollection } from '../../lib/storage/hooks'
import { KIND_LABELS, SOURCE_LABELS } from '../../lib/songs/display'
import { isSavedSong, readRecents, sortSaved, type SavedSong } from '../../lib/songs/library'

interface Row {
  id: string
  title: string
  artist: string
  kind: SongKind
  source: SourceId
  videoId?: string
}

function SongRow({ row }: { row: Row }) {
  return (
    <a className="list-item" href={hrefFor('songs', ['view', row.id], row.videoId ? { v: row.videoId } : {})}>
      <span className="song-row-text">
        <span className="song-group-title">{row.title}</span>
        <span className="muted small">{row.artist || SOURCE_LABELS[row.source]}</span>
      </span>
      <span className="badge">{KIND_LABELS[row.kind]}</span>
    </a>
  )
}

/** Saved songs, newest first, and the songs opened in this browser session. */
export function LibraryList() {
  const records = useCollection<SavedSong>('songs')
  const saved = useMemo(
    () =>
      sortSaved(records.filter((r) => isSavedSong(r.data))).map(({ data }): Row => ({
        id: data.song.id,
        title: data.song.title,
        artist: data.song.artist,
        kind: data.song.kind,
        source: data.song.source,
        ...(data.videoId ? { videoId: data.videoId } : {}),
      })),
    [records],
  )
  const [recents] = useState(readRecents)

  return (
    <>
      <h2 className="section-title">Saved songs</h2>
      {saved.length === 0 ? (
        <p className="muted small">No saved songs yet. Open a song and press Save.</p>
      ) : (
        <div className="list">
          {saved.map((row) => (
            <SongRow key={row.id} row={row} />
          ))}
        </div>
      )}
      {recents.length > 0 && (
        <>
          <h2 className="section-title">Recently opened</h2>
          <div className="list">
            {recents.map((row) => (
              <SongRow key={row.id} row={row} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
