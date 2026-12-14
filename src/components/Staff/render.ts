import {
  BarlineType,
  Renderer,
  Stave,
  StaveConnector,
  StaveTie,
  TabStave,
  type RenderContext,
} from 'vexflow/bravura'
import { measuresOf, type StaffNote } from '../../lib/learn/notation'
import { buildMeasure, isMetered, isOnePitch, stepRange, type BuiltMeasure } from './build'

export type NoteTone = 'current' | 'correct' | 'wrong' | 'muted'

export interface DrawOptions {
  notes: readonly StaffNote[]
  key?: string
  time?: string
  showTab: boolean
  /** Host width in CSS pixels. */
  width: number
  /** Engraving scale. 1 is VexFlow's native size (10 px between staff lines). */
  scale: number
  colors: { ink: string; correct: string; wrong: string; muted: string; band: string }
  /** Tone per flat note index. */
  tones?: Readonly<Record<number, NoteTone>>
  /** Reserve room for the whole guitar range, so the staff does not move between cards. */
  fullRange?: boolean
}

/** Geometry of one staff line system in host pixels, for mapping clicks to pitches. */
export interface StaveBox {
  top: number
  bottom: number
  /** Y of the bottom staff line. */
  bottomLine: number
  /** Pixels per staff step (half the distance between two lines). */
  stepPx: number
}

export interface Drawn {
  width: number
  height: number
  staves: StaveBox[]
}

const CLEF = 'treble'
const CLEF_ANNOTATION = '8vb'
const LINE_GAP = 10
const STEP = LINE_GAP / 2
const STAFF_HEIGHT = 4 * LINE_GAP
const TAB_HEIGHT = 5 * 13
const MARGIN_X = 6
const SPACING = 1.5
const END_PAD = 14
/** Width given to each note when there is no meter (note pictures and single cards). */
const FREE_NOTE_WIDTH = 46
const MIN_FREE_WIDTH = 150
const MAX_LAST_LINE_STRETCH = 1.4
const LABEL_HEIGHT = 16
const STAFF_TO_TAB = 22
const SYSTEM_GAP = 26
/** The guitar range in staff steps: low E string to high E string fret 8. */
const FULL_RANGE = { min: -7, max: 12 }

interface Heads {
  /** Note start x in a measure with clef, key and time signature. */
  first: number
  /** With clef and key signature (start of a later line). */
  line: number
  /** Without anything. */
  plain: number
  staveTop: number
  tabTop: number
}

function decorate(stave: Stave, o: DrawOptions, clef: boolean, time: boolean): Stave {
  if (clef) stave.addClef(CLEF, 'default', CLEF_ANNOTATION)
  if (clef && o.key && o.key !== 'C') stave.addKeySignature(o.key)
  if (time && isMetered(o.time)) stave.addTimeSignature(o.time)
  return stave
}

function tabStave(x: number, y: number, width: number, clef: boolean): TabStave {
  const stave = new TabStave(x, y, width)
  if (clef) stave.addClef('tab')
  return stave
}

/** Measures the space taken by clef, key and time signature, and the offset of the first line. */
function probe(o: DrawOptions): Heads {
  const start = (clef: boolean, time: boolean) => {
    const staff = decorate(new Stave(0, 0, 400), o, clef, time).getNoteStartX()
    return o.showTab ? Math.max(staff, tabStave(0, 0, 400, clef).getNoteStartX()) : staff
  }
  return {
    first: start(true, true),
    line: start(true, false),
    plain: start(false, false),
    staveTop: new Stave(0, 0, 100).getYForLine(0),
    tabTop: new TabStave(0, 0, 100).getYForLine(0),
  }
}

function neededWidth(m: BuiltMeasure, head: number, metered: boolean): number {
  const body = metered ? m.minWidth * SPACING : Math.max(m.source.length * FREE_NOTE_WIDTH, m.minWidth * 1.2)
  return head + body + END_PAD
}

/** Greedy line breaking: a measure moves to the next line when it does not fit. */
function breakLines(measures: BuiltMeasure[], heads: Heads, inner: number, metered: boolean): BuiltMeasure[][] {
  const lines: BuiltMeasure[][] = []
  let used = 0
  for (const m of measures) {
    const current = lines[lines.length - 1]
    const asNext = neededWidth(m, heads.plain, metered)
    if (current && used + asNext <= inner) {
      current.push(m)
      used += asNext
    } else {
      lines.push([m])
      used = neededWidth(m, lines.length === 1 ? heads.first : heads.line, metered)
    }
  }
  return lines
}

