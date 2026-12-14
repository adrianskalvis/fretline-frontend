import type { ChordToken, SheetLine, SheetSection, Song } from '@shared/types'
import { parseChordName } from '../music/chordName'

/** A line is a chord line when at least this share of its tokens parse as chord names. */
export const CHORD_LINE_SHARE = 0.6
/** A tab line holds at least this many dashes. */
const TAB_MIN_DASHES = 5

const LABEL_WORDS =
  'intro|verse|chorus|pre[- ]?chorus|post[- ]?chorus|bridge|outro|solo|interlude|instrumental|refrain|hook|coda|tag|break|riff|ending'
const BRACKET_LABEL_RE = /^\s*\[([^\]]+)\]\s*(.*)$/
const WORD_LABEL_RE = new RegExp(`^\\s*((?:${LABEL_WORDS})(?:\\s*\\d+)?)\\s*(?::\\s*(.*)|\\s*)$`, 'i')
const TAB_LINE_RE = /^\s*[A-Ga-g]?[#b]?\s*[|:]?[-\d|hpbrxst/\\~()^.*<>=PH ]+$/
const CAPO_RE = /^\s*capo\s*:?\s*(?:on\s*)?(\d{1,2})/i
/** Tokens that sit on chord lines without being chords: bar lines, repeats, "N.C.". */
const NEUTRAL_RE = /^(?:[|/\-.%:]+|\(?x\d+\)?|\d+x|n\.?c\.?)$/i
const INLINE_CHORD_RE = /\[([^\]\s]+)\]/g

interface Token {
  text: string
  col: number
}

function tokens(line: string): Token[] {
  const out: Token[] = []
  const re = /\S+/g
  for (let m = re.exec(line); m; m = re.exec(line)) out.push({ text: m[0], col: m.index })
  return out
}

/** Strips bar lines, parentheses and commas around a token: "|(G)," gives "G". */
function bare(token: string): string {
  return token.replace(/^[|(\[]+/, '').replace(/[|)\],.]+$/, '')
}

export function isTabLine(line: string): boolean {
  const dashes = line.split('-').length - 1
  return dashes >= TAB_MIN_DASHES && TAB_LINE_RE.test(line)
}

/** Chord tokens with their columns, or null when the line is not a chord line. */
export function chordLineTokens(line: string): ChordToken[] | null {
  const counted = tokens(line).filter((t) => !NEUTRAL_RE.test(bare(t.text)) && bare(t.text) !== '')
  if (counted.length === 0) return null
  const chords = counted
    .map((t) => ({ chord: bare(t.text), col: t.col + t.text.indexOf(bare(t.text)) }))
    .filter((t) => parseChordName(t.chord) !== null)
  if (chords.length === 0 || chords.length / counted.length < CHORD_LINE_SHARE) return null
  return chords
}

export function isChordLine(line: string): boolean {
  return chordLineTokens(line) !== null
}

interface Label {
  label: string
  rest: string
}

function sectionLabel(line: string): Label | null {
  const bracket = BRACKET_LABEL_RE.exec(line)
  if (bracket && parseChordName(bracket[1]!.trim()) === null) {
    return { label: bracket[1]!.trim(), rest: bracket[2] ?? '' }
  }
  const word = WORD_LABEL_RE.exec(line)
  if (!word) return null
  const name = word[1]!.trim()
  return { label: name[0]!.toUpperCase() + name.slice(1), rest: word[2] ?? '' }
}

/** ChordPro style "[Am]Hello [G]world": chords move to the column of the text that follows. */
function inlineChordLine(line: string): SheetLine | null {
  const found = [...line.matchAll(INLINE_CHORD_RE)]
  if (found.length === 0 || !found.every((m) => parseChordName(m[1]!) !== null)) return null
  let removed = 0
  const chords = found.map((m) => {
    const col = (m.index ?? 0) - removed
    removed += m[0].length
    return { chord: m[1]!, col }
  })
  const text = line.replace(INLINE_CHORD_RE, '')
  return text.trim() === '' ? { type: 'chords', chords } : { type: 'lyric', text, chords }
}

