import { beforeEach, describe, expect, test } from 'vitest'
import type { Song } from '@shared/types'
import { getAll, reloadFromStorage } from '../storage/db'
import {
  MAX_RECENTS,
  addRecent,
  forgetOpenedSongs,
  parseSongId,
  readRecents,
  recallSong,
  recentEntry,
  rememberSong,
  saveSong,
  songId,
  sortSaved,
  unsaveSong,
  writeRecents,
  type SavedSong,
} from './library'

function song(id: string, patch: Partial<Song> = {}): Song {
  const [source, sourceId] = id.split(':') as [Song['source'], string]
  return { id, source, sourceId, sourceUrl: '', title: `Title ${id}`, artist: 'Artist', kind: 'chords', sections: [], fetchedAt: 1, ...patch }
}

function saved(s: Song, savedAt: number): SavedSong {
  return { song: s, transpose: 0, capo: 0, simplify: false, savedAt }
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  reloadFromStorage()
  forgetOpenedSongs()
})

describe('song ids', () => {
  test('round trips plain, track and colon carrying ids', () => {
    expect(parseSongId('ug:27596')).toEqual({ source: 'ug', sourceId: '27596' })
    expect(parseSongId('songsterr:478583:t2')).toEqual({ source: 'songsterr', sourceId: '478583', track: 2 })
    expect(parseSongId('chordie:a:b')).toEqual({ source: 'chordie', sourceId: 'a:b' })
    expect(songId({ source: 'songsterr', sourceId: '478583', track: 0 })).toBe('songsterr:478583:t0')
    expect(songId({ source: 'ug', sourceId: '1' })).toBe('ug:1')
  })

  test('rejects unknown sources and empty ids', () => {
    expect(parseSongId('spotify:1')).toBeNull()
    expect(parseSongId('ug')).toBeNull()
    expect(parseSongId('ug:')).toBeNull()
  })
})

describe('recents', () => {
  test('newest first, no duplicates, capped at 10', () => {
    let list = Array.from({ length: 12 }, (_, i) => recentEntry(song(`ug:${i}`), i)).reduce(addRecent, [] as ReturnType<typeof readRecents>)

    list = addRecent(list, recentEntry(song('ug:5'), 99))

    expect(list).toHaveLength(MAX_RECENTS)
    expect(list[0]!.id).toBe('ug:5')
    expect(list.filter((r) => r.id === 'ug:5')).toHaveLength(1)
  })

  test('only pasted songs carry the whole song', () => {
    expect(recentEntry(song('ug:1'), 1).song).toBeUndefined()
    expect(recentEntry(song('paste:abc'), 1, 'vid').song?.id).toBe('paste:abc')
    expect(recentEntry(song('paste:abc'), 1, 'vid').videoId).toBe('vid')
  })

  test('survives broken session storage content', () => {
    sessionStorage.setItem('fretline:songs:recent', '{not json')
    expect(readRecents()).toEqual([])

    sessionStorage.setItem('fretline:songs:recent', JSON.stringify([{ id: 1 }, recentEntry(song('ug:1'), 5)]))
    expect(readRecents().map((r) => r.id)).toEqual(['ug:1'])
  })

  test('writeRecents stores the list', () => {
    expect(writeRecents([recentEntry(song('ug:1'), 5)])).toBe(true)
    expect(readRecents()).toHaveLength(1)
  })
})

describe('remember and recall', () => {
  test('keeps the song, video and group for this page load and adds a recent entry', () => {
    const s = song('ug:1')
    const group = [{ source: 'ug' as const, id: '2', title: 't', artist: 'a', kind: 'chords' as const, url: '' }]

    rememberSong(s, { videoId: 'abc', group })
    rememberSong(s)

    expect(recallSong('ug:1')).toEqual({ song: s, videoId: 'abc', group })
    expect(readRecents()[0]).toMatchObject({ id: 'ug:1', videoId: 'abc' })
  })

  test('falls back to the saved library, then to a pasted recent, else undefined', () => {
    saveSong({ ...saved(song('ug:7'), 10), videoId: 'vid' })
    writeRecents([recentEntry(song('paste:x'), 1), recentEntry(song('ug:9'), 2)])

    expect(recallSong('ug:7')).toMatchObject({ videoId: 'vid', group: [] })
    expect(recallSong('paste:x')?.song.id).toBe('paste:x')
    expect(recallSong('ug:9')).toBeUndefined()
    expect(recallSong('ug:404')).toBeUndefined()
  })
})

describe('saved library', () => {
  test('saves under the song id, sorts newest first and removes', () => {
    saveSong(saved(song('ug:1'), 100))
    saveSong(saved(song('ug:2'), 300))
    saveSong(saved(song('ug:3'), 200))

    const ids = sortSaved(getAll<SavedSong>('songs')).map((r) => r.id)
    unsaveSong('ug:2')

    expect(ids).toEqual(['ug:2', 'ug:3', 'ug:1'])
    expect(getAll<SavedSong>('songs').map((r) => r.id).sort()).toEqual(['ug:1', 'ug:3'])
  })
})
