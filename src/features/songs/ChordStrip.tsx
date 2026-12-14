import { useEffect, useRef } from 'react'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import type { DiagramShape } from '../../lib/songs/display'
import type { ChordPick } from './Sheet'

interface Props {
  chords: readonly string[]
  active: string | null
  shapeOf: (name: string) => DiagramShape | null
  lowStringBottom: boolean
  onChord: ChordPick
}

/** Fixed strip of small diagrams, one per chord in order of first use. The active one is kept in view. */
export function ChordStrip({ chords, active, shapeOf, lowStringBottom, onChord }: Props) {
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = strip.current
    if (!el || !active) return
    const item = [...el.querySelectorAll<HTMLElement>('[data-strip-chord]')].find((i) => i.dataset.stripChord === active)
    if (!item || typeof el.scrollTo !== 'function') return
    // Only the strip scrolls sideways; scrollIntoView could also move the page.
    const target = item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [active])

  if (chords.length === 0) return null
  return (
    <div className="chord-strip" ref={strip} role="toolbar" aria-label="Chords in this song">
      {chords.map((name) => {
        const shape = shapeOf(name)
        const isActive = name === active
        return (
          <button
            key={name}
            type="button"
            className={`strip-chord${isActive ? ' is-active' : ''}`}
            data-strip-chord={name}
            aria-current={isActive ? 'true' : undefined}
            aria-label={`Chord ${name}`}
            onClick={(e) => onChord(name, e.currentTarget)}
          >
            {shape ? (
              <ChordDiagram name={name} shape={shape} size="sm" highlight={isActive} lowStringBottom={lowStringBottom} />
            ) : (
              <span className="strip-missing">
                <strong>{name}</strong>
                <span className="muted">no diagram</span>
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
