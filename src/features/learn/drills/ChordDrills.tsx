import { useState } from 'react'
import { useHotkeys } from '../../../app/keys'
import { ChordDiagram } from '../../../components/ChordDiagram/ChordDiagram'
import type { ChordShape } from '../../../components/ChordDiagram/types'
import { Fretboard, type FretMark } from '../../../components/Fretboard/Fretboard'
import { strum } from '../../../lib/audio/synth'
import { prettyName, shapeMidis, type ChordCard } from '../../../lib/learn/cards'
import { checkChordShape, gradeMistakes } from '../../../lib/learn/check'
import { noteName } from '../../../lib/music/notes'
import { STANDARD, stringNumber } from '../../../lib/music/tunings'
import { Feedback, useAnswer, type DrillProps } from '../parts'
import { useMicMatch } from '../useMic'
import { fretWindow, shapesFor } from './chordShapes'

const UNSET = -1
const NO_FRETS: readonly number[] = [UNSET, UNSET, UNSET, UNSET, UNSET, UNSET]

function strumShape(shape: ChordShape | undefined, a4: number): void {
  if (!shape) return
  try {
    strum(shapeMidis(shape.frets), { a4 })
  } catch {
    // No audio output. The diagram still shows the shape.
  }
}

function shapeMarks(shape: ChordShape, tone: FretMark['tone']): FretMark[] {
  return shape.frets.flatMap((fret, string) => (fret >= 0 ? [{ string, fret, tone }] : []))
}

function MissingChord(props: { chord: string; onSkip: () => void }) {
  useHotkeys({ toggle: props.onSkip, escape: props.onSkip })
  return (
    <div className="learn-drill">
      <p className="notice notice-warn">The chord library has no shape for {prettyName(props.chord)}. This card is skipped.</p>
      <button type="button" className="btn btn-primary" onClick={props.onSkip}>
        Next <span className="hint">Space</span>
      </button>
    </div>
  )
}

/** Chord recall: a name appears and the player taps the shape. Any library shape counts. */
export function ChordRecallDrill(props: DrillProps<ChordCard>) {
  const { card, settings, frets, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone)
  const shapes = shapesFor(card.chord)
  const [entered, setEntered] = useState<readonly number[]>(NO_FRETS)
  const [matched, setMatched] = useState<ChordShape | undefined>(undefined)
  const asking = phase === 'ask'
  const shown = matched ?? shapes[0]
  const fretRange = fretWindow(shapes[0], frets)

  // One fret per string. Tapping the same fret again clears the string.
  const onTap = (string: number, fret: number) => {
    if (asking) setEntered((cur) => cur.map((f, i) => (i === string ? (f === fret ? UNSET : fret) : f)))
  }
  const check = () => {
    if (!asking || entered.every((f) => f <= 0)) return
    const hit = shapes.find((s) => checkChordShape(entered, [s]))
    setMatched(hit)
    answer(!!hit, hit ? 'good' : 'wrong', false)
    strumShape(hit ?? shapes[0], settings.a4)
  }

  useHotkeys({ escape: onExit, toggle: asking ? check : finish })
  if (shapes.length === 0) return <MissingChord chord={card.chord} onSkip={() => props.onDone({ correct: true, ms: 0, grade: 'hard' })} />

  const mine = entered.flatMap((fret, string) => (fret >= 0 ? [{ string, fret, tone: phase === 'right' ? ('correct' as const) : phase === 'wrong' ? ('wrong' as const) : ('default' as const) }] : []))
  const marks = phase === 'wrong' && shown ? [...mine.filter((m) => shown.frets[m.string] !== m.fret), ...shapeMarks(shown, 'correct')] : mine

  return (
    <div className="learn-drill">
      <p className="learn-prompt">
        Build the chord <strong className="learn-chord-name">{prettyName(card.chord)}</strong>
      </p>
      <Feedback phase={phase} onNext={finish}>
        <span>{phase === 'wrong' ? 'The green dots show the shape.' : `${prettyName(card.chord)} is right.`}</span>
        <button type="button" className="btn btn-sm" onClick={() => strumShape(shown, settings.a4)}>
          Hear it
        </button>
      </Feedback>
      <p className="muted small">Tap each fretted note. Open and muted strings need no tap.</p>
      <Fretboard fromFret={fretRange[0]} toFret={fretRange[1]} marks={marks} onTap={asking ? onTap : undefined} lowStringBottom={settings.lowStringBottom} />
      {asking && (
        <div className="row learn-actions">
          <button type="button" className="btn" onClick={() => setEntered(NO_FRETS)}>
            Clear
          </button>
          <button type="button" className="btn btn-primary" onClick={check} disabled={entered.every((f) => f <= 0)}>
            Check <span className="hint">Space</span>
          </button>
        </div>
      )}
      {!asking && shown && (
        <div className="learn-diagram">
          <ChordDiagram name={card.chord} shape={shown} size="lg" lowStringBottom={settings.lowStringBottom} />
        </div>
      )}
    </div>
  )
}

