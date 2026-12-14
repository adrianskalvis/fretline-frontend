import type { Route } from '../../app/router'
import { SongViewPage } from './SongViewPage'
import { SongsHome } from './SongsHome'
import { ApiSongPage } from './discover/ApiSongPage'
import { ArtistPage, CollectionPage } from './discover/ArtistPage'
import './songs.css'

/**
 * #/songs sākumlapa, #/songs/song/<id> dziesma no API, #/songs/artist/<id>, #/songs/collection/<id>,
 * #/songs/view/<song id> saglabāta vai ielīmēta dziesma.
 */
export function SongsPage({ route }: { route: Route }) {
  const [mode, id] = route.parts
  if (mode === 'view' && id) return <SongViewPage key={id} id={id} videoId={route.query.get('v')} />
  if (mode === 'song' && id) return <ApiSongPage key={id} id={id} />
  if (mode === 'artist' && id) return <ArtistPage key={id} id={id} />
  if (mode === 'collection' && id) return <CollectionPage key={id} id={id} />
  return <SongsHome />
}
