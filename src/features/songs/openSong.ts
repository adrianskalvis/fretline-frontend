import type { Song } from '@shared/types'
import { navigate, replaceRoute } from '../../app/router'
import { rememberSong } from '../../lib/songs/library'

/** Keeps the song in memory and opens its page. */
export function openSong(song: Song, context: { videoId?: string } = {}, replace = false): void {
  rememberSong(song, context)
  const query: Record<string, string> = context.videoId ? { v: context.videoId } : {}
  if (replace) replaceRoute('songs', ['view', song.id], query)
  else navigate('songs', ['view', song.id], query)
}
