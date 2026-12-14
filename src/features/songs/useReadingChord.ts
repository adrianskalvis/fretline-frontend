import { useEffect, useState } from 'react'

/** The reading line sits this far down the viewport. */
const READING_LINE = 1 / 3

/**
 * Name of the chord nearest the reading line: the last chord (in reading order)
 * whose top edge is at or above the line, else the first chord of the sheet.
 * Chord elements carry a data-chord attribute. Rechecked on scroll and resize, once per frame.
 */
export function useReadingChord(container: { current: HTMLElement | null }, contentKey: unknown): string | null {
  const [chord, setChord] = useState<string | null>(null)

  useEffect(() => {
    const el = container.current
    if (!el) return
    let frame = 0
    const measure = () => {
      frame = 0
      const marks = el.querySelectorAll<HTMLElement>('[data-chord]')
      const line = window.innerHeight * READING_LINE
      let current: HTMLElement | null = marks[0] ?? null
      for (const mark of marks) {
        if (mark.getBoundingClientRect().top > line) break
        current = mark
      }
      setChord(current?.dataset.chord ?? null)
    }
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [container, contentKey])

  return chord
}
