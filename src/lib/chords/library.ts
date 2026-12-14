import raw from '../../data/chords.json'
import type { ChordEntry, ChordShape } from '../../components/ChordDiagram/types'
import { parseChordName } from '../music/chordName'
import { nameToPitchClass, noteName } from '../music/notes'

/**
 * Chord library over src/data/chords.json (built by scripts/build-chords.mjs).
 * Lookup key is "pitch class | suffix | bass pitch class", so Db finds C# and G/B finds "G" + "/B".
 */

interface RawChord {
  r: string
  s: string
  b: number
  p: readonly string[]
}

/** The 12 root names used by the library: C C# D Eb E F F# G Ab A Bb B. */
export const ROOTS: readonly string[] = raw.roots

/** Spellings the library does not store, mapped to the suffix it does store. */
const LIBRARY_ALIASES: Record<string, string> = {
  mM7: 'mmaj7',
  'm(maj7)': 'mmaj7',
  minmaj7: 'mmaj7',
  '7#5': 'aug7',
  '7+': 'aug7',
  '+7': 'aug7',
  '9#5': 'aug9',
  'ø': 'm7b5',
  '6add9': '69',
  m6add9: 'm69',
  min6: 'm6',
  min9: 'm9',
  min11: 'm11',
  M9: 'maj9',
  add2: 'add9',
  '7alt': 'alt',
  dom7: '7',
}

/** Decodes "x32010 032010 1 1.0.5" (frets, fingers, baseFret, barres). */
export function decodeShape(text: string): ChordShape {
  const [frets = '', fingers = '', base = '1', barres = ''] = text.split(' ')
  return {
    frets: [...frets].map((ch) => (ch === 'x' ? -1 : parseInt(ch, 36))),
    fingers: [...fingers].map(Number),
    baseFret: Number(base),
    barres: barres
      ? barres.split(',').map((b) => {
          const [fret = 0, from = 0, to = 0] = b.split('.').map(Number)
          return { fret, from, to }
        })
      : [],
  }
}

function toEntry(c: RawChord): ChordEntry {
  return {
    name: `${c.r}${c.s}`,
    root: c.r,
    suffix: c.s,
    shapes: c.p.map(decodeShape),
    level: c.b === 1 ? 'basic' : 'advanced',
  }
}

function keyOf(root: string, suffix: string, bass?: string): string | null {
  const rootPc = nameToPitchClass(root)
  if (rootPc === null) return null
  const bassPc = bass ? nameToPitchClass(bass) : null
  return `${rootPc}|${suffix}|${bassPc ?? ''}`
}

/** Library suffix "m/B" splits into quality "m" and bass "B". */
function splitSuffix(suffix: string): { quality: string; bass?: string } {
  const slash = suffix.indexOf('/')
  return slash < 0 ? { quality: suffix } : { quality: suffix.slice(0, slash), bass: suffix.slice(slash + 1) }
}

const ENTRIES: readonly ChordEntry[] = (raw.chords as readonly RawChord[]).map(toEntry)
const BASIC: readonly ChordEntry[] = ENTRIES.filter((e) => e.level === 'basic')
const INDEX: ReadonlyMap<string, ChordEntry> = new Map(
  ENTRIES.flatMap((e) => {
    const { quality, bass } = splitSuffix(e.suffix)
    const key = keyOf(e.root, quality, bass)
    return key ? [[key, e] as const] : []
  }),
)

export function allChords(): readonly ChordEntry[] {
  return ENTRIES
}

export function basicChords(): readonly ChordEntry[] {
  return BASIC
}

/** True for entries like "C/E" and "Am/G". */
export function isSlashChord(entry: ChordEntry): boolean {
  return entry.suffix.includes('/')
}

/**
 * Finds a chord by any spelling: "Db" gives C#, "Cmin7" gives Cm7.
 * A slash chord returns its own entry when the library has one, else the chord without the bass.
 */
export function findChord(name: string): ChordEntry | null {
  const parsed = parseChordName(name)
  if (!parsed) return null
  const suffix = LIBRARY_ALIASES[parsed.suffix] ?? parsed.suffix
  if (parsed.bass && nameToPitchClass(parsed.bass) !== nameToPitchClass(parsed.root)) {
    const slashKey = keyOf(parsed.root, suffix, parsed.bass)
    const exact = slashKey ? INDEX.get(slashKey) : undefined
    if (exact) return exact
  }
  const key = keyOf(parsed.root, suffix)
  return (key ? INDEX.get(key) : undefined) ?? null
}

/** "db" becomes "c#": the query root rewritten to the library's spelling. */
function canonicalQuery(query: string): string {
  const m = /^([A-Ga-g])([#b]?)(.*)$/.exec(query)
  if (!m) return query
  const pc = nameToPitchClass(`${m[1]}${m[2]}`)
  return pc === null ? query : `${ROOTS[pc]}${m[3]}`
}

function rank(entry: ChordEntry, wanted: readonly string[]): number {
  const name = entry.name.toLowerCase()
  if (wanted.includes(name)) return 0
  return (entry.level === 'basic' ? 1 : 2) + (isSlashChord(entry) ? 1 : 0)
}

/** Name prefix search, case insensitive. Exact names first, then basic chords, then shorter names. */
export function searchChords(query: string): ChordEntry[] {
  const q = query.replace(/\s+/g, '')
  if (q === '') return []
  const exact = findChord(q)
  const wanted = [...new Set([q, canonicalQuery(q)].map((s) => s.toLowerCase()))]
  const hits = ENTRIES.filter((e) => e === exact || wanted.some((w) => e.name.toLowerCase().startsWith(w)))
  return [...hits].sort(
    (a, b) =>
      (a === exact ? -1 : 0) - (b === exact ? -1 : 0) ||
      rank(a, wanted) - rank(b, wanted) ||
      a.name.length - b.name.length ||
      a.name.localeCompare(b.name),
  )
}

/** Distinct note names of a voicing, starting from the chord root: C gives ["C", "E", "G"]. */
export function chordNotes(entry: ChordEntry, shape: ChordShape, tuning: readonly number[]): string[] {
  const rootPc = nameToPitchClass(entry.root) ?? 0
  const flats = entry.root.endsWith('b') || entry.root === 'F'
  const sounded = shape.frets.flatMap((f, i) => (f >= 0 && tuning[i] !== undefined ? [tuning[i]! + f] : []))
  const steps = [...new Set(sounded.map((midi) => (((midi - rootPc) % 12) + 12) % 12))].sort((a, b) => a - b)
  return steps.map((step) => noteName(rootPc + step, flats))
}

/** Compact fingering text low E to high E, for labels: "x32010". Frets above 9 are joined with dashes. */
export function shapeText(shape: ChordShape): string {
  const parts = shape.frets.map((f) => (f < 0 ? 'x' : String(f)))
  return parts.join(parts.some((p) => p.length > 1) ? '-' : '')
}
