import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { ChordDiagram } from './ChordDiagram'
import { diagramLayout, dotMarks, fretWindow } from './layout'
import type { ChordShape } from './types'

const C: ChordShape = { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], barres: [], baseFret: 1 }
const F: ChordShape = {
  frets: [1, 3, 3, 2, 1, 1],
  fingers: [1, 3, 4, 2, 1, 1],
  barres: [{ fret: 1, from: 0, to: 5 }],
  baseFret: 1,
}
const C_AT_8: ChordShape = {
  frets: [8, 10, 10, 9, 8, 8],
  fingers: [1, 3, 4, 2, 1, 1],
  barres: [{ fret: 8, from: 0, to: 5 }],
  baseFret: 8,
}
const WIDE: ChordShape = { frets: [-1, 3, 5, 7, 5, 3], fingers: [0, 1, 2, 4, 3, 1], barres: [], baseFret: 3 }

const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent)

describe('fretWindow', () => {
  test('shows 4 frets from the nut for an open chord', () => {
    expect(fretWindow(C)).toEqual({ start: 1, count: 4 })
  })

  test('starts at baseFret up the neck', () => {
    expect(fretWindow(C_AT_8)).toEqual({ start: 8, count: 4 })
  })

  test('grows to 5 frets when the shape spans 5', () => {
    expect(fretWindow(WIDE)).toEqual({ start: 3, count: 5 })
  })
})

describe('diagramLayout', () => {
  test('sm is 96 px wide and keeps that width with 5 frets', () => {
    expect(diagramLayout(C, 'sm', true, false).width).toBe(96)
    expect(diagramLayout(WIDE, 'sm', true, false).width).toBe(96)
  })

  test('low E is at the bottom by default and at the top when flipped', () => {
    const bottom = diagramLayout(C, 'md', true, false)
    const top = diagramLayout(C, 'md', false, false)

    expect(bottom.stringY(0)).toBeGreaterThan(bottom.stringY(5))
    expect(top.stringY(0)).toBeLessThan(top.stringY(5))
  })

  test('string widths run from 3.2 px to 1 px at lg and scale down at sm', () => {
    const lg = diagramLayout(C, 'lg', true, false)
    const sm = diagramLayout(C, 'sm', true, false)

    expect(lg.stringWidth(0)).toBeCloseTo(3.2)
    expect(lg.stringWidth(5)).toBeCloseTo(1)
    expect(sm.stringWidth(0)).toBeCloseTo(1.6)
  })

  test('dots sit in the middle of their fret column', () => {
    const layout = diagramLayout(C, 'md', true, false)

    expect(layout.fretX(1)).toBeCloseTo(layout.gridLeft + layout.columnWidth / 2)
    expect(layout.fretX(3)).toBeCloseTo(layout.gridLeft + layout.columnWidth * 2.5)
  })
})

describe('dotMarks', () => {
  test('skips strings covered by the barre', () => {
    expect(dotMarks(F)).toEqual([
      { string: 1, fret: 3, finger: 3 },
      { string: 2, fret: 3, finger: 4 },
      { string: 3, fret: 2, finger: 2 },
    ])
  })
})

describe('ChordDiagram', () => {
  test('draws name, fret numbers 1 to 4, finger dots, one o per open string and one x per muted string', () => {
    const { container } = render(<ChordDiagram name="C" shape={C} />)

    expect(texts(container, '.cd-name')).toEqual(['C'])
    expect(texts(container, '.cd-numbers text')).toEqual(['1', '2', '3', '4'])
    expect(texts(container, '.cd-finger').sort()).toEqual(['1', '2', '3'])
    expect(container.querySelectorAll('.cd-marks circle')).toHaveLength(2)
    expect(container.querySelectorAll('.cd-marks path')).toHaveLength(1)
    expect(container.querySelector('.cd-nut')).not.toBeNull()
  })

  test('draws a barre as one bar with its finger number', () => {
    const { container } = render(<ChordDiagram name="F" shape={F} />)

    expect(container.querySelectorAll('.cd-dots rect')).toHaveLength(1)
    expect(container.querySelectorAll('.cd-dots circle')).toHaveLength(3)
    expect(texts(container, '.cd-finger').sort()).toEqual(['1', '2', '3', '4'])
  })

  test('numbers the columns 8 to 11 and drops the thick nut up the neck', () => {
    const { container } = render(<ChordDiagram name="C" shape={C_AT_8} />)

    expect(texts(container, '.cd-numbers text')).toEqual(['8', '9', '10', '11'])
    expect(container.querySelector('.cd-nut')).toBeNull()
  })

  test('hideName removes the label and highlight adds the outline class', () => {
    const { container } = render(<ChordDiagram name="C" shape={C} size="sm" hideName highlight />)
    const svg = container.querySelector('svg')!

    expect(container.querySelector('.cd-name')).toBeNull()
    expect(svg.classList.contains('is-highlight')).toBe(true)
    expect(svg.getAttribute('aria-label')).toBe('C chord, strings low to high: x 3 2 0 1 0')
  })
})
