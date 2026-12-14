/**
 * Types shared by the web app (web/) and the Cloudflare Worker (worker/).
 * Changing a type here changes the wire format of the Worker API.
 */

// ---------------------------------------------------------------------------
// Search and resolve
// ---------------------------------------------------------------------------

export type SourceId = 'ug' | 'guitartabs' | 'songsterr' | 'chordie' | 'paste'

/** chords: chord names over lyrics. tab: ASCII tablature. notation: note-level data (staff + tab). */
export type SongKind = 'chords' | 'tab' | 'notation'

export interface SearchResult {
  source: SourceId
  /** Source specific id, passed back to GET /song. */
  id: string
  title: string
  artist: string
  kind: SongKind
  /** 0 to 5 when the source has ratings. */
  rating?: number
  votes?: number
  /** Version number within the source (Ultimate Guitar "ver 2"). */
  version?: number
  /** Human readable extra, for example "Lead Melody, difficulty 4". */
  detail?: string
  url: string
}

/** Results for the same song (normalized artist + title) from all sources. */
export interface SearchGroup {
  key: string
  title: string
  artist: string
  results: SearchResult[]
}

export interface SearchResponse {
  query: string
  groups: SearchGroup[]
  /** Sources that failed or timed out, for a small notice in the UI. */
  failedSources: SourceId[]
}

export interface ResolveResponse {
  /** YouTube video id. Empty for every other link. */
  videoId: string
  /** Raw YouTube title, or the track name the link gave. */
  rawTitle: string
  channel: string
  /** Cleaned artist, empty when unknown. */
  artist: string
  /** Cleaned song title. */
  song: string
  /** Query string the app should pass to /search. */
  query: string
}

/** GET /tempo answer: a song's tempo looked up by artist and title. */
export interface TempoResponse {
  /** Beats per minute, or null when no source knows it. */
  bpm: number | null
  /** Where the number came from. */
  source: 'deezer' | null
  /** "Artist - Title" of the recording the number belongs to. */
  match?: string
}

// ---------------------------------------------------------------------------
// Song format
// ---------------------------------------------------------------------------

/** A chord name placed at a character column of the lyric text below it. */
export interface ChordToken {
  chord: string
  col: number
}

export type SheetLine =
  | { type: 'lyric'; text: string; chords: ChordToken[] }
  | { type: 'chords'; chords: ChordToken[] }
  | { type: 'tab'; lines: string[] }
  | { type: 'text'; text: string }
  | { type: 'blank' }

export interface SheetSection {
  /** "Verse 1", "Chorus", or "" for text before the first label. */
  label: string
  lines: SheetLine[]
}

/** Chord shape as sent by a source (Ultimate Guitar "applicature"). Same layout as the web ChordShape. */
export interface SourceChordShape {
  /** Absolute fret per string, index 0 = low E (6th string). -1 muted, 0 open. */
  frets: number[]
  /** 0 = no finger, 1 index, 2 middle, 3 ring, 4 pinky. Same order as frets. */
  fingers: number[]
  /** Absolute fret; from/to are indexes into frets, inclusive. */
  barres: { fret: number; from: number; to: number }[]
  baseFret: number
}

export interface NotationNote {
  /** Tab string number: 1 = high E ... 6 = low E. */
  string: number
  fret: number
  /** Continues the previous note with the same string (tie). */
  tie?: boolean
  /** Muted "x" note. */
  dead?: boolean
}

export interface NotationBeat {
  /** Note value denominator: 1 whole, 2 half, 4 quarter, 8, 16, 32, 64. */
  dur: 1 | 2 | 4 | 8 | 16 | 32 | 64
  dots?: number
  rest?: boolean
  /** Tuplet count when inside a tuplet, for example 3 for triplets. */
  tuplet?: number
  notes: NotationNote[]
}

export interface NotationMeasure {
  /** Time signature when it changes at this measure. */
  sig?: [number, number]
  /** First voice only. */
  beats: NotationBeat[]
}

export interface NotationTrackInfo {
  index: number
  name: string
  instrument: string
  difficulty?: number
  /** MIDI numbers, low string first. */
  tuning: number[]
}

export interface NotationTrack extends NotationTrackInfo {
  measures: NotationMeasure[]
  tempo?: number
}

export interface Song {
  /** `${source}:${sourceId}` plus `:t${track}` for notation tracks. */
  id: string
  source: SourceId
  sourceId: string
  sourceUrl: string
  title: string
  artist: string
  kind: SongKind
  key?: string
  capo?: number
  /** Beats per minute when the source gives one. */
  tempo?: number
  /** MIDI numbers, low string first. Omitted means standard tuning. */
  tuning?: number[]
  tuningName?: string
  /** For kind 'chords' and 'tab'. */
  sections?: SheetSection[]
  /** Shapes the source supplied, keyed by chord name. The app prefers its own library. */
  shapes?: Record<string, SourceChordShape[]>
  /** For kind 'notation': the loaded track and the list of all tracks. */
  track?: NotationTrack
  tracks?: NotationTrackInfo[]
  /** Other versions of the same song at the same source. */
  versions?: SearchResult[]
  fetchedAt: number
}

// ---------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------

export type Collection = 'cards' | 'songs' | 'favorites' | 'tunings' | 'settings' | 'progress'

export const COLLECTIONS: readonly Collection[] = [
  'cards',
  'songs',
  'favorites',
  'tunings',
  'settings',
  'progress',
]

export interface Rec<T = unknown> {
  id: string
  /** Milliseconds since epoch. Newest wins on merge. */
  updatedAt: number
  /** Tombstone. data is null when deleted. */
  deleted?: boolean
  data: T | null
}

export interface Snapshot {
  version: 1
  collections: Record<Collection, Record<string, Rec>>
}

export interface ApiErrorBody {
  error: string
  code: 'unauthorized' | 'bad-request' | 'not-found' | 'rate-limited' | 'upstream' | 'server'
}
