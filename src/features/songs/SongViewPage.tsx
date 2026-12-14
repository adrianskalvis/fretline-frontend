import type { Song } from '@shared/types'
import { hrefFor } from '../../app/router'
import { embedUrl } from '../../lib/songs/display'
import { recallSong } from '../../lib/songs/library'
import { SongView } from './SongView'

interface Loaded {
  song: Song
  videoId?: string
}

/** Finds the song in memory, the saved library or this session's pasted songs. */
function findSong(id: string, videoId: string | null): Loaded | null {
  const known = recallSong(id)
  if (!known) return null
  const video = known.videoId ?? (embedUrl(videoId) ? videoId! : undefined)
  return { song: known.song, ...(video ? { videoId: video } : {}) }
}

export function SongViewPage({ id, videoId }: { id: string; videoId: string | null }) {
  const loaded = findSong(id, videoId)
  if (loaded) return <SongView {...loaded} />
  return (
    <div className="page">
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('songs')}>
          Back to songs
        </a>
      </div>
      <div className="notice notice-error" role="alert">
        This song is no longer on this device. Open it again from Songs or paste it again.
      </div>
    </div>
  )
}