/**
 * Chord check: the shape is shown and the player picks its strings one at a time, low to high.
 * The microphone checks each note. A full strum is not judged, because one pitch detector cannot hear 6 notes.
 */
export function ChordMicDrill(props: DrillProps<ChordCard>) {
  const { card, settings, mic, frets, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone, false)
  const shape = shapesFor(card.chord)[0]
  const strings = (shape?.frets ?? []).flatMap((fret, string) => (fret >= 0 ? [{ string, fret }] : []))
  const [pos, setPos] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [hint, setHint] = useState('')
  const asking = phase === 'ask'
  const current = asking ? strings[pos] : undefined
  const target = current ? STANDARD.notes[current.string]! + current.fret : null
  const micOn = mic.status === 'on'

  const confirm = () => {
    setHint('')
    if (pos + 1 < strings.length) return setPos(pos + 1)
    const grade = gradeMistakes(mistakes)
    answer(grade !== 'wrong', grade, false)
    strumShape(shape, settings.a4)
  }
  const miss = (text: string) => {
    setMistakes((m) => m + 1)
    setHint(text)
  }

  useMicMatch(
    mic,
    target,
    settings.a4,
    (event, midi) => {
      if (event === 'match') confirm()
      else if (event === 'wrong') miss(`Heard ${prettyName(noteName(midi, settings.preferFlats))}. Check that finger, or a muted string.`)
      else if (event === 'tune') setHint('Right note, but out of tune.')
    },
    pos,
  )

  // Without the microphone the player taps each note of the shape in order.
  const onTap = (string: number, fret: number) => {
    if (!current) return
    if (string === current.string && fret === current.fret) confirm()
    else miss('That is another note. Tap the marked one.')
  }

  useHotkeys({ escape: onExit, toggle: asking ? () => {} : finish })
  if (!shape) return <MissingChord chord={card.chord} onSkip={() => props.onDone({ correct: true, ms: 0, grade: 'hard' })} />

  const marks: FretMark[] = strings.map((s, i) => ({
    ...s,
    tone: !asking || i < pos ? 'correct' : i === pos ? 'hint' : 'default',
  }))
  const fretRange = fretWindow(shape, frets)

  return (
    <div className="learn-drill">
      <p className="learn-prompt">
        Hold <strong className="learn-chord-name">{prettyName(card.chord)}</strong> and pick one string at a time
      </p>
      <Feedback phase={phase} onNext={finish}>
        <span>{mistakes === 0 ? 'Every string rang clean.' : `${mistakes} ${mistakes === 1 ? 'string' : 'strings'} did not ring right.`}</span>
      </Feedback>
      <div className="learn-diagram">
        <ChordDiagram name={card.chord} shape={shape} size="md" lowStringBottom={settings.lowStringBottom} />
      </div>
      <Fretboard fromFret={fretRange[0]} toFret={fretRange[1]} marks={marks} onTap={asking && !micOn ? onTap : undefined} lowStringBottom={settings.lowStringBottom} />
      {current && (
        <p className="learn-listen">
          <span className="learn-heard">{stringNumber(current.string)}</span>
          <span className="muted small">
            {hint || (micOn ? `Pick string ${stringNumber(current.string)} and let it ring.` : `Microphone off: tap the note on string ${stringNumber(current.string)}.`)}
          </span>
        </p>
      )}
    </div>
  )
}
