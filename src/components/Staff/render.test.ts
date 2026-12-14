import { beforeAll, describe, expect, test, vi } from 'vitest'
import { chordStaff, noteCardStaff, type NoteCard } from '../../lib/learn/cards'
import { parseNotes, singleNote, staffStep } from '../../lib/learn/notation'
import { STAGES } from '../../lib/learn/stages'
import { drawStaff, stepAtY, type DrawOptions } from './render'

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

const COLORS = { ink: '#1c2024', correct: '#1e9e57', wrong: '#b42318', muted: '#8b939b', band: '#eef0f2' }

function draw(options: Partial<DrawOptions> & Pick<DrawOptions, 'notes'>) {
  const host = document.createElement('div')
  document.body.append(host)
  const drawn = drawStaff(host, { showTab: false, width: 600, scale: 1, colors: COLORS, ...options })
  return { host, drawn, svg: host.querySelector('svg')! }
}

describe('drawStaff', () => {
  test('draws a single note with clef on one stave', () => {
    const { svg, drawn } = draw({ notes: [singleNote(64)] })

    expect(svg).not.toBeNull()
    expect(drawn.staves).toHaveLength(1)
    expect(svg.querySelectorAll('path, text').length).toBeGreaterThan(5)
  })

  test('draws an empty staff with only a key signature', () => {
    const { drawn } = draw({ notes: [], key: 'E' })
    expect(drawn.height).toBeGreaterThan(60)
  })

  test('draws a chord, labels and a tab stave', () => {
    const notes = [{ ...chordStaff([-1, 3, 2, 0, 1, 0]).notes[0]!, label: 'C' }]
    const plain = draw({ notes })
    const withTab = draw({ notes, showTab: true })

    expect(withTab.drawn.height).toBeGreaterThan(plain.drawn.height + 60)
    expect(withTab.host.textContent).toContain('C')
  })

  test('wraps a melody into several lines on a narrow host', () => {
    const melody = STAGES[5]!.cards.find((c) => c.kind === 'melody' && c.id === 'm:twinkle')
    if (melody?.kind !== 'melody') throw new Error('melody card missing')

    const wide = draw({ notes: melody.notes, time: melody.time, key: melody.key, width: 1000 })
    const narrow = draw({ notes: melody.notes, time: melody.time, key: melody.key, width: 340, showTab: true })

    expect(narrow.drawn.staves.length).toBeGreaterThan(wide.drawn.staves.length)
    expect(narrow.svg.getAttribute('width')).toBe('340')
  })

  test('draws rests, dots, ties, beams and 6/8', () => {
    for (const card of STAGES[4]!.cards) {
      if (card.kind !== 'rhythm') continue
      expect(() => draw({ notes: card.notes, time: card.time, width: 360 }), card.id).not.toThrow()
    }
  })

  test('draws every lesson picture and every note card of all stages', () => {
    for (const stage of STAGES) {
      for (const screen of stage.lesson) {
        if (!screen.staff) continue
        const o = { notes: screen.staff.notes, key: screen.staff.key, time: screen.staff.time, showTab: !!screen.tab }
        expect(() => draw({ ...o, width: 328 }), `${stage.n} ${screen.title}`).not.toThrow()
      }
      const cards = stage.cards.filter((c): c is NoteCard => c.kind === 'note')
      for (const card of cards) expect(() => draw({ notes: noteCardStaff(card).notes, showTab: true })).not.toThrow()
    }
  })

  test('colors notes by tone and marks the current note with a band', () => {
    const { svg } = draw({
      notes: parseNotes('E4 F4 G4 A3'),
      time: '4/4',
      tones: { 0: 'correct', 1: 'wrong', 2: 'current' },
    })
    const html = svg.outerHTML

    expect(html).toContain(COLORS.correct)
    expect(html).toContain(COLORS.wrong)
    expect(html).toContain(COLORS.band)
  })

  test('scales the drawing', () => {
    const one = draw({ notes: [singleNote(64)], scale: 1 })
    const two = draw({ notes: [singleNote(64)], scale: 2 })
    expect(two.drawn.height).toBeGreaterThan(one.drawn.height * 1.8)
  })
})

describe('stepAtY', () => {
  test('maps a click to the staff step, with the full range reserved', () => {
    const { drawn } = draw({ notes: [], fullRange: true, scale: 2 })
    const box = drawn.staves[0]!

    expect(stepAtY(drawn.staves, box.bottomLine)).toBe(0)
    expect(stepAtY(drawn.staves, box.bottomLine - 7 * box.stepPx)).toBe(staffStep(64))
    expect(stepAtY(drawn.staves, box.bottomLine + 7 * box.stepPx - 2)).toBe(staffStep(40))
    expect(box.bottom).toBeGreaterThan(box.bottomLine + 7 * box.stepPx)
    expect(box.top).toBeLessThanOrEqual(box.bottomLine - 12 * box.stepPx)
  })

  test('picks the nearest line system and handles no staves', () => {
    const staves = [
      { top: 0, bottom: 100, bottomLine: 80, stepPx: 5 },
      { top: 140, bottom: 240, bottomLine: 220, stepPx: 5 },
    ]
    expect(stepAtY(staves, 70)).toBe(2)
    expect(stepAtY(staves, 215)).toBe(1)
    expect(stepAtY(staves, 130)).toBe(18)
    expect(stepAtY([], 10)).toBeNull()
  })
})
