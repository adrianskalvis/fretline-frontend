import { afterEach, describe, expect, test } from 'vitest'
import { applyTheme, readTheme, setTheme } from './theme'

afterEach(() => localStorage.clear())

describe('theme', () => {
  test('starts as system and stores a chosen theme', () => {
    expect(readTheme()).toBe('system')
    setTheme('dark')
    expect(readTheme()).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  test('system choice removes the stored value', () => {
    setTheme('light')
    setTheme('system')
    expect(localStorage.getItem('fretline:theme')).toBeNull()
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
