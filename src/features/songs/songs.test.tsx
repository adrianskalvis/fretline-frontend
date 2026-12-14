import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { Song } from '@shared/types'
import { parseHash } from '../../app/router'
import { getAll, reloadFromStorage } from '../../lib/storage/db'
import { forgetOpenedSongs, rememberSong } from '../../lib/songs/library'
import { pastedSong } from '../../lib/songs/paste'
import { SongsPage } from './SongsPage'


const SHEET = `[Verse]
Em7              G
Today is gonna be the day
[Chorus]
Cadd9  G/B  Zz9
`

const UG_SONG: Song = {
  id: 'ug:27596',
  source: 'ug',
  sourceId: '27596',
  sourceUrl: 'https://tabs.example.test/27596',
  title: 'Wonderwall',
  artist: 'Oasis',
  kind: 'chords',
  key: 'F#m',
  capo: 2,
  tuning: [38, 45, 50, 55, 59, 64],
  sections: pastedSong(SHEET, '', '', 1).sections!,
  fetchedAt: 1,
}

const show = () => render(<SongsPage route={parseHash(location.hash)} />)

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  reloadFromStorage()
  forgetOpenedSongs()
  location.hash = '#/songs'
})
afterEach(cleanup)

describe('songs home', () => {
  test('Paste chords opens a song', () => {
    show()

    fireEvent.click(screen.getByRole('button', { name: 'Paste chords' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'My song' } })
    fireEvent.change(screen.getByLabelText('Chord sheet'), { target: { value: SHEET } })
    fireEvent.click(screen.getByRole('button', { name: 'Open song' }))

    expect(decodeURIComponent(location.hash)).toMatch(/^#\/songs\/view\/paste:/)
  })

  test('rejects pasted text without chords', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Paste chords' }))
    fireEvent.change(screen.getByLabelText('Chord sheet'), { target: { value: 'hello there\nno music here' } })
    fireEvent.click(screen.getByRole('button', { name: 'Open song' }))

    expect(screen.getByRole('alert').textContent).toContain('No chords or tab found')
    expect(location.hash).toBe('#/songs')
  })

})

describe('song view', () => {
  const open = (song: Song, query = '') => {
    rememberSong(song)
    location.hash = `#/songs/view/${encodeURIComponent(song.id)}${query}`
    return show()
  }

  test('shows header facts, the video, the sheet and the chord strip in order of first use', () => {
    const { container } = open(UG_SONG, '?v=ZcoqR9Bwx1Y')

    expect(screen.getByRole('heading', { name: 'Wonderwall' })).toBeTruthy()
    expect(screen.getByText('Key F#m')).toBeTruthy()
    expect(screen.getByText('Capo fret 2')).toBeTruthy()
    expect(screen.getByText('Tuning Drop D (D A D G B E)')).toBeTruthy()
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/ZcoqR9Bwx1Y')
    expect([...container.querySelectorAll('[data-strip-chord]')].map((el) => el.getAttribute('data-strip-chord'))).toEqual(['Em7', 'G', 'Cadd9', 'G/B', 'Zz9'].filter((c) => c !== 'Zz9'))
    expect(screen.getByText('Verse')).toBeTruthy()
  })

  test('transpose, capo and simplify change the chord names', () => {
    const { container } = open(UG_SONG)
    const names = () => [...container.querySelectorAll('[data-strip-chord]')].map((el) => el.getAttribute('data-strip-chord'))

    fireEvent.click(screen.getByRole('button', { name: 'Transpose up a semitone' }))
    fireEvent.click(screen.getByRole('button', { name: 'Transpose up a semitone' }))
    expect(names()).toEqual(['F#m7', 'A', 'Dadd9', 'A/C#'])

    fireEvent.click(screen.getByRole('button', { name: 'Capo one fret higher' }))
    fireEvent.click(screen.getByRole('button', { name: 'Capo one fret higher' }))
    expect(names()).toEqual(['Em7', 'G', 'Cadd9', 'G/B'])

    fireEvent.click(screen.getByRole('checkbox'))
    expect(names()).toEqual(['Em7', 'G', 'C'])
  })

  test('save stores the record under the song id and remove deletes it', () => {
    open(UG_SONG)

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    fireEvent.click(screen.getByRole('button', { name: 'Transpose up a semitone' }))

    const records = getAll<{ song: Song; transpose: number; capo: number }>('songs')
    expect(records.map((r) => r.id)).toEqual(['ug:27596'])
    expect(records[0]!.data).toMatchObject({ transpose: 1, capo: 2, simplify: false })

    fireEvent.click(screen.getByRole('button', { name: 'Remove from library' }))
    expect(getAll('songs')).toEqual([])
  })

  test('tapping a chord opens its diagram popover', () => {
    open(UG_SONG)

    fireEvent.click(screen.getAllByRole('button', { name: 'Chord Em7, show diagram' })[0]!)

    expect(screen.getByRole('dialog', { name: 'Chord Em7' })).toBeTruthy()
  })

  test('the metronome starts at the song tempo, steps, resets, and a saved song keeps only a changed tempo', () => {
    open({ ...UG_SONG, tempo: 87 })

    expect(screen.getByLabelText('Beats per minute').textContent).toContain('87')
    expect(screen.getByText('87 BPM from Ultimate Guitar')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Reset to/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Faster' }))
    fireEvent.click(screen.getByRole('button', { name: 'Faster' }))
    expect(screen.getByLabelText('Beats per minute').textContent).toContain('89')
    fireEvent.click(screen.getByRole('button', { name: 'Reset to 87' }))
    expect(screen.getByLabelText('Beats per minute').textContent).toContain('87')
    fireEvent.click(screen.getByRole('button', { name: 'Double tempo' }))
    expect(screen.getByLabelText('Beats per minute').textContent).toContain('174')
    fireEvent.click(screen.getByRole('button', { name: 'Half tempo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Slower' }))

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(getAll<{ bpm?: number }>('songs')[0]!.data!.bpm).toBe(86)
    fireEvent.click(screen.getByRole('button', { name: 'Reset to 87' }))
    expect(getAll<{ bpm?: number }>('songs')[0]!.data!.bpm).toBeUndefined()
  })

  test('a song without a tempo gets the metronome at 100 BPM and 4 lights', () => {
    const { container } = open(UG_SONG)

    expect(screen.getByLabelText('Beats per minute').textContent).toContain('100')
    expect(screen.getByText('100 BPM default, no tempo found')).toBeTruthy()
    expect(container.querySelectorAll('.metro-dot')).toHaveLength(4)
    fireEvent.change(screen.getByLabelText('Beats per bar'), { target: { value: '3' } })
    expect(container.querySelectorAll('.metro-dot')).toHaveLength(3)
  })

})
