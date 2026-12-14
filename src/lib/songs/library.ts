import type { SearchResult, Song, SongKind, SourceId } from '@shared/types'
import { get, put, remove } from '../storage/db'

/** Record stored in the synced 'songs' collection, id = song.id. */
export interface SavedSong {
  song: Song
  videoId?: string
  transpose: number
  capo: number
  simplify: boolean
  savedAt: number
  /** Metronome tempo picked for this song. */
  bpm?: number
}

/** Checks a record read from storage, sync or a backup file before the UI touches it. */
export function isSavedSong(value: unknown): value is SavedSong {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<SavedSong>
  const s = v.song as Partial<Song> | undefined
  return (
    !!s &&
    typeof s === 'object' &&
    typeof s.id === 'string' &&
    typeof s.title === 'string' &&
    typeof s.artist === 'string' &&
    typeof s.kind === 'string' &&
    typeof s.source === 'string' &&
    typeof v.transpose === 'number' &&
    typeof v.capo === 'number' &&
    typeof v.simplify === 'boolean' &&
    typeof v.savedAt === 'number' &&
    (v.bpm === undefined || typeof v.bpm === 'number')
  )
}

/** The URL when it is a valid https link, else null. Keeps javascript: and data: URLs out of href. */
export function httpsUrl(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' ? parsed.href : null
  } catch {
    return null
  }
}

export interface RecentSong {
  id: string
  title: string
  artist: string
  kind: SongKind
  source: SourceId
  openedAt: number
  videoId?: string
  /** Pasted songs cannot be fetched again, so the recent entry keeps the whole song. */
  song?: Song
}

export const MAX_RECENTS = 10
const RECENTS_KEY = 'fretline:songs:recent'
const SOURCES: readonly SourceId[] = ['ug', 'guitartabs', 'songsterr', 'chordie', 'paste', 'fretline']

export interface SongRef {
  source: SourceId
  sourceId: string
  track?: number
}

/** Builds the id the Worker uses: "songsterr:478583:t0". */
export function songId(ref: SongRef): string {
  return `${ref.source}:${ref.sourceId}${ref.track === undefined ? '' : `:t${ref.track}`}`
}

/** Reverse of songId. Returns null when the text is not a song id. */
export function parseSongId(id: string): SongRef | null {
  const parts = id.split(':')
  const source = parts[0] as SourceId
  if (parts.length < 2 || !SOURCES.includes(source)) return null
  const last = parts[parts.length - 1]!
  const track = parts.length > 2 && /^t\d+$/.test(last) ? Number(last.slice(1)) : undefined
  const sourceId = parts.slice(1, track === undefined ? undefined : -1).join(':')
  if (sourceId === '') return null
  return track === undefined ? { source, sourceId } : { source, sourceId, track }
}

/** Newest first, one entry per song, at most MAX_RECENTS. */
export function addRecent(list: readonly RecentSong[], entry: RecentSong): RecentSong[] {
  return [entry, ...list.filter((r) => r.id !== entry.id)].slice(0, MAX_RECENTS)
}

export function recentEntry(song: Song, openedAt: number, videoId?: string): RecentSong {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    kind: song.kind,
    source: song.source,
    openedAt,
    ...(videoId ? { videoId } : {}),
    ...(song.source === 'paste' ? { song } : {}),
  }
}

function isRecent(value: unknown): value is RecentSong {
  if (typeof value !== 'object' || value === null) return false
  const r = value as Partial<RecentSong>
  return typeof r.id === 'string' && typeof r.title === 'string' && typeof r.openedAt === 'number'
}

export function readRecents(): RecentSong[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(RECENTS_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isRecent) : []
  } catch {
    return []
  }
}

/** Returns false when the browser refused the write (private mode, quota). */
export function writeRecents(list: readonly RecentSong[]): boolean {
  try {
    sessionStorage.setItem(RECENTS_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Songs opened in this page load, with the search context they came from.
// ---------------------------------------------------------------------------

interface Opened {
  song: Song
  videoId?: string
  /** Other results in the same search group, for the variation picker. */
  group: readonly SearchResult[]
}

const opened = new Map<string, Opened>()

export function rememberSong(song: Song, context: { videoId?: string; group?: readonly SearchResult[] } = {}): void {
  const before = opened.get(song.id)
  const videoId = context.videoId ?? before?.videoId
  opened.set(song.id, { song, group: context.group ?? before?.group ?? [], ...(videoId ? { videoId } : {}) })
  writeRecents(addRecent(readRecents(), recentEntry(song, Date.now(), videoId)))
}

export function recallSong(id: string): Opened | undefined {
  const inMemory = opened.get(id)
  if (inMemory) return inMemory
  const raw = get<unknown>('songs', id)
  const saved = isSavedSong(raw) ? raw : undefined
  if (saved) return { song: saved.song, group: [], ...(saved.videoId ? { videoId: saved.videoId } : {}) }
  const recent = readRecents().find((r) => r.id === id)
  return recent?.song ? { song: recent.song, group: [] } : undefined
}

export function forgetOpenedSongs(): void {
  opened.clear()
}

export function saveSong(record: SavedSong): void {
  put<SavedSong>('songs', record.song.id, record)
}

export function unsaveSong(id: string): void {
  remove('songs', id)
}

/** Newest saved first. */
export function sortSaved<T extends { data: SavedSong }>(records: readonly T[]): T[] {
  return [...records].sort((a, b) => b.data.savedAt - a.data.savedAt)
}
