import { describe, expect, test } from 'vitest'
import type { SearchResult } from '@shared/types'
import { clamp, embedUrl, groupKinds, groupSources, ratingText, shapeFor, tuningText, versionLabel } from './display'

const result = (patch: Partial<SearchResult>): SearchResult => ({
  source: 'ug',
  id: '1',
  title: 'Song',
  artist: 'Band',
  kind: 'chords',
  url: '',
  ...patch,
})

describe('tuningText', () => {
  test('a song with no tuning data or standard notes shows standard with its notes', () => {
    expect(tuningText({})).toBe('Standard (E A D G B E)')
    expect(tuningText({ tuning: [40, 45, 50, 55, 59, 64] })).toBe('Standard (E A D G B E)')
    expect(tuningText({ tuningName: 'Standard' })).toBe('Standard (E A D G B E)')
  })

  test('named and unnamed tunings show their notes low string first', () => {
    expect(tuningText({ tuning: [38, 45, 50, 55, 59, 64] })).toBe('Drop D (D A D G B E)')
    expect(tuningText({ tuning: [39, 44, 49, 54, 58, 63] }, true)).toBe('Half step down (Eb Ab Db Gb Bb Eb)')
    expect(tuningText({ tuning: [36, 43, 48, 53, 57, 60] })).toBe('C G C F A C')
    expect(tuningText({ tuning: [36, 43, 48, 53, 57, 60], tuningName: 'Open C6' })).toBe('Open C6 (C G C F A C)')
    expect(tuningText({ tuningName: 'Open G' })).toBe('Open G')
  })
})

describe('result labels', () => {
  test('formats rating with a short vote count', () => {
    expect(ratingText({ rating: 4.82, votes: 32000 })).toBe('4.8 (32k)')
    expect(ratingText({ rating: 4.5, votes: 900 })).toBe('4.5 (900)')
    expect(ratingText({ rating: 4 })).toBe('4.0')
    expect(ratingText({})).toBe('')
  })

  test('describes a version in one line', () => {
    expect(versionLabel(result({ version: 2, rating: 4.9, votes: 900 }))).toBe('Ultimate Guitar, Chords, ver 2, 4.9 (900)')
    expect(versionLabel(result({ source: 'songsterr', kind: 'notation', detail: 'Lead Melody' }))).toBe('Songsterr, Notation + tab, Lead Melody')
  })

  test('lists each source and kind of a group once', () => {
    const group = { key: 'k', title: 't', artist: 'a', results: [result({}), result({ id: '2' }), result({ source: 'songsterr', kind: 'notation' })] }

    expect(groupSources(group)).toEqual(['ug', 'songsterr'])
    expect(groupKinds(group)).toEqual(['chords', 'notation'])
  })
})

describe('shapeFor', () => {
  const library = { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barres: [], baseFret: 1 }
  const fromSource = { frets: [3, 2, 0, 0, 3, 3], fingers: [2, 1, 0, 0, 3, 4], barres: [], baseFret: 1 }

  test('prefers the library, then the source shape, else null', () => {
    const lookup = (name: string) => (name === 'C' ? library : null)

    expect(shapeFor('C', lookup, { C: [fromSource] })).toBe(library)
    expect(shapeFor('G5', lookup, { G5: [fromSource] })).toBe(fromSource)
    expect(shapeFor('G5', lookup)).toBeNull()
    expect(shapeFor('G5', lookup, { G5: [] })).toBeNull()
  })
})

describe('embedUrl', () => {
  test('builds a youtube-nocookie address only for a valid id', () => {
    expect(embedUrl('ZcoqR9Bwx1Y')).toBe('https://www.youtube-nocookie.com/embed/ZcoqR9Bwx1Y')
    expect(embedUrl('bad id"><script>')).toBeNull()
    expect(embedUrl(undefined)).toBeNull()
  })
})

describe('clamp', () => {
  test('keeps a value inside the range', () => {
    expect([clamp(-20, -11, 11), clamp(3, -11, 11), clamp(40, -11, 11)]).toEqual([-11, 3, 11])
  })
})
