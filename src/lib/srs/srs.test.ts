import { describe, expect, test } from 'vitest'
import {
  addDays,
  applyGrade,
  dueAfter,
  gradeFor,
  isDue,
  isNew,
  newCardState,
  parseCardState,
  startOfDay,
  type CardState,
} from './leitner'
import { advance, buildSession, clampNewPerDay, currentCard, startSession, type DeckCard } from './session'
import { computeUnlocked, stageProgress } from './unlock'

const NOW = new Date(2026, 10, 19, 10, 30).getTime()
const DAY = (n: number) => new Date(2026, 10, 19 + n).getTime()

function inBox(id: string, box: number, due = NOW): CardState {
  return { id, box, due, reps: box, lapses: 0, last: NOW - 1000 }
}

function statesOf(list: CardState[]): Record<string, CardState> {
  return Object.fromEntries(list.map((s) => [s.id, s]))
}

describe('leitner', () => {
  test('grades a fast correct answer good, a slow one hard, a wrong one wrong', () => {
    expect(gradeFor(true, 1500)).toBe('good')
    expect(gradeFor(true, 4000)).toBe('good')
    expect(gradeFor(true, 4001)).toBe('hard')
    expect(gradeFor(false, 500)).toBe('wrong')
  })

  test('a new card answered correctly enters box 1 and is due in the same session', () => {
    const next = applyGrade(newCardState('a'), 'good', NOW)
    expect(next.box).toBe(1)
    expect(next.due).toBe(NOW)
    expect(next.reps).toBe(1)
    expect(isDue(next, NOW)).toBe(true)
  })

  test('good answers move through intervals of 1, 3, 7 and 21 days', () => {
    const due = [1, 2, 3, 4].map((box) => applyGrade(inBox('a', box), 'good', NOW))
    expect(due.map((s) => s.box)).toEqual([2, 3, 4, 5])
    expect(due.map((s) => s.due)).toEqual([DAY(1), DAY(3), DAY(7), DAY(21)])
  })

  test('box 5 stays box 5 with a 21 day interval', () => {
    const next = applyGrade(inBox('a', 5), 'good', NOW)
    expect(next.box).toBe(5)
    expect(next.due).toBe(DAY(21))
  })

  test('a hard answer keeps the box and repeats its interval', () => {
    const next = applyGrade(inBox('a', 3), 'hard', NOW)
    expect(next.box).toBe(3)
    expect(next.due).toBe(DAY(3))
    expect(next.lapses).toBe(0)
  })

  test('a hard answer on a new card enters box 1', () => {
    expect(applyGrade(newCardState('a'), 'hard', NOW).box).toBe(1)
  })

  test('a wrong answer sends the card to box 1, due now, and counts a lapse', () => {
    const next = applyGrade(inBox('a', 4), 'wrong', NOW)
    expect(next).toMatchObject({ box: 1, due: NOW, lapses: 1, last: NOW })
  })

  test('applyGrade returns a new object and leaves the input unchanged', () => {
    const before = inBox('a', 2)
    const copy = { ...before }
    applyGrade(before, 'good', NOW)
    expect(before).toEqual(copy)
  })

  test('day helpers use local midnight', () => {
    expect(startOfDay(NOW)).toBe(DAY(0))
    expect(addDays(NOW, 3)).toBe(DAY(3))
    expect(dueAfter(1, NOW)).toBe(NOW)
    expect(dueAfter(2, NOW)).toBe(DAY(1))
  })

  test('isNew and isDue read missing states as new and not due', () => {
    expect(isNew(undefined)).toBe(true)
    expect(isDue(undefined, NOW)).toBe(false)
    expect(isDue(inBox('a', 2, DAY(1)), NOW)).toBe(false)
    expect(isDue(inBox('a', 2, DAY(1)), DAY(1))).toBe(true)
  })

  test('parseCardState rejects junk and clamps the box', () => {
    expect(parseCardState(null)).toBeNull()
    expect(parseCardState({ box: 2 })).toBeNull()
    expect(parseCardState({ id: 'a', box: 9, due: 'x' })).toEqual({
      id: 'a',
      box: 5,
      due: 0,
      reps: 0,
      lapses: 0,
      last: 0,
    })
  })
})

