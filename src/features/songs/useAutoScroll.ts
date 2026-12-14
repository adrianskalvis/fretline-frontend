import { useEffect } from 'react'
import { holdWakeLock } from '../../lib/audio/listener'

/** Longest frame gap counted, so a background tab does not jump when it returns. */
const MAX_FRAME_MS = 100

/**
 * Scrolls the page down at pxPerSecond while active. Whole pixels are scrolled and the
 * fraction is carried over, so slow speeds stay smooth. Calls onEnd at the bottom of the page.
 * The screen stays awake while scrolling.
 */
export function useAutoScroll(active: boolean, pxPerSecond: number, onEnd: () => void): void {
  useEffect(() => {
    if (!active) return
    let frame = 0
    let last = performance.now()
    let carry = 0
    let release: (() => void) | null = null
    let stopped = false
    void holdWakeLock().then((fn) => {
      if (stopped) fn()
      else release = fn
    })

    const step = (now: number) => {
      const elapsed = Math.min(now - last, MAX_FRAME_MS)
      last = now
      carry += (pxPerSecond * elapsed) / 1000
      const whole = Math.floor(carry)
      if (whole > 0) {
        carry -= whole
        window.scrollBy(0, whole)
      }
      const page = document.documentElement
      if (window.innerHeight + window.scrollY >= page.scrollHeight - 1) return onEnd()
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      release?.()
    }
  }, [active, pxPerSecond, onEnd])
}
