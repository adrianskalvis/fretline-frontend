import { useEffect, useRef } from 'react'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import { hrefFor } from '../../app/router'
import type { DiagramShape } from '../../lib/songs/display'

export interface PopoverTarget {
  name: string
  /** Anchor rectangle in viewport coordinates at the moment of the tap. */
  rect: { left: number; top: number; bottom: number; width: number }
  /** Page scroll position when opened; the popover closes once the page moves away. */
  scrollY: number
}

const WIDTH = 190
const HEIGHT = 250
const EDGE = 8
const CLOSE_AFTER_SCROLL_PX = 48

interface Props {
  target: PopoverTarget
  shape: DiagramShape | null
  lowStringBottom: boolean
  onClose: () => void
}

/** Small card with the chord diagram, placed under the tapped chord (above it near the bottom of the screen). */
export function ChordPopover({ target, shape, lowStringBottom, onClose }: Props) {
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (card.current && e.target instanceof Node && !card.current.contains(e.target)) onClose()
    }
    const onScroll = () => {
      if (Math.abs(window.scrollY - target.scrollY) > CLOSE_AFTER_SCROLL_PX) onClose()
    }
    // Deferred so the tap that opened the popover does not close it.
    const timer = setTimeout(() => document.addEventListener('pointerdown', onDown), 0)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', onScroll)
    }
  }, [target, onClose])

  const { rect } = target
  const left = Math.min(Math.max(EDGE, rect.left + rect.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - EDGE)
  const below = rect.bottom + 6
  const top = below + HEIGHT > window.innerHeight ? Math.max(EDGE, rect.top - HEIGHT - 6) : below

  return (
    <div ref={card} className="chord-popover" role="dialog" aria-label={`Chord ${target.name}`} style={{ left: `${left}px`, top: `${top}px`, width: `${WIDTH}px` }}>
      {shape ? (
        <ChordDiagram name={target.name} shape={shape} size="md" lowStringBottom={lowStringBottom} />
      ) : (
        <p className="chord-popover-missing">
          <strong>{target.name}</strong>
          <span className="muted small">No diagram for this chord.</span>
        </p>
      )}
      <div className="row chord-popover-actions">
        {shape && (
          <a className="btn btn-sm" href={hrefFor('chords', [target.name])}>
            All positions
          </a>
        )}
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
