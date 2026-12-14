import { afterEach, describe, expect, test } from 'vitest'
import { readDone, setDone } from './progress'

afterEach(() => localStorage.clear())

describe('lesson progress', () => {
  test('marks and unmarks a lesson', () => {
    setDone(4, true)
    setDone(9, true)
    expect(readDone()).toEqual([4, 9])
    setDone(4, false)
    expect(readDone()).toEqual([9])
  })

  test('ignores broken stored data', () => {
    localStorage.setItem('fretline:lessons-done', '{oops')
    expect(readDone()).toEqual([])
  })
})
