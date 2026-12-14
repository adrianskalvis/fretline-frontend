import { useEffect, useRef, useState } from 'react'
import type { NotationTrack } from '@shared/types'
import { drawTrack } from './draw'
import './NotationView.css'

export interface NotationViewProps {
  track: NotationTrack
  /** Draws the tab stave under the staff. Default true. */
  showTab?: boolean
}

const FALLBACK_INK = '#1c2024'
const MUSIC_FONTS = ['30px Bravura', '12px Academico', 'bold 12px Academico']

/** VexFlow measures glyphs while laying out, so the bundled fonts must be ready first. */
async function fontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.allSettled(MUSIC_FONTS.map((font) => document.fonts.load(font)))
}

/** Host width in whole pixels, updated when the element resizes. */
function useWidth(ref: { current: HTMLElement | null }): number {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setWidth(Math.floor(el.clientWidth))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return width
}

/** Standard notation (treble clef, 8 below) over a tab stave, wrapped to the element width. */
export function NotationView({ track, showTab = true }: NotationViewProps) {
  const frame = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const width = useWidth(frame)
  const [error, setError] = useState<string | null>(null)
  const [drawing, setDrawing] = useState(true)

  useEffect(() => {
    if (width === 0) return
    let cancelled = false
    setDrawing(true)
    fontsReady().then(() => {
      const el = host.current
      if (cancelled || !el) return
      el.replaceChildren()
      try {
        const ink = getComputedStyle(el).getPropertyValue('--ink').trim() || FALLBACK_INK
        drawTrack(el, track, { width, showTab, ink })
        setError(null)
      } catch (err) {
        el.replaceChildren()
        setError(err instanceof Error ? err.message : 'Unknown drawing error')
      }
      setDrawing(false)
    })
    return () => {
      cancelled = true
    }
  }, [track, showTab, width])

  if (track.measures.length === 0) {
    return <div className="notice">This track has no measures.</div>
  }
  return (
    <div className="notation" ref={frame}>
      {error && (
        <div className="notice notice-error" role="alert">
          This track could not be drawn. ({error})
        </div>
      )}
      {drawing && !error && (
        <div className="notation-wait muted small">
          <span className="spinner" aria-hidden="true" /> Engraving {track.measures.length} measures
        </div>
      )}
      <div
        className="notation-sheet"
        ref={host}
        role="img"
        aria-label={`Notation and tab for ${track.name}, ${track.measures.length} measures`}
      />
    </div>
  )
}
