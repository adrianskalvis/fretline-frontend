import { describe, expect, test } from 'vitest'
import { emptySnapshot, mergeSnapshots, newerRecord, parseSnapshot } from './merge'

describe('newerRecord', () => {
  test('returns the record with the larger updatedAt', () => {
    const a = { id: 'x', updatedAt: 1, data: 'a' }
    const b = { id: 'x', updatedAt: 2, data: 'b' }
    expect(newerRecord(a, b)).toBe(b)
    expect(newerRecord(b, a)).toBe(b)
  })

  test('breaks ties the same way regardless of argument order', () => {
    const a = { id: 'x', updatedAt: 5, data: 'a' }
    const b = { id: 'x', updatedAt: 5, data: 'b' }
    expect(newerRecord(a, b)).toBe(newerRecord(b, a))
  })
})

describe('mergeSnapshots', () => {
  test('keeps records from both sides and the newest per id', () => {
    const local = emptySnapshot()
    local.collections.cards = {
      n1: { id: 'n1', updatedAt: 10, data: { box: 2 } },
      n2: { id: 'n2', updatedAt: 10, data: { box: 1 } },
    }
    const remote = emptySnapshot()
    remote.collections.cards = {
      n1: { id: 'n1', updatedAt: 20, data: { box: 3 } },
      n3: { id: 'n3', updatedAt: 1, data: { box: 1 } },
    }
    const merged = mergeSnapshots(local, remote)
    expect(Object.keys(merged.collections.cards).sort()).toEqual(['n1', 'n2', 'n3'])
    expect(merged.collections.cards.n1?.data).toEqual({ box: 3 })
  })

  test('a newer tombstone removes the record', () => {
    const local = emptySnapshot()
    local.collections.songs = { s: { id: 's', updatedAt: 1, data: { title: 'A' } } }
    const remote = emptySnapshot()
    remote.collections.songs = { s: { id: 's', updatedAt: 2, deleted: true, data: null } }
    expect(mergeSnapshots(local, remote).collections.songs.s?.deleted).toBe(true)
  })

  test('does not mutate its inputs', () => {
    const local = emptySnapshot()
    const remote = emptySnapshot()
    remote.collections.tunings = { t: { id: 't', updatedAt: 1, data: {} } }
    mergeSnapshots(local, remote)
    expect(local.collections.tunings).toEqual({})
  })
})

describe('parseSnapshot', () => {
  test('rejects values that are not snapshots', () => {
    expect(parseSnapshot(null)).toBeNull()
    expect(parseSnapshot({ version: 2, collections: {} })).toBeNull()
  })

  test('drops records stamped more than a day in the future', () => {
    const now = 1_000_000_000_000
    const parsed = parseSnapshot(
      { version: 1, collections: { songs: { far: { id: 'far', updatedAt: 9e15, data: {} } } } },
      now,
    )
    expect(parsed?.collections.songs).toEqual({})
  })

  test('drops malformed records and unknown collections', () => {
    const parsed = parseSnapshot({
      version: 1,
      collections: {
        cards: { ok: { id: 'ok', updatedAt: 1, data: 1 }, bad: { id: 'other', updatedAt: 1, data: 1 } },
        junk: { a: { id: 'a', updatedAt: 1, data: 1 } },
      },
    })
    expect(parsed && Object.keys(parsed.collections.cards)).toEqual(['ok'])
    expect(parsed && 'junk' in parsed.collections).toBe(false)
  })
})