interface Placed {
  measure: BuiltMeasure
  x: number
  width: number
  firstInLine: boolean
}

function placeLine(line: BuiltMeasure[], index: number, last: boolean, heads: Heads, inner: number, metered: boolean): Placed[] {
  const widths = line.map((m, i) => neededWidth(m, i > 0 ? heads.plain : index === 0 ? heads.first : heads.line, metered))
  const total = widths.reduce((a, b) => a + b, 0)
  const full = metered ? (last ? Math.min(inner, total * MAX_LAST_LINE_STRETCH) : inner) : Math.min(inner, Math.max(total, MIN_FREE_WIDTH))
  const factor = total > 0 ? full / total : 1
  // A picture without meter sits in the middle of the host.
  let x = MARGIN_X + (metered ? 0 : (inner - full) / 2)
  return line.map((measure, i) => {
    const width = widths[i]! * factor
    const placed = { measure, x, width, firstInLine: i === 0 }
    x += width
    return placed
  })
}

function toneColor(o: DrawOptions, tone: NoteTone): string | null {
  if (tone === 'correct') return o.colors.correct
  if (tone === 'wrong') return o.colors.wrong
  if (tone === 'muted') return o.colors.muted
  return null
}

function applyTones(m: BuiltMeasure, o: DrawOptions): void {
  m.staveNotes.forEach((note, i) => {
    const tone = o.tones?.[m.start + i]
    const color = tone ? toneColor(o, tone) : null
    if (color) note.setStyle({ fillStyle: color, strokeStyle: color })
  })
}

/** A soft band behind the current note. The note itself stays ink colored, like print with a marker. */
function drawBands(ctx: RenderContext, m: BuiltMeasure, o: DrawOptions, top: number, bottom: number): void {
  m.staveNotes.forEach((note, i) => {
    if (o.tones?.[m.start + i] !== 'current') return
    const x = note.getNoteHeadBeginX() - 8
    ctx.save()
    ctx.setFillStyle(o.colors.band)
    ctx.fillRect(x, top, note.getNoteHeadEndX() - note.getNoteHeadBeginX() + 16, bottom - top)
    ctx.restore()
  })
}

function drawLabels(ctx: RenderContext, m: BuiltMeasure, baseline: number): void {
  m.staveNotes.forEach((note, i) => {
    const text = m.source[i]?.label
    if (!text) return
    const center = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2
    ctx.save()
    ctx.setFont('Helvetica, Arial, sans-serif', 8)
    ctx.fillText(text, center - ctx.measureText(text).width / 2, baseline)
    ctx.restore()
  })
}

interface RowMetrics {
  /** Distance from the row top to the top staff line. */
  above: number
  /** Distance from the bottom staff line to the end of the staff part (labels included). */
  below: number
  labels: boolean
  height: number
}

function rowMetrics(o: DrawOptions): RowMetrics {
  const range = o.fullRange ? FULL_RANGE : stepRange(o.notes, o.key ?? 'C')
  const labels = o.notes.some((n) => !!n.label)
  // Room for stems and ledger lines above; the small 8 of the clef hangs 26 px below the staff.
  const above = Math.max(26, (range.max - 8) * STEP + 14)
  const lowest = Math.max(26, -range.min * STEP + 12)
  const below = lowest + (labels ? LABEL_HEIGHT : 0)
  const tab = o.showTab ? STAFF_TO_TAB + TAB_HEIGHT + 14 : 0
  return { above, below, labels, height: above + STAFF_HEIGHT + below + tab }
}

function drawMeasure(ctx: RenderContext, p: Placed, o: DrawOptions, heads: Heads, rowTop: number, row: RowMetrics, isFirst: boolean, isLast: boolean): void {
  const { measure: m } = p
  const metered = isMetered(o.time)
  const topLine = rowTop + row.above
  const stave = decorate(new Stave(p.x, topLine - heads.staveTop, p.width), o, p.firstInLine, isFirst)
  if (isLast && metered) stave.setEndBarType(BarlineType.END)
  const tabTopLine = topLine + STAFF_HEIGHT + row.below + STAFF_TO_TAB
  const tab = o.showTab ? tabStave(p.x, tabTopLine - heads.tabTop, p.width, p.firstInLine) : null
  if (tab && isLast && metered) tab.setEndBarType(BarlineType.END)

  const startX = Math.max(stave.getNoteStartX(), tab?.getNoteStartX() ?? 0)
  stave.setNoteStartX(startX)
  tab?.setNoteStartX(startX)
  if (m.source.length > 0) m.formatter.format(m.voices, Math.max(20, stave.getNoteEndX() - startX - END_PAD))

  stave.setContext(ctx).draw()
  tab?.setContext(ctx).draw()
  if (tab && p.firstInLine) new StaveConnector(stave, tab).setType('singleLeft').setContext(ctx).draw()

  applyTones(m, o)
  // Notes report their x only after they know their stave.
  m.staveNotes.forEach((note) => note.setStave(stave))
  drawBands(ctx, m, o, topLine - row.above + 4, topLine + STAFF_HEIGHT + row.below - (row.labels ? LABEL_HEIGHT : 0))
  m.voices[0]?.draw(ctx, stave)
  if (tab) m.voices[1]?.draw(ctx, tab)
  m.beams.forEach((beam) => beam.setContext(ctx).draw())
  if (row.labels) drawLabels(ctx, m, topLine + STAFF_HEIGHT + row.below - 3)
}

