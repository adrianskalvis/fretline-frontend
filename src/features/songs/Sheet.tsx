import type { ChordToken, SheetLine, SheetSection } from '@shared/types'
import { lyricWords } from '../../lib/songs/sheet'

export type ChordPick = (name: string, anchor: HTMLElement) => void

interface Props {
  sections: readonly SheetSection[]
  onChord: ChordPick
  onHover: (name: string | null) => void
}

type ChordProps = { name: string } & Pick<Props, 'onChord' | 'onHover'>

/** A chord name in the sheet. data-chord lets the reading line find it. */
function Chord({ name, onChord, onHover }: ChordProps) {
  return (
    <button
      type="button"
      className="sheet-chord"
      data-chord={name}
      aria-label={`Chord ${name}, show diagram`}
      onClick={(e) => onChord(name, e.currentTarget)}
      onMouseEnter={() => onHover(name)}
      onMouseLeave={() => onHover(null)}
    >
      {name}
    </button>
  )
}

/** A joined label ("C G" on one column) is split back into single chords. */
function Chords({ label, ...rest }: { label: string } & Pick<Props, 'onChord' | 'onHover'>) {
  return (
    <>
      {label.split(' ').map((name, i) => (
        <Chord key={i} name={name} {...rest} />
      ))}
    </>
  )
}

function LyricLine({ text, chords, ...rest }: { text: string; chords: readonly ChordToken[] } & Pick<Props, 'onChord' | 'onHover'>) {
  if (chords.length === 0) return <p className="sheet-line sheet-plain">{text}</p>
  return (
    <p className="sheet-line sheet-lyric">
      {lyricWords(text, chords).map((word, w) => (
        <span key={w} className="sheet-word">
          {word.map((segment, s) => (
            <span key={s} className="sheet-seg">
              <span className="sheet-seg-chord">{segment.chord ? <Chords label={segment.chord} {...rest} /> : null}</span>
              <span className="sheet-seg-text">{segment.text}</span>
            </span>
          ))}
        </span>
      ))}
    </p>
  )
}

function Line({ line, ...rest }: { line: SheetLine } & Pick<Props, 'onChord' | 'onHover'>) {
  switch (line.type) {
    case 'lyric':
      return <LyricLine text={line.text} chords={line.chords} {...rest} />
    case 'chords':
      return (
        <p className="sheet-line sheet-chords">
          {line.chords.map((token, i) => (
            <Chord key={i} name={token.chord} {...rest} />
          ))}
        </p>
      )
    case 'tab':
      return <pre className="sheet-tab" tabIndex={0} aria-label="Tablature">{line.lines.join('\n')}</pre>
    case 'text':
      return <p className="sheet-line sheet-note">{line.text}</p>
    case 'blank':
      return <div className="sheet-gap" aria-hidden="true" />
  }
}

/** The song as a printed songbook page: section labels, chords over syllables, tab blocks. */
export function Sheet({ sections, onChord, onHover }: Props) {
  return (
    <div className="sheet">
      {sections.map((section, i) => (
        <section key={i} className="sheet-section">
          {section.label && <h3 className="sheet-label">{section.label}</h3>}
          {section.lines.map((line, j) => (
            <Line key={j} line={line} onChord={onChord} onHover={onHover} />
          ))}
        </section>
      ))}
    </div>
  )
}
