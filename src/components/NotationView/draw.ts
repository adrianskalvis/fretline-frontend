import {
  BarlineType,
  Renderer,
  Stave,
  StaveConnector,
  StaveTie,
  TabStave,
  TabTie,
  type RenderContext,
} from 'vexflow/bravura'
import type { NotationTrack } from '@shared/types'
import { buildMeasure, type BuiltMeasure } from './build'
import {
  breakLines,
  pitchRange,
  resolveSignatures,
  stepsOutsideStaff,
  tieLinks,
  type LineLayout,
  type ResolvedSignature,
} from './layout'

export interface DrawOptions {
  /** Width of the host element in CSS pixels. */
  width: number
  showTab: boolean
  /** CSS color for all strokes and glyphs. */
  ink: string
}

const CLEF = 'treble'
const CLEF_ANNOTATION = '8vb'
/** VexFlow's minimum already includes note padding; this adds a little air. */
const SPACING = 1.15
/** A measure with one whole note still gets this much room for its notes. */
const MIN_NOTE_ROOM = 72
/** Width after the last note of a measure, before the barline. */
const MEASURE_END_PAD = 14
const MAX_LAST_LINE_STRETCH = 1.5
/** Left margin so the first measure number is not clipped. */
const MARGIN_X = 8
/** Half a staff space: the height of one letter step. */
const STEP_PX = 5
const STAFF_HEIGHT = 40
const TAB_HEIGHT = 65
const ROOM_ABOVE = 26
const TUPLET_ROOM = 16
const STAFF_TO_TAB = 38
const SYSTEM_GAP = 34
const PROBE_WIDTH = 400

/** Phones get a smaller engraving so a measure of sixteenths fits the screen. */
export function scaleForWidth(width: number): number {
  if (width < 480) return 0.72
  if (width < 820) return 0.86
  return 1
}

interface Probes {
  /** Space before the first note in a measure without clef or time signature. */
  plain: number
  /** Extra space the clef takes at the start of a line. */
  lead: number
  timeSignature: (sig: readonly [number, number]) => number
}

function probe(showTab: boolean): Probes {
  const start = (prepare: (stave: Stave) => void, tab = false): number => {
    const stave = tab ? new TabStave(0, 0, PROBE_WIDTH) : new Stave(0, 0, PROBE_WIDTH)
    prepare(stave)
    return stave.getNoteStartX()
  }
  const plain = start(() => undefined)
  const clef = start((s) => s.addClef(CLEF, 'default', CLEF_ANNOTATION))
  const tabClef = showTab ? start((s) => s.addClef('tab'), true) : 0
  const cache = new Map<string, number>()
  return {
    plain,
    lead: Math.max(clef, tabClef) - plain,
    timeSignature: (sig) => {
      const key = `${sig[0]}/${sig[1]}`
      const known = cache.get(key)
      if (known !== undefined) return known
      const width = start((s) => s.addTimeSignature(key)) - plain
      cache.set(key, width)
      return width
    },
  }
}

interface SystemBox {
  staveY: number
  tabY: number
  bottom: number
}

/** Vertical room for one line, from its highest and lowest note. */
function systemBox(track: NotationTrack, line: LineLayout, built: readonly BuiltMeasure[], top: number, showTab: boolean): SystemBox {
  const range = pitchRange(track.measures, track.tuning, line.start, line.end)
  const above = range ? Math.max(0, stepsOutsideStaff(range.high)) * STEP_PX : 0
  const below = range ? Math.max(0, -stepsOutsideStaff(range.low)) * STEP_PX : 0
  const hasTuplet = built.slice(line.start, line.end).some((m) => m.tuplets.length > 0)
  const staveY = top + ROOM_ABOVE + above + (hasTuplet ? TUPLET_ROOM : 0)
  const tabY = staveY + STAFF_HEIGHT + below + STAFF_TO_TAB
  const bottom = showTab ? tabY + TAB_HEIGHT : staveY + STAFF_HEIGHT + below + 12
  return { staveY, tabY, bottom: bottom + SYSTEM_GAP }
}

interface MeasureFrame {
  index: number
  x: number
  width: number
  firstInLine: boolean
  last: boolean
}

