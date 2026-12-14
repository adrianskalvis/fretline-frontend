import { beforeEach, describe, expect, test } from 'vitest'
import { applySnapshot, get, getAll, put, reloadFromStorage, remove, snapshot, subscribe } from './db'
import { emptySnapshot } from '@shared/merge'

beforeEach(() => {
  localStorage.clear()
  reloadFromStorage()
})

describe('db', () => {
  test('put then get returns the data and persists it', () => {
    put('favorites', 'C', { name: 'C' })
    expect(get('favorites', 'C')).toEqual({ name: 'C' })
    reloadFromStorage()
    expect(get('favorites', 'C')).toEqual({ name: 'C' })
  })

  test('remove leaves a tombstone and hides the record', () => {
    put('songs', 's1', { title: 'A' })
    remove('songs', 's1')
    expect(get('songs', 's1')).toBeUndefined()
    expect(getAll('songs')).toEqual([])
    expect(snapshot().collections.songs.s1?.deleted).toBe(true)
  })

  test('each write replaces the snapshot object', () => {
    const before = snapshot()
    put('cards', 'x', { box: 1 })
    expect(snapshot()).not.toBe(before)
    expect(before.collections.cards.x).toBeUndefined()
  })

  test('two writes in the same millisecond get increasing timestamps', () => {
    put('cards', 'a', 1)
    put('cards', 'a', 2)
    const all = getAll<number>('cards')
    expect(all[0]?.data).toBe(2)
  })

  test('applySnapshot merges remote records and notifies subscribers', () => {
    const seen: string[] = []
    const off = subscribe((c) => seen.push(c))
    const remote = emptySnapshot()
    remote.collections.tunings = { t: { id: 't', updatedAt: Date.now() + 1000, data: { name: 'x' } } }
    applySnapshot(remote)
    off()
    expect(get('tunings', 't')).toEqual({ name: 'x' })
    expect(seen).toContain('all')
  })
})
