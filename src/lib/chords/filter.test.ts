import { describe, expect, test } from 'vitest'
import {
  DEFAULT_FILTER,
  SLASH_TYPE,
  filterChords,
  positionIndex,
  typeLabel,
  typesForLevel,
  withLevel,
} from './filter'

describe('filterChords', () => {
  test('default filter lists the 29 basic chords', () => {
    expect(filterChords(DEFAULT_FILTER)).toHaveLength(29)
  })

  test('root and type narrow the list to one chord', () => {
    const found = filterChords({ ...DEFAULT_FILTER, level: 'advanced', root: 'F#', type: 'm7' })

    expect(found.map((c) => c.name)).toEqual(['F#m7'])
  })

  test('slash type lists only slash chords of the root', () => {
    const found = filterChords({ ...DEFAULT_FILTER, level: 'advanced', root: 'C', type: SLASH_TYPE })

    expect(found.length).toBeGreaterThan(0)
    expect(found.every((c) => c.name.includes('/') && c.root === 'C')).toBe(true)
  })

  test('a query searches every level and ignores root and type', () => {
    const found = filterChords({ query: 'Bbm', level: 'basic', root: 'C', type: '7' })

    expect(found[0]?.name).toBe('Bbm')
  })
})

describe('types', () => {
  test('basic level offers the open chord types only', () => {
    expect(typesForLevel('basic').sort()).toEqual(['', '7', 'add9', 'm', 'm7', 'maj7', 'sus2', 'sus4'])
  })

  test('advanced level includes dim, 9 and slash', () => {
    const types = typesForLevel('advanced')

    expect(types).toEqual(expect.arrayContaining(['dim', '9', '13', 'aug', SLASH_TYPE]))
  })

  test('labels major, minor and slash in words', () => {
    expect(typeLabel('')).toBe('Major')
    expect(typeLabel('m')).toBe('Minor')
    expect(typeLabel(SLASH_TYPE)).toBe('Slash')
    expect(typeLabel('maj7')).toBe('maj7')
  })

  test('withLevel keeps a shared type and drops a missing one', () => {
    const advanced = { ...DEFAULT_FILTER, level: 'advanced' as const }

    expect(withLevel({ ...advanced, type: 'm7' }, 'basic').type).toBe('m7')
    expect(withLevel({ ...advanced, type: 'dim' }, 'basic').type).toBeNull()
  })
})

describe('positionIndex', () => {
  test.each([
    [null, 5, 0],
    ['1', 5, 0],
    ['3', 5, 2],
    ['9', 5, 4],
    ['0', 5, 0],
    ['abc', 5, 0],
    ['2', 0, 0],
  ])('pos=%s of %i gives index %i', (value, count, index) => {
    expect(positionIndex(value, count)).toBe(index)
  })
})