describe('session builder', () => {
  const deck: DeckCard[] = [
    { id: 's1a', stage: 1 },
    { id: 's1b', stage: 1 },
    { id: 's1c', stage: 1 },
    { id: 's1d', stage: 1 },
    { id: 's1e', stage: 1 },
    { id: 's1f', stage: 1 },
    { id: 's2a', stage: 2 },
    { id: 'song', stage: 0 },
  ]
  const base = { deck, now: NOW, newPerDay: 4, newDoneToday: 0, unlockedStage: 1 }

  test('clamps new cards per day to 3 to 5', () => {
    expect([1, 3, 4, 5, 9, Number.NaN].map(clampNewPerDay)).toEqual([3, 3, 4, 5, 5, 3])
  })

  test('puts due cards first, oldest due date first, then new cards', () => {
    const states = statesOf([inBox('s1a', 2, DAY(-1)), inBox('s1b', 3, DAY(-3)), inBox('s1c', 2, DAY(2))])

    const plan = buildSession({ ...base, states })

    expect(plan.due).toEqual(['s1b', 's1a'])
    expect(plan.queue.slice(0, 2)).toEqual(['s1b', 's1a'])
    expect(plan.fresh).toHaveLength(4)
  })

  test('takes new cards only from unlocked stages and gives one slot to a song chord', () => {
    const plan = buildSession({ ...base, states: {} })

    expect(plan.fresh).toEqual(['s1a', 's1b', 's1c', 'song'])
    expect(plan.fresh).not.toContain('s2a')
  })

  test('fills free slots with song chords when the stages run out', () => {
    const states = statesOf(['s1a', 's1b', 's1c', 's1d', 's1e'].map((id) => inBox(id, 2, DAY(5))))

    const plan = buildSession({ ...base, states })

    expect(plan.fresh).toEqual(['s1f', 'song'])
  })

  test('subtracts new cards already introduced today', () => {
    expect(buildSession({ ...base, states: {}, newDoneToday: 3 }).fresh).toHaveLength(1)
    expect(buildSession({ ...base, states: {}, newDoneToday: 4 }).fresh).toEqual([])
  })

  test('caps due cards per session', () => {
    const states = statesOf(deck.map((c) => inBox(c.id, 2, DAY(-1))))
    expect(buildSession({ ...base, states, maxDue: 3 }).due).toHaveLength(3)
  })
})

describe('session queue', () => {
  const plan = { due: [], fresh: [], queue: ['a', 'b', 'c', 'd', 'e', 'f'] }

  test('a wrong card comes back as the 4th card', () => {
    const s = advance(startSession(plan), 'wrong', applyGrade(inBox('a', 3), 'wrong', NOW), NOW)

    expect(s.queue).toEqual(['b', 'c', 'd', 'a', 'e', 'f'])
    expect(s.queue.indexOf('a')).toBeLessThan(4)
  })

  test('a wrong card in a short queue comes back at the end', () => {
    const s = advance(startSession({ ...plan, queue: ['a', 'b'] }), 'wrong', inBox('a', 1), NOW)
    expect(s.queue).toEqual(['b', 'a'])
  })

  test('a card that lands in box 1 returns at the end of the session', () => {
    const s = advance(startSession(plan), 'good', applyGrade(newCardState('a'), 'good', NOW), NOW)
    expect(s.queue).toEqual(['b', 'c', 'd', 'e', 'f', 'a'])
  })

  test('a card that moves to box 2 or higher leaves the session', () => {
    const s = advance(startSession(plan), 'good', applyGrade(inBox('a', 1), 'good', NOW), NOW)
    expect(s.queue).toEqual(['b', 'c', 'd', 'e', 'f'])
    expect(currentCard(s)).toBe('b')
  })

  test('a card shown 4 times leaves the session even when wrong', () => {
    let s = startSession({ ...plan, queue: ['a'] })
    for (let i = 0; i < 4; i++) s = advance(s, 'wrong', inBox('a', 1), NOW)
    expect(s.queue).toEqual([])
    expect(s.shown.a).toBe(4)
  })

  test('advance on an empty queue changes nothing', () => {
    const empty = startSession({ ...plan, queue: [] })
    expect(advance(empty, 'good', inBox('a', 2), NOW)).toBe(empty)
    expect(currentCard(empty)).toBeNull()
  })
})

describe('stage unlock', () => {
  const stage1 = ['a', 'b', 'c', 'd', 'e']
  const stage2 = ['f', 'g']
  const stage3 = ['h']

  test('counts seen and mastered cards', () => {
    const states = statesOf([inBox('a', 3), inBox('b', 5), inBox('c', 2), inBox('d', 1)])

    const p = stageProgress(stage1, states)

    expect(p).toMatchObject({ total: 5, seen: 4, mastered: 2, complete: false })
    expect(p.ratio).toBeCloseTo(0.4)
  })

  test('a stage is complete at 80% of cards in box 3 or higher', () => {
    const four = statesOf(['a', 'b', 'c', 'd'].map((id) => inBox(id, 3)))
    const three = statesOf(['a', 'b', 'c'].map((id) => inBox(id, 4)))

    expect(stageProgress(stage1, four).complete).toBe(true)
    expect(stageProgress(stage1, three).complete).toBe(false)
    expect(stageProgress([], {}).complete).toBe(false)
  })

  test('unlocks the next stage, and several in a row when each is complete', () => {
    const one = statesOf(['a', 'b', 'c', 'd'].map((id) => inBox(id, 3)))
    const two = statesOf(['a', 'b', 'c', 'd', 'f', 'g'].map((id) => inBox(id, 3)))

    expect(computeUnlocked([stage1, stage2, stage3], {}, 1)).toBe(1)
    expect(computeUnlocked([stage1, stage2, stage3], one, 1)).toBe(2)
    expect(computeUnlocked([stage1, stage2, stage3], two, 1)).toBe(3)
  })

  test('never locks a stage again and never passes the last stage', () => {
    const all = statesOf(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => inBox(id, 5)))

    expect(computeUnlocked([stage1, stage2, stage3], {}, 2)).toBe(2)
    expect(computeUnlocked([stage1, stage2, stage3], all, 1)).toBe(3)
    expect(computeUnlocked([stage1, stage2, stage3], {}, 0)).toBe(1)
  })
})
