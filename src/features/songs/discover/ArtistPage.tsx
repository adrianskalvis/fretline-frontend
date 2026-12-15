import { hrefFor } from '../../../app/router'
import { Cover } from '../../../components/Cover/Cover'
import { ApiView } from '../../../components/ApiState/ApiState'
import { getArtist, getCollection } from '../../../lib/api/fretline'
import { useApi } from '../../../lib/api/useApi'
import { SongGrid } from './SongCard'
import './discover.css'

function BackLink() {
  return (
    <div className="page-head">
      <a className="btn btn-sm" href={hrefFor('songs')}>
        Back to songs
      </a>
    </div>
  )
}

/** #/songs/artist/<id> */
export function ArtistPage({ id }: { id: string }) {
  const [state, retry] = useApi(() => getArtist(id), `artist-${id}`)
  return (
    <div className="page">
      <BackLink />
      <ApiView state={state} retry={retry}>
        {(artist) => (
          <>
            <header className="artist-head">
              <Cover className="artist-photo" src={artist.photo_url} fallback={null} />
              <div>
                <h1 className="page-title">{artist.name}</h1>
                {artist.bio && <p className="muted pre-line">{artist.bio}</p>}
              </div>
            </header>
            <SongGrid songs={artist.songs} />
          </>
        )}
      </ApiView>
    </div>
  )
}

/** #/songs/collection/<id> */
export function CollectionPage({ id }: { id: string }) {
  const [state, retry] = useApi(() => getCollection(id), `collection-${id}`)
  return (
    <div className="page">
      <BackLink />
      <ApiView state={state} retry={retry}>
        {(collection) => (
          <>
            <h1 className="page-title">{collection.title}</h1>
            <p className="muted pre-line">{collection.description}</p>
            <SongGrid songs={collection.songs ?? []} />
          </>
        )}
      </ApiView>
    </div>
  )
}
