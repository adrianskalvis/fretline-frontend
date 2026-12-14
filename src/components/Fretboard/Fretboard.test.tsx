import { fireEvent, render } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { Fretboard } from './Fretboard'

const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent)

describe('Fretboard', () => {
  test('numbers every column, fret 0 included', () => {
    const { container } = render(<Fretboard fromFret={0} toFret={5} />)

    expect(texts(container, '.fb-numbers text')).toEqual(['0', '1', '2', '3', '4', '5'])
  })

  test('draws single inlays at 3 5 7 9 and a double inlay at 12', () => {
    const { container } = render(<Fretboard fromFret={0} toFret={12} />)

    expect(container.querySelectorAll('.fb-inlays circle')).toHaveLength(6)
  })

  test('reports the tapped string and fret', () => {
    const onTap = vi.fn()
    const { container } = render(<Fretboard fromFret={0} toFret={4} onTap={onTap} />)
    const target = container.querySelector('[aria-label="String 6, fret 3"]')!

    fireEvent.click(target)

    expect(container.querySelectorAll('.fb-taps rect')).toHaveLength(30)
    expect(onTap).toHaveBeenCalledWith(0, 3)
  })

  test('tap targets are at least 40 px on both sides', () => {
    const { container } = render(<Fretboard fromFret={0} toFret={4} onTap={() => {}} />)
    const rect = container.querySelector('.fb-taps rect')!

    expect(Number(rect.getAttribute('width'))).toBeGreaterThanOrEqual(40)
    expect(Number(rect.getAttribute('height'))).toBeGreaterThanOrEqual(40)
  })

  test('draws marks with tone classes, labels and note names', () => {
    const { container } = render(
      <Fretboard
        fromFret={0}
        toFret={5}
        showNoteNames
        marks={[
          { string: 0, fret: 3, tone: 'correct' },
          { string: 5, fret: 0, label: '1', tone: 'wrong' },
          { string: 2, fret: 9 },
        ]}
      />,
    )

    expect(container.querySelectorAll('.fb-mark')).toHaveLength(2)
    expect(container.querySelector('.fb-mark-correct text')?.textContent).toBe('G')
    expect(container.querySelector('.fb-mark-wrong.is-open text')?.textContent).toBe('1')
  })

  test('low E is the bottom row by default and the top row when flipped', () => {
    const mark = [{ string: 0, fret: 1 }]
    const bottom = render(<Fretboard fromFret={0} toFret={3} marks={mark} />)
    const top = render(<Fretboard fromFret={0} toFret={3} marks={mark} lowStringBottom={false} />)
    const y = (root: Element) => Number(root.querySelector('.fb-mark circle')!.getAttribute('cy'))

    expect(y(bottom.container)).toBeGreaterThan(y(top.container))
  })
})
