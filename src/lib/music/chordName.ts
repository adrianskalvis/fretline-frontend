import { nameToPitchClass, noteName } from './notes'

export interface ChordName {
  /** "C", "F#", "Bb". */
  root: string
  /** Normalized suffix: "", "m", "7", "maj7", "m7", "sus4", "add9", "dim", ... */
  suffix: string
  /** Slash bass note, for example "B" in "G/B". */
  bass?: string
}

const CHORD_RE = /^([A-G])([#b]?)([^/\s]*)(?:\/([A-G][#b]?))?$/

/** Suffix made only of chord vocabulary, so lyric words like "And" or "Bed" are rejected. */
const SUFFIX_RE = /^(?:maj|min|dim|aug|sus|add|alt|omit|no|mi|ma|m|M|°|ø|Δ|\+|-|b|#|\d{1,2}|\(|\))*$/

const SUFFIX_ALIASES: Record<string, string> = {
  maj: '',
  M: '',
  min: 'm',
  mi: 'm',
  '-': 'm',
  M7: 'maj7',
  Maj7: 'maj7',
  'Δ': 'maj7',
  'Δ7': 'maj7',
  ma7: 'maj7',
  min7: 'm7',
  mi7: 'm7',
  '-7': 'm7',
  sus: 'sus4',
  '°': 'dim',
  o: 'dim',
  '°7': 'dim7',
  o7: 'dim7',
  'ø': 'm7b5',
  'ø7': 'm7b5',
  '+': 'aug',
  '(add9)': 'add9',
  '2': 'sus2',
}

export function normalizeSuffix(suffix: string): string {
  const s = suffix.trim()
  return SUFFIX_ALIASES[s] ?? s
}

/** Parses "F#m7/A". Returns null when the text is not a chord name. */
export function parseChordName(text: string): ChordName | null {
  const m = CHORD_RE.exec(text.trim())
  if (!m) return null
  const root = `${m[1]}${m[2] ?? ''}`
  const suffix = normalizeSuffix(m[3] ?? '')
  if (!SUFFIX_RE.test(m[3] ?? '')) return null
  return m[4] ? { root, suffix, bass: m[4] } : { root, suffix }
}

export function formatChord(c: ChordName): string {
  return `${c.root}${c.suffix}${c.bass ? `/${c.bass}` : ''}`
}

function shiftNote(note: string, semitones: number, preferFlats: boolean): string {
  const pc = nameToPitchClass(note)
  if (pc === null) return note
  return noteName(pc + semitones, preferFlats)
}

/** Flat keys keep flat names after transposing. */
function prefersFlats(root: string): boolean {
  return root.length === 2 && root[1] === 'b' ? true : root === 'F'
}

export function transposeChord(text: string, semitones: number, preferFlats?: boolean): string {
  const c = parseChordName(text)
  if (!c) return text
  const shift = ((semitones % 12) + 12) % 12
  if (shift === 0) return text
  const flats = preferFlats ?? prefersFlats(c.root)
  return formatChord({
    root: shiftNote(c.root, shift, flats),
    suffix: c.suffix,
    ...(c.bass ? { bass: shiftNote(c.bass, shift, flats) } : {}),
  })
}

const SIMPLE_SUFFIX: Record<string, string> = {
  '': '',
  m: 'm',
  '7': '7',
  m7: 'm7',
  maj7: '',
  add9: '',
  sus2: '',
  sus4: '',
  '6': '',
  '9': '7',
  '11': '7',
  '13': '7',
  m6: 'm',
  m9: 'm7',
  madd9: 'm',
  '7sus4': '7',
  maj9: '',
  dim: 'dim',
  dim7: 'dim',
  aug: 'aug',
  m7b5: 'm7b5',
}

/** Beginner version: drops extensions and slash bass. Cadd9 -> C, Am9 -> Am7, G/B -> G. */
export function simplifyChord(text: string): string {
  const c = parseChordName(text)
  if (!c) return text
  const minor = c.suffix.startsWith('m') && !c.suffix.startsWith('maj')
  const suffix = SIMPLE_SUFFIX[c.suffix] ?? (minor ? 'm' : '')
  return formatChord({ root: c.root, suffix })
}

/** True when the token looks like a chord name, used when parsing chord sheets. */
export function isChordName(text: string): boolean {
  return parseChordName(text) !== null
}