function isPlainLyric(line: string | undefined): line is string {
  if (line === undefined || line.trim() === '') return false
  return !isTabLine(line) && !isChordLine(line) && sectionLabel(line) === null
}

/** Drops blank lines at both ends and collapses runs of blank lines to one. */
function tidy(lines: readonly SheetLine[]): SheetLine[] {
  const collapsed = lines.filter((l, i) => !(l.type === 'blank' && (i === 0 || lines[i - 1]!.type === 'blank')))
  const last = collapsed[collapsed.length - 1]
  return last?.type === 'blank' ? collapsed.slice(0, -1) : collapsed
}

export interface ParsedSheet {
  sections: SheetSection[]
  /** From a "Capo 2" line, when the sheet has one. */
  capo?: number
}

/**
 * Converts a pasted plain text chord sheet: chord line above lyric line,
 * "[Verse]" or "Chorus:" labels, ASCII tab blocks, ChordPro inline chords.
 */
export function parseChordSheet(input: string): ParsedSheet {
  const raw = input.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n').map((l) => l.trimEnd())
  const sections: SheetSection[] = []
  let label = ''
  let lines: SheetLine[] = []
  let capo: number | undefined
  const closeSection = () => {
    const tidied = tidy(lines)
    if (tidied.length > 0 || label !== '') sections.push({ label, lines: tidied })
    lines = []
  }

  for (let i = 0; i < raw.length; i++) {
    let line = raw[i]!
    const capoMatch = CAPO_RE.exec(line)
    if (capoMatch && capo === undefined) {
      capo = Number(capoMatch[1])
      continue
    }
    const found = sectionLabel(line)
    if (found) {
      closeSection()
      label = found.label
      if (found.rest.trim() === '') continue
      line = found.rest
    }
    if (line.trim() === '') {
      lines.push({ type: 'blank' })
      continue
    }
    if (isTabLine(line)) {
      const block = [line]
      while (i + 1 < raw.length && isTabLine(raw[i + 1]!)) block.push(raw[++i]!)
      lines.push({ type: 'tab', lines: block })
      continue
    }
    const chords = chordLineTokens(line)
    if (chords) {
      const next = raw[i + 1]
      if (isPlainLyric(next)) {
        lines.push({ type: 'lyric', text: next, chords })
        i++
      } else {
        lines.push({ type: 'chords', chords })
      }
      continue
    }
    lines.push(inlineChordLine(line) ?? { type: 'lyric', text: line, chords: [] })
  }
  closeSection()
  return capo === undefined ? { sections } : { sections, capo }
}

/** True when the sheet holds at least one chord or tab block, so it is worth opening. */
export function hasMusic(sections: readonly SheetSection[]): boolean {
  return sections.some((s) =>
    s.lines.some((l) => l.type === 'tab' || ((l.type === 'lyric' || l.type === 'chords') && l.chords.length > 0)),
  )
}

/** Small stable hash (djb2) so the same pasted text gets the same song id. */
function textHash(text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0
  return h.toString(36)
}

export function pastedSong(text: string, title: string, artist: string, now: number): Song {
  const parsed = parseChordSheet(text)
  const sourceId = textHash(text.trim())
  const onlyTab = parsed.sections.every((s) => s.lines.every((l) => l.type !== 'lyric' && l.type !== 'chords'))
  return {
    id: `paste:${sourceId}`,
    source: 'paste',
    sourceId,
    sourceUrl: '',
    title: title.trim() || 'Pasted song',
    artist: artist.trim(),
    kind: onlyTab ? 'tab' : 'chords',
    ...(parsed.capo === undefined ? {} : { capo: parsed.capo }),
    sections: parsed.sections,
    fetchedAt: now,
  }
}
