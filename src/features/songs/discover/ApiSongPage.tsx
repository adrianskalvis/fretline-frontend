import { useEffect } from 'react'
import { Cover } from '../../../components/Cover/Cover'
import { hrefFor } from '../../../app/router'
import { ApiView } from '../../../components/ApiState/ApiState'
import { apiSong, apiVideoId, getSong } from '../../../lib/api/fretline'
import { DIFFICULTY_LABELS, type ApiSong } from '../../../lib/api/types'
import { useApi } from '../../../lib/api/useApi'
import { rememberSong } from '../../../lib/songs/library'
import { SongView } from '../SongView'
import './discover.css'

/** Strumming kā bultiņas: "D DU UDU" → ↓ ↓↑ ↑↓↑. */
function arrows(pattern: string): string {
  return pattern.replace(/D/gi, '↓').replace(/U/gi, '↑')
}

/** Admina pievienotā informācija virs akordiem: vāks, grūtība, strumming, audio. */
function SongExtras({ data }: { data: ApiSong }) {
  return (
    <div className="song-extras card">
      <Cover className="song-extras-cover" src={data.cover_url} />
      <div className="stack">
        <p className="song-extras-meta small">
          <a href={hrefFor('songs', ['artist', String(data.artist.id)])}>More by {data.artist.name}</a>
          <span className="badge">{DIFFICULTY_LABELS[data.difficulty]}</span>
          {data.genre && <span>{data.genre}</span>}
          {data.year && <span>{data.year}</span>}
          {data.tempo && <span>{data.tempo} BPM</span>}
        </p>
        {data.strumming && (
          <p className="song-strum">
            <span className="muted small">Strumming</span> <span className="song-strum-arrows">{arrows(data.strumming)}</span>
          </p>
        )}
        {data.audio_url && <audio className="song-audio" controls preload="none" src={data.audio_url} />}
      </div>
    </div>
  )
}

function Loaded({ data }: { data: ApiSong }) {
  const song = apiSong(data)
  const videoId = apiVideoId(data)
  useEffect(() => rememberSong(song, videoId ? { videoId } : {}), [song.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return <SongView song={song} {...(videoId ? { videoId } : {})} extra={<SongExtras data={data} />} />
}

/** #/songs/song/<id>: dziesma no Laravel API. */
export function ApiSongPage({ id }: { id: string }) {
  const [state, retry] = useApi(() => getSong(id), id)
  if (state.status === 'ready') return <Loaded data={state.data} />
  return (
    <div className="page">
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('songs')}>
          Back to songs
        </a>
      </div>
      <ApiView state={state} retry={retry}>
        {() => null}
      </ApiView>
    </div>
  )
}