function drawMeasure(
  ctx: RenderContext,
  measure: BuiltMeasure,
  frame: MeasureFrame,
  sig: ResolvedSignature,
  box: SystemBox,
  showTab: boolean,
): void {
  const stave = new Stave(frame.x, box.staveY, frame.width, { spaceAboveStaffLn: 0 })
  const tab = showTab ? new TabStave(frame.x, box.tabY, frame.width, { spaceAboveStaffLn: 0 }) : null
  if (frame.firstInLine) {
    stave.addClef(CLEF, 'default', CLEF_ANNOTATION).setMeasure(frame.index + 1)
    tab?.addClef('tab')
  }
  if (sig.changed) stave.addTimeSignature(`${sig.sig[0]}/${sig.sig[1]}`)
  if (frame.last) {
    stave.setEndBarType(BarlineType.END)
    tab?.setEndBarType(BarlineType.END)
  }
  // Both staves start their notes at the same x so tab numbers sit under their noteheads.
  const startX = Math.max(stave.getNoteStartX(), tab?.getNoteStartX() ?? 0)
  stave.setNoteStartX(startX)
  tab?.setNoteStartX(startX)
  stave.setContext(ctx).draw()
  tab?.setContext(ctx).draw()
  if (tab && frame.firstInLine) new StaveConnector(stave, tab).setType('singleLeft').setContext(ctx).draw()

  const room = Math.max(stave.getNoteEndX() - startX - MEASURE_END_PAD, measure.minWidth * 0.6)
  measure.formatter.format(measure.voices, room)
  measure.voices[0]!.draw(ctx, stave)
  if (tab) measure.voices[1]!.draw(ctx, tab)
  measure.beams.forEach((beam) => beam.setContext(ctx).draw())
  measure.tuplets.forEach((tuplet) => tuplet.setContext(ctx).draw())
}

function drawTies(
  ctx: RenderContext,
  track: NotationTrack,
  built: readonly BuiltMeasure[],
  lineOf: readonly number[],
  showTab: boolean,
): void {
  for (const link of tieLinks(track.measures)) {
    const from = built[link.from.measure]!
    const to = built[link.to.measure]!
    const firstIndexes = [from.noteIndex[link.from.beat]?.get(link.string) ?? 0]
    const lastIndexes = [to.noteIndex[link.to.beat]?.get(link.string) ?? 0]
    const sameLine = lineOf[link.from.measure] === lineOf[link.to.measure]
    const pairs: [BuiltMeasure['staveNotes'] | BuiltMeasure['tabNotes'], BuiltMeasure['staveNotes'] | BuiltMeasure['tabNotes'], typeof StaveTie][] = [
      [from.staveNotes, to.staveNotes, StaveTie],
    ]
    if (showTab) pairs.push([from.tabNotes, to.tabNotes, TabTie])
    for (const [firstNotes, lastNotes, Tie] of pairs) {
      const firstNote = firstNotes[link.from.beat]!
      const lastNote = lastNotes[link.to.beat]!
      // A tie over a line break is drawn as two halves, one at each line end.
      const parts = sameLine
        ? [{ firstNote, lastNote }]
        : [{ firstNote, lastNote: null }, { firstNote: null, lastNote }]
      parts.forEach((notes) => new Tie({ ...notes, firstIndexes, lastIndexes }).setContext(ctx).draw())
    }
  }
}

/** Draws the whole track into host as one SVG. Returns the drawn size in CSS pixels. */
export function drawTrack(host: HTMLDivElement, track: NotationTrack, options: DrawOptions): { width: number; height: number } {
  const { showTab, ink } = options
  const scale = scaleForWidth(options.width)
  const signatures = resolveSignatures(track.measures)
  const built = track.measures.map((m, i) => buildMeasure(m, signatures[i]!.sig, track.tuning, showTab))
  const probes = probe(showTab)
  const natural = built.map(
    (m, i) =>
      probes.plain + Math.max(m.minWidth * SPACING, MIN_NOTE_ROOM) + MEASURE_END_PAD + (signatures[i]!.changed ? probes.timeSignature(signatures[i]!.sig) : 0),
  )
  const available = options.width / scale - MARGIN_X * 2
  // A measure wider than the screen keeps its width; the host scrolls sideways.
  const lineWidth = Math.max(available, ...natural.map((w) => w + probes.lead))
  const lines = breakLines(natural, { lineWidth, leadWidth: probes.lead, maxLastStretch: MAX_LAST_LINE_STRETCH })

  let top = 0
  const boxes = lines.map((line) => {
    const box = systemBox(track, line, built, top, showTab)
    top = box.bottom
    return box
  })

  const renderer = new Renderer(host, Renderer.Backends.SVG)
  const width = (lineWidth + MARGIN_X * 2) * scale
  const height = Math.max(top, 1) * scale
  renderer.resize(width, height)
  const ctx = renderer.getContext()
  ctx.scale(scale, scale)
  ctx.setFillStyle(ink)
  ctx.setStrokeStyle(ink)

  const lineOf: number[] = []
  lines.forEach((line, lineIndex) => {
    let x = MARGIN_X
    line.widths.forEach((measureWidth, offset) => {
      const index = line.start + offset
      lineOf[index] = lineIndex
      const frame = { index, x, width: measureWidth, firstInLine: offset === 0, last: index === built.length - 1 }
      drawMeasure(ctx, built[index]!, frame, signatures[index]!, boxes[lineIndex]!, showTab)
      x += measureWidth
    })
  })
  drawTies(ctx, track, built, lineOf, showTab)
  return { width, height }
}
