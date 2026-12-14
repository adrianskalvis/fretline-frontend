import { afterEach, describe, expect, test, vi } from 'vitest'
import { apiSong, apiVideoId, getSongs } from './fretline'
import type { ApiSong } from './types'

const SONG: ApiSong = {
  id: 7,
  title: 'Scarborough Fair',
  artist: { id: 2, name: 'Traditional' },
  genre: 'Folk',
  difficulty: 'beginner',
  key: 'Am',
  capo: 0,
  tuning: 'Standard',
  tempo: 92,
  year: null,
  cover_url: null,
  views: 3,
  is_featured: false,
  sheet: '[Verse]\nAm          G      Am\nAre you going to Scarborough Fair',
  strumming: 'D DU UDU',
  audio_url: null,
  youtube_url: 'https://www.youtube.com/watch?v=bx1Bh8ZvH84',
}

afterEach(() => vi.unstubAllGlobals())

describe('Fretline API', () => {
  test('turns an API song into an app song with chords', () => {
    const song = apiSong(SONG, 1)
    expect(song.id).toBe('fretline:7')
    expect(song.source).toBe('fretline')
    expect(song.key).toBe('Am')
    expect(song.tempo).toBe(92)
    expect(JSON.stringify(song.sections)).toContain('"chord":"Am"')
  })

  test('reads the YouTube id from the admin link', () => {
    expect(apiVideoId(SONG)).toBe('bx1Bh8ZvH84')
    expect(apiVideoId({ ...SONG, youtube_url: null })).toBeUndefined()
  })

  test('sends only filled filters and unwraps data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    await getSongs({ q: 'fair', genre: '', sort: 'popular' })
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/songs\?q=fair&sort=popular$/)
  })
})
