import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { dispatchHotkey } from '../../app/keys'
import { parseHash } from '../../app/router'
import { get, getAll, remove } from '../../lib/storage/db'
import { ChordsPage } from './ChordsPage'

vi.mock('../../lib/audio/synth', async (original) => ({
  ...(await original<typeof import('../../lib/audio/synth')>()),
  strum: vi.fn(),
}))
const { strum } = await import('../../lib/audio/synth')

const show = (hash: string) => render(<ChordsPage route={parseHash(hash)} />)
const press = (key: string) => dispatchHotkey(new KeyboardEvent('keydown', { key }))

beforeEach(() => {
  location.hash = ''
  for (const rec of getAll('favorites')) remove('favorites', rec.id)
  vi.mocked(strum).mockClear()
})
afterEach(cleanup)

describe('Chords list', () => {
  test('shows the 29 basic chords first', () => {
    const { container } = show('#/chords')

    expect(container.querySelectorAll('.chord-grid .chord-cell')).toHaveLength(29)
    expect(screen.getByText('No favorites yet. Open a chord and choose Favorite.')).toBeTruthy()
  })

  test('search finds F#m7 and links to its detail route', () => {
    const { container } = show('#/chords')

    fireEvent.change(screen.getByLabelText('Search chords by name'), { target: { value: 'F#m7' } })

    const first = container.querySelector('.chord-grid .chord-cell')!
    expect(first.getAttribute('href')).toBe('#/chords/F%23m7')
  })

  test('search with no match shows a clear message', () => {
    show('#/chords')

    fireEvent.change(screen.getByLabelText('Search chords by name'), { target: { value: 'zzz' } })

    expect(screen.getByText(/No chord starts with "zzz"/)).toBeTruthy()
  })

  test('Advanced with root F# and type m7 leaves one chord', () => {
    const { container } = show('#/chords')

    fireEvent.click(screen.getByText('Advanced'))
    fireEvent.click(screen.getByText('F#'))
    fireEvent.click(screen.getByText('m7'))

    expect(container.querySelectorAll('.chord-grid .chord-cell')).toHaveLength(1)
  })
})

describe('Chord detail', () => {
  test('shows the position count, the notes and every position', () => {
    const { container } = show('#/chords/C')

    expect(screen.getByText('Position 1 of 4')).toBeTruthy()
    expect(screen.getByText('C E G')).toBeTruthy()
    expect(screen.getByText('x32010')).toBeTruthy()
    expect(container.querySelectorAll('.chord-positions .chord-cell')).toHaveLength(4)
  })

  test('pos query selects the position', () => {
    show('#/chords/C?pos=3')

    expect(screen.getByText('Position 3 of 4')).toBeTruthy()
  })

  test('E moves to the next position and Q wraps to the last', () => {
    show('#/chords/C')

    press('e')
    expect(location.hash).toBe('#/chords/C?pos=2')

    cleanup()
    show('#/chords/C')
    press('q')
    expect(location.hash).toBe('#/chords/C?pos=4')
  })

  test('Space strums the open C voicing in standard tuning', () => {
    show('#/chords/C')

    press(' ')

    expect(vi.mocked(strum).mock.calls[0]?.[0]).toEqual([48, 52, 55, 60, 64])
  })

  test('Esc goes back to the list', () => {
    show('#/chords/C?pos=2')

    press('Escape')

    expect(location.hash).toBe('#/chords')
  })

  test('the favorite button stores and removes the record', () => {
    show('#/chords/Am')

    fireEvent.click(screen.getByText('☆ Favorite'))
    expect(get<{ name: string }>('favorites', 'Am')?.name).toBe('Am')

    fireEvent.click(screen.getByText('★ Favorite'))
    expect(get('favorites', 'Am')).toBeUndefined()
  })

  test('a slash chord route opens its own entry', () => {
    show('#/chords/C%2FE')

    expect(screen.getByText('C E G')).toBeTruthy()
    expect(screen.getByText('032010')).toBeTruthy()
  })

  test('an unknown name shows a clear message', () => {
    show('#/chords/Xyz')

    expect(screen.getByText(/no chord named "Xyz"/)).toBeTruthy()
  })
})
