import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { pitchAtStep, type StaffNote, type StaffPitch } from '../../lib/learn/notation'
import { drawStaff, stepAtY, type Drawn, type NoteTone } from './render'
import './Staff.css'

export type { NoteTone } from './render'

export interface StaffProps {
  /** One note, a melody (notes with durations) or a chord (one note with several pitches). Sounding pitch. */
  notes: readonly StaffNote[]
  /** Major key: C, G, D, A, E, F. */
  keySignature?: string
  /** "4/4", "3/4", "6/8". With a meter the notes are split into measures with bar lines. */
  timeSignature?: string
  /** Tab stave under the staff (settings.showTab). */
  showTab?: boolean
  /** Index of the current note. It gets a soft band behind it. */
  highlight?: number
  /** Color per note index: correct is green, wrong is red, muted is gray. */
  tones?: Readonly<Record<number, NoteTone>>
  /** Reports the line or space clicked, for "place the note" drills. */
  onPitchClick?: (pitch: StaffPitch) => void
  /** Engraving size. Default md. */
  size?: 'sm' | 'md' | 'lg'
  /** Text for screen readers. */
  label?: string
}

const FALLBACK = { ink: '#1c2024', correct: '#1e9e57', wrong: '#b42318', muted: '#8b939b', band: '#eef0f2' }
const MUSIC_FONTS = ['30px Bravura', '12px Academico', 'bold 12px Academico']
const SCALES = { sm: 1, md: 1.25, lg: 1.7 } as const
const PHONE_WIDTH = 480

/**
 * VexFlow measures glyphs while laying out. The "vexflow/bravura" entry carries the
 * Bravura and Academico fonts as data URLs, so this works offline once the page is loaded.
 */
async function fontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.allSettled(MUSIC_FONTS.map((font) => document.fonts.load(font)))
}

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

function readColors(el: HTMLElement): typeof FALLBACK {
  const style = getComputedStyle(el)
  const token = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    ink: token('--ink', FALLBACK.ink),
    correct: token('--accent', FALLBACK.correct),
    wrong: token('--error', FALLBACK.wrong),
    muted: token('--text-3', FALLBACK.muted),
    band: token('--surface-3', FALLBACK.band),
  }
}

/** A melody on a phone is drawn at native size so two measures fit a line. */
function scaleFor(size: keyof typeof SCALES, width: number, metered: boolean): number {
  if (width < PHONE_WIDTH && metered) return 1
  if (width < PHONE_WIDTH && size === 'lg') return 1.45
  return SCALES[size]
}

/**
 * Engraved guitar notation: treble clef with the small 8 below. Written pitch is the sounding MIDI + 12.
 */
export function Staff(props: StaffProps) {
  const { notes, keySignature, timeSignature, showTab = false, highlight, tones, onPitchClick, size = 'md', label } = props
  const hostRef = useRef<HTMLDivElement>(null)
  const drawnRef = useRef<Drawn | null>(null)
  const width = useWidth(hostRef)
  const [error, setError] = useState(false)

  const merged = highlight === undefined || tones?.[highlight] ? tones : { ...tones, [highlight]: 'current' as const }
  // The drawing depends on the content of notes and tones, so they are compared as text.
  const contentKey = JSON.stringify([notes, merged, keySignature, timeSignature, showTab, size, !!onPitchClick])

  useEffect(() => {
    const el = hostRef.current
    if (!el || width === 0) return
    let cancelled = false
    void fontsReady().then(() => {
      if (cancelled) return
      try {
        drawnRef.current = drawStaff(el, {
          notes,
          key: keySignature,
          time: timeSignature,
          showTab,
          width,
          scale: scaleFor(size, width, !!timeSignature),
          colors: readColors(el),
          tones: merged,
          fullRange: !!onPitchClick,
        })
        setError(false)
      } catch {
        drawnRef.current = null
        el.replaceChildren()
        setError(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [contentKey, width])

  const onClick = (e: ReactMouseEvent) => {
    const el = hostRef.current
    const drawn = drawnRef.current
    if (!onPitchClick || !el || !drawn) return
    const step = stepAtY(drawn.staves, e.clientY - el.getBoundingClientRect().top)
    if (step !== null) onPitchClick(pitchAtStep(step))
  }

  return (
    <div className={`staff${onPitchClick ? ' staff-clickable' : ''}`}>
      <div
        ref={hostRef}
        className="staff-host"
        role="img"
        aria-label={label ?? 'Music notation'}
        onClick={onPitchClick ? onClick : undefined}
      />
      {error && <p className="notice notice-error">This notation could not be drawn.</p>}
    </div>
  )
}
