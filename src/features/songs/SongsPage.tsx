import type { Route } from '../../app/router'
import { SongViewPage } from './SongViewPage'
import { SongsHome } from './SongsHome'
import './songs.css'

/** "#/songs" is search and library; "#/songs/view/<song id>" is one song. */
export function SongsPage({ route }: { route: Route }) {
  const [mode, id] = route.parts
  if (mode === 'view' && id) return <SongViewPage key={id} id={id} videoId={route.query.get('v')} />
  return <SongsHome />
}