/** Ties join a note to the next one. Across a line break each side gets a half tie. */
function drawTies(ctx: RenderContext, lines: BuiltMeasure[][]): void {
  const flat = lines.flatMap((line, lineIndex) =>
    line.flatMap((m) => m.staveNotes.map((note, i) => ({ note, lineIndex, tie: !!m.source[i]?.tie }))),
  )
  flat.forEach((from, i) => {
    const to = flat[i + 1]
    if (!from.tie || !to) return
    const indexes = { firstIndexes: [0], lastIndexes: [0] }
    if (from.lineIndex === to.lineIndex) {
      new StaveTie({ firstNote: from.note, lastNote: to.note, ...indexes }).setContext(ctx).draw()
    } else {
      new StaveTie({ firstNote: from.note, lastNote: null, ...indexes }).setContext(ctx).draw()
      new StaveTie({ firstNote: null, lastNote: to.note, ...indexes }).setContext(ctx).draw()
    }
  })
}

/**
 * Draws guitar notation into the host: treble clef with the small 8 (sounds an octave lower),
 * optional key and time signature, measures wrapped to the width, optional tab stave under each line.
 */
export function drawStaff(host: HTMLDivElement, o: DrawOptions): Drawn {
  host.replaceChildren()
  const metered = isMetered(o.time)
  const inner = Math.max(120, o.width / o.scale - 2 * MARGIN_X)
  const key = o.key ?? 'C'

  const groups = isMetered(o.time) ? measuresOf(o.notes, o.time) : [o.notes]
  let start = 0
  const onePitch = metered && isOnePitch(o.notes)
  const measures = (groups.length > 0 ? groups : [[]]).map((source) => {
    const built = buildMeasure(source, start, key, metered ? o.time : undefined, o.showTab, onePitch)
    start += source.length
    return built
  })

  const heads = probe(o)
  const lines = breakLines(measures, heads, inner, metered)
  const row = rowMetrics(o)
  const height = lines.length * row.height + (lines.length - 1) * SYSTEM_GAP

  const renderer = new Renderer(host, Renderer.Backends.SVG)
  renderer.resize(o.width, Math.ceil(height * o.scale))
  const ctx = renderer.getContext()
  ctx.scale(o.scale, o.scale)
  ctx.setFillStyle(o.colors.ink)
  ctx.setStrokeStyle(o.colors.ink)

  const lastMeasure = measures[measures.length - 1]
  const staves = lines.map((line, i) => {
    const rowTop = i * (row.height + SYSTEM_GAP)
    placeLine(line, i, i === lines.length - 1, heads, inner, metered).forEach((p) =>
      drawMeasure(ctx, p, o, heads, rowTop, row, p.measure === measures[0], p.measure === lastMeasure),
    )
    const bottomLine = rowTop + row.above + STAFF_HEIGHT
    return {
      top: rowTop * o.scale,
      bottom: (bottomLine + row.below) * o.scale,
      bottomLine: bottomLine * o.scale,
      stepPx: STEP * o.scale,
    }
  })
  drawTies(ctx, lines)
  return { width: o.width, height: Math.ceil(height * o.scale), staves }
}

/** Staff step (0 = bottom line) under a click at host y, in the nearest line system. */
export function stepAtY(staves: readonly StaveBox[], y: number): number | null {
  if (staves.length === 0) return null
  const distance = (s: StaveBox) => (y < s.top ? s.top - y : y > s.bottom ? y - s.bottom : 0)
  const box = staves.reduce((best, s) => (distance(s) < distance(best) ? s : best))
  return Math.round((box.bottomLine - y) / box.stepPx)
}
