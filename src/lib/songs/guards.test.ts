import { describe, expect, test } from 'vitest'
import { httpsUrl, isSavedSong } from './library'
import { parseHash } from '../../app/router'
import { isLink, youTubeId } from './links'

describe('isSavedSong', () => {
  test('accepts a complete saved song record', () => {
    const record = {
      song: { id: 'ug:a~b-1', title: 'B', artist: 'A', kind: 'chords', source: 'ug' },
      transpose: 0,
      capo: 0,
      simplify: false,
      savedAt: 1,
    }
    expect(isSavedSong(record)).toBe(true)
  })

  test('rejects records synced in without a song', () => {
    expect(isSavedSong({})).toBe(false)
    expect(isSavedSong({ song: { id: 'x' }, transpose: 0, capo: 0, simplify: false, savedAt: 1 })).toBe(false)
    expect(isSavedSong(null)).toBe(false)
  })
})

describe('httpsUrl', () => {
  test('keeps https links and drops script and plain http links', () => {
    expect(httpsUrl('https://tabs.ultimate-guitar.com/tab/a/b-1')).toBe('https://tabs.ultimate-guitar.com/tab/a/b-1')
    expect(httpsUrl('javascript://tabs.ultimate-guitar.com/%0aalert(1)')).toBeNull()
    expect(httpsUrl('http://example.com')).toBeNull()
    expect(httpsUrl('not a url')).toBeNull()
    expect(httpsUrl(undefined)).toBeNull()
  })
})

describe('parseHash', () => {
  test('falls back to the home section on a broken escape', () => {
    expect(parseHash('#/songs/view/%E0%A4%A').parts).toEqual([])
  })
})

describe('youTubeId', () => {
  test('reads watch, short and scheme-less links', () => {
    expect(youTubeId('https://www.youtube.com/watch?v=bx1Bh8ZvH84')).toBe('bx1Bh8ZvH84')
    expect(youTubeId('youtu.be/bx1Bh8ZvH84')).toBe('bx1Bh8ZvH84')
    expect(youTubeId('youtube.com/watch?v=bx1Bh8ZvH84')).toBe('bx1Bh8ZvH84')
  })

  test('treats text with spaces as a name search', () => {
    expect(youTubeId('https://www.youtube.com/watch?v=bx1Bh8ZvH84 megalovania')).toBeNull()
  })
})

describe('isLink', () => {
  test.each(['https://open.spotify.com/track/x', 'http://example.com', 'e-chords.com/chords/oasis/wonderwall', 'youtu.be/bx1Bh8ZvH84'])(
    '%s is a link',
    (text) => {
      expect(isLink(text)).toBe(true)
    },
  )

  test.each(['oasis wonderwall', 'wonderwall', 'AC/DC', 'mr. brightside', ''])('%s is a name', (text) => {
    expect(isLink(text)).toBe(false)
  })
})
