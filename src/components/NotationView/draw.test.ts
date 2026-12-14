import { beforeAll, describe, expect, test, vi } from 'vitest'
import type { NotationBeat, NotationMeasure, NotationTrack } from '@shared/types'
import { drawTrack, scaleForWidth } from './draw'

/** jsdom has no canvas, and VexFlow measures text with one. Every character counts as 7 px wide. */
beforeAll(() => {
  const metrics = (text: string) => ({
    width: text.length * 7,
    actualBoundingBoxAscent: 8,
    actualBoundingBoxDescent: 2,
    actualBoundingBoxLeft: 0,
    actualBoundingBoxRight: text.length * 7,
    fontBoundingBoxAscent: 8,
    fontBoundingBoxDescent: 2,
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    font: '',
    measureText: metrics,
  } as unknown as CanvasRenderingContext2D)
})

const n = (string: number, fret: number, extra: object = {}) => ({ string, fret, ...extra })
const b = (dur: NotationBeat['dur'], notes: NotationBeat['notes'], extra: Partial<NotationBeat> = {}): NotationBeat => ({ dur, notes, ...extra })
const rest = (dur: NotationBeat['dur']): NotationBeat => ({ dur, rest: true, notes: [] })

/** Megalovania style opening, then every feature the view supports. */
const MEASURES: NotationMeasure[] = [
  { sig: [4, 4], beats: [b(16, [n(4, 0)]), b(16, [n(4, 0)]), b(8, [n(2, 3)]), b(8, [n(3, 2)], { dots: 1 }), b(16, [n(3, 1)]), rest(8), b(8, [n(3, 0)]), b(16, [n(4, 3)]), b(16, [n(4, 0)]), b(8, [n(4, 3)])] },
  { beats: [b(8, [n(1, 0)], { tuplet: 3 }), b(8, [n(2, 1)], { tuplet: 3 }), b(8, [n(3, 2)], { tuplet: 3 }), b(4, [n(6, 0), n(5, 2), n(4, 2)]), b(2, [n(1, 12)])] },
  { sig: [3, 4], beats: [b(2, [n(1, 12, { tie: true })], { dots: 1 })] },
  { beats: [b(4, [n(3, 0, { dead: true })]), rest(4), b(4, [n(6, 3)])] },
  { beats: [] },
  { sig: [4, 4], beats: [b(1, [n(6, 3, { tie: true }), n(1, 3)])] },
]

const TRACK: NotationTrack = {
  index: 0,
  name: 'Lead Melody',
  instrument: 'Overdriven Guitar',
  tuning: [40, 45, 50, 55, 59, 64],
  measures: MEASURES,
}

function draw(width: number, showTab: boolean, track: NotationTrack = TRACK) {
  const host = document.createElement('div')
  document.body.append(host)
  const size = drawTrack(host, track, { width, showTab, ink: '#1c2024' })
  return { host, size, svg: host.querySelector('svg') }
}

describe('drawTrack', () => {
  test('draws staff and tab for a track with ties, tuplets, dots, rests and signature changes', () => {
    const { svg, size } = draw(1000, true)

    expect(svg).not.toBeNull()
    expect(size.width).toBeGreaterThanOrEqual(1000)
    expect(size.height).toBeGreaterThan(100)
    expect(svg!.querySelectorAll('path, text, rect').length).toBeGreaterThan(50)
  })

  test('is shorter without the tab stave', () => {
    const withTab = draw(1000, true).size.height
    const without = draw(1000, false).size.height

    expect(without).toBeLessThan(withTab)
  })

  test('wraps into more lines on a phone', () => {
    const wide = draw(1000, true).size.height
    const phone = draw(360, true).size.height

    expect(phone).toBeGreaterThan(wide)
  })

  test('draws a long track without throwing', () => {
    const long = { ...TRACK, measures: Array.from({ length: 12 }, () => MEASURES).flat() }

    expect(() => draw(800, true, long)).not.toThrow()
  })

  test('scales the engraving down on narrow screens', () => {
    expect(scaleForWidth(360)).toBeLessThan(scaleForWidth(700))
    expect(scaleForWidth(1100)).toBe(1)
  })
})
