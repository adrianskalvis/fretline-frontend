import type { Song } from '@shared/types'
import { DEFAULT_BPM, clampBpm } from '../../lib/audio/tempo'
import { SOURCE_LABELS } from '../../lib/songs/display'

export interface SongTempo {
  /** The tempo Reset goes back to. */
  bpm: number
  /** Where it came from, for the label: "from Fretline", "default, no tempo found". */
  origin: string
  /** Kept for the metronome label. Always false now: there is no lookup. */
  looking: boolean
}

/** The song's default tempo: the song's own number, else 100 BPM. */
export function useSongTempo(song: Song): SongTempo {
  const own = song.tempo ?? song.track?.tempo
  if (own !== undefined) return { bpm: clampBpm(own), origin: `from ${SOURCE_LABELS[song.source]}`, looking: false }
  return { bpm: DEFAULT_BPM, origin: 'default, no tempo found', looking: false }
}
