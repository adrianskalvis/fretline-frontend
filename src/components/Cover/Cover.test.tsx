import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { Cover, FALLBACK_COVER } from './Cover'

afterEach(cleanup)

describe('Cover', () => {
  test('shows the mountain picture when there is no cover', () => {
    const { container } = render(<Cover src={null} />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe(FALLBACK_COVER)
  })

  test('switches to the mountain picture when the file does not load', () => {
    const { container } = render(<Cover src="http://127.0.0.1:8000/storage/songs/photo.heic" />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')?.getAttribute('src')).toBe(FALLBACK_COVER)
  })

  test('hides a broken image when there is no fallback', () => {
    const { container } = render(<Cover src="broken.jpg" fallback={null} />)
    fireEvent.error(container.querySelector('img')!)
    expect(container.querySelector('img')).toBeNull()
  })
})
