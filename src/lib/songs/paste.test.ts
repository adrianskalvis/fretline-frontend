import { describe, expect, test } from 'vitest'
import { chordLineTokens, hasMusic, isChordLine, isTabLine, parseChordSheet, pastedSong } from './paste'
import { chordsInOrder } from './sheet'

/** Ultimate Guitar style: bracket labels, chord line above lyric line, capo line. */
const BRACKET_SHEET = `Capo 2

[Intro]
Em7  G  Dsus4  A7sus4

[Verse 1]
Em7              G
Today is gonna be the day
             Dsus4                  A7sus4
That they're gonna throw it back to you

[Chorus]
        Cadd9      Em7   G
And all the roads we have to walk are winding
`

/** Songbook style: "Chorus:" labels, a label with chords on the same line, a repeat mark. */
const COLON_SHEET = `Intro: G  D  Em  C  x2

Verse 1:
G                D
I walked across an empty land
Em                     C
I knew the pathway like the back of my hand

Chorus:
C        G/B       Am7
Oh simple thing where have you gone
no chords on this line
`

/** Riff as ASCII tab followed by a chord part, with Windows line endings. */
const TAB_SHEET = [
  '[Riff]',
  'e|-----------------|-----------------|',
  'B|-----------------|-----------------|',
  'G|-----------------|-----------------|',
  'D|-------5-7-----7-|-8-----8-7-----5-|',
  'A|-----5-----5-----|---5-------5-----|',
  'E|-5-7-------------|-----------------|',
  '',
  '[Verse]',
  'Am        F',
  'A day in the life',
  '| C | G | Am | F |',
].join('\r\n')

describe('line detection', () => {
  test('accepts a line of chord names with bars and repeat marks', () => {
    expect(isChordLine('| G  D/F# | Em7 (x2)')).toBe(true)
    expect(isChordLine('N.C.  A7')).toBe(true)
  })

  test('rejects lyric lines that start with a chord shaped word', () => {
    expect(isChordLine('A day in the life')).toBe(false)
    expect(isChordLine('Am I the only one')).toBe(false)
    expect(isChordLine('')).toBe(false)
  })

  test('reports the column of each chord, without decoration', () => {
    expect(chordLineTokens('  |G    (D)')).toEqual([{ chord: 'G', col: 3 }, { chord: 'D', col: 9 }])
  })

  test('recognises tab lines by their dashes', () => {
    expect(isTabLine('e|--0--2h3--|')).toBe(true)
    expect(isTabLine('D|-------5-7-----7-|')).toBe(true)
    expect(isTabLine('Well - I never')).toBe(false)
    expect(isTabLine('G  D  Em')).toBe(false)
  })
})

describe('parseChordSheet', () => {
  test('bracket labels, chord over lyric pairs and a capo line', () => {
    const { sections, capo } = parseChordSheet(BRACKET_SHEET)

    expect(capo).toBe(2)
    expect(sections.map((s) => s.label)).toEqual(['Intro', 'Verse 1', 'Chorus'])
    expect(sections[0]!.lines).toEqual([
      { type: 'chords', chords: [{ chord: 'Em7', col: 0 }, { chord: 'G', col: 5 }, { chord: 'Dsus4', col: 8 }, { chord: 'A7sus4', col: 15 }] },
    ])
    expect(sections[1]!.lines[0]).toEqual({
      type: 'lyric',
      text: 'Today is gonna be the day',
      chords: [{ chord: 'Em7', col: 0 }, { chord: 'G', col: 17 }],
    })
    expect(sections[1]!.lines).toHaveLength(2)
    expect(chordsInOrder(sections)).toEqual(['Em7', 'G', 'Dsus4', 'A7sus4', 'Cadd9'])
  })

  test('"Chorus:" labels, chords after a label and a line without chords', () => {
    const { sections, capo } = parseChordSheet(COLON_SHEET)

    expect(capo).toBeUndefined()
    expect(sections.map((s) => s.label)).toEqual(['Intro', 'Verse 1', 'Chorus'])
    expect(sections[0]!.lines).toEqual([
      { type: 'chords', chords: [{ chord: 'G', col: 0 }, { chord: 'D', col: 3 }, { chord: 'Em', col: 6 }, { chord: 'C', col: 10 }] },
    ])
    expect(sections[2]!.lines[0]).toEqual({
      type: 'lyric',
      text: 'Oh simple thing where have you gone',
      chords: [{ chord: 'C', col: 0 }, { chord: 'G/B', col: 9 }, { chord: 'Am7', col: 19 }],
    })
    expect(sections[2]!.lines[1]).toEqual({ type: 'lyric', text: 'no chords on this line', chords: [] })
  })

  test('ASCII tab becomes one tab block and the chord part still parses', () => {
    const { sections } = parseChordSheet(TAB_SHEET)

    expect(sections.map((s) => s.label)).toEqual(['Riff', 'Verse'])
    expect(sections[0]!.lines).toHaveLength(1)
    const tab = sections[0]!.lines[0]!
    expect(tab.type).toBe('tab')
    expect(tab.type === 'tab' ? tab.lines : []).toHaveLength(6)
    expect(sections[1]!.lines[0]).toEqual({
      type: 'lyric',
      text: 'A day in the life',
      chords: [{ chord: 'Am', col: 0 }, { chord: 'F', col: 10 }],
    })
    expect(sections[1]!.lines[1]).toEqual({
      type: 'chords',
      chords: [{ chord: 'C', col: 2 }, { chord: 'G', col: 6 }, { chord: 'Am', col: 10 }, { chord: 'F', col: 15 }],
    })
  })

  test('reads ChordPro inline chords', () => {
    const { sections } = parseChordSheet('[Am]Hello [G]world\n[C] [G]')

    expect(sections[0]!.lines).toEqual([
      { type: 'lyric', text: 'Hello world', chords: [{ chord: 'Am', col: 0 }, { chord: 'G', col: 6 }] },
      { type: 'chords', chords: [{ chord: 'C', col: 1 }, { chord: 'G', col: 5 }] },
    ])
  })

  test('collapses blank lines and returns nothing for empty input', () => {
    expect(parseChordSheet('\n\n  \n').sections).toEqual([])
    expect(parseChordSheet('G\n\n\n\nD').sections[0]!.lines.map((l) => l.type)).toEqual(['chords', 'blank', 'chords'])
  })
})

describe('pastedSong', () => {
  test('builds a paste song with a stable id and the capo from the sheet', () => {
    const a = pastedSong(BRACKET_SHEET, ' Wonderwall ', 'Oasis', 1000)
    const b = pastedSong(BRACKET_SHEET, 'Other title', '', 2000)

    expect(a.id).toBe(b.id)
    expect(a.id.startsWith('paste:')).toBe(true)
    expect(a).toMatchObject({ source: 'paste', title: 'Wonderwall', artist: 'Oasis', kind: 'chords', capo: 2, fetchedAt: 1000 })
    expect(b.title).toBe('Other title')
  })

  test('names an untitled song and marks a tab only sheet as tab', () => {
    const song = pastedSong('e|--0--2--3--|\nB|--1--3--0--|', '', '', 1)

    expect(song.title).toBe('Pasted song')
    expect(song.kind).toBe('tab')
  })
})

describe('hasMusic', () => {
  test('is false for plain prose and true once a chord appears', () => {
    expect(hasMusic(parseChordSheet('just some words\nand more words').sections)).toBe(false)
    expect(hasMusic(parseChordSheet(COLON_SHEET).sections)).toBe(true)
    expect(hasMusic(parseChordSheet(TAB_SHEET).sections)).toBe(true)
  })
})
