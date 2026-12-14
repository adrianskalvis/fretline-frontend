import type { Song } from '@shared/types'
import { pastedSong } from '../songs/paste'
import { youTubeId } from '../songs/links'
import type { ApiArtist, ApiChordTip, ApiCollection, ApiCourse, ApiCourseListItem, ApiGenre, ApiHome, ApiLesson, ApiSong, ApiSongListItem } from './types'

/** Laravel API adrese no .env (VITE_API_URL). */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api').replace(/\/$/, '')

/** Viens GET pieprasījums. Laravel API Resource atbildi ieliek laukā "data". */
async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) {
    throw new Error(response.status === 404 ? 'Not found.' : 'The Fretline server answered with an error.')
  }
  const json = await response.json()
  return json.data as T
}

export interface SongFilters {
  q?: string
  genre?: string
  difficulty?: string
  key?: string
  sort?: 'popular' | 'new' | 'title'
}

export const getHome = () => request<ApiHome>('/home')
export const getGenres = () => request<ApiGenre[]>('/genres')
export const getSong = (id: number | string) => request<ApiSong>(`/songs/${id}`)
export const getArtist = (id: number | string) => request<ApiArtist>(`/artists/${id}`)
export const getCollections = () => request<ApiCollection[]>('/collections')
export const getCollection = (id: number | string) => request<ApiCollection>(`/collections/${id}`)
export const getCourses = () => request<ApiCourseListItem[]>('/courses')
export const getCourse = (id: number | string) => request<ApiCourse>(`/courses/${id}`)
export const getLesson = (id: number | string) => request<ApiLesson>(`/lessons/${id}`)
export const getChordTips = () => request<ApiChordTip[]>('/chord-tips')

export function getSongs(filters: SongFilters = {}): Promise<ApiSongListItem[]> {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(filters)) {
    if (value) params.set(name, value)
  }
  const qs = params.toString()
  return request<ApiSongListItem[]>(`/songs${qs ? `?${qs}` : ''}`)
}

/** Pārvērš API dziesmu lietotnes Song formā ar to pašu parseri, ko izmanto Paste chords. */
export function apiSong(data: ApiSong, now = Date.now()): Song {
  const base = pastedSong(data.sheet, data.title, data.artist.name, now)
  return {
    ...base,
    id: `fretline:${data.id}`,
    source: 'fretline',
    sourceId: String(data.id),
    ...(data.key ? { key: data.key } : {}),
    capo: data.capo,
    ...(data.tempo ? { tempo: data.tempo } : {}),
  }
}

/** YouTube video id no admina saites, ja tāda ir. */
export function apiVideoId(data: ApiSong): string | undefined {
  return data.youtube_url ? (youTubeId(data.youtube_url) ?? undefined) : undefined
}
