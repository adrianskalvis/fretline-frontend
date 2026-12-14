import { useState } from 'react'
import { useHotkeys } from '../../../app/keys'
import { Fretboard, type FretMark } from '../../../components/Fretboard/Fretboard'
import { Staff, type NoteTone } from '../../../components/Staff/Staff'
import { playNote } from '../../../lib/audio/synth'
import { noteCardStaff, positionText, prettyName, type NoteCard } from '../../../lib/learn/cards'
import { checkNoteName, checkPlacement, checkTap } from '../../../lib/learn/check'
import {
  LETTERS,
  MAX_STEP,
  MIN_STEP,
  pitchAtStep,
  singleNote,
  staffStep,
  type FretPosition,
  type StaffNote,
} from '../../../lib/learn/notation'
import { noteName } from '../../../lib/music/notes'
import { stringNumber } from '../../../lib/music/tunings'
import { Feedback, useAnswer, type DrillProps } from '../parts'
import { useMicMatch } from '../useMic'

/** Sound is a bonus: a browser without audio output still runs the drill. */
function sound(midi: number, a4: number): void {
  try {
    playNote(midi, { a4, duration: 1.6 })
  } catch {
    // No audio device or no Web Audio. The answer is still shown on screen.
  }
}

function accidentalShift(name: string): number {
  return name.endsWith('#') ? 1 : name.endsWith('b') ? -1 : 0
}

/** The note the player put on the staff, drawn with the sign of the card ("F" line becomes F sharp). */
function placedNote(step: number, card: NoteCard): StaffNote {
  const at = pitchAtStep(step)
  const sign = card.name.slice(1)
  return singleNote(at.midi + accidentalShift(card.name), `${at.letter}${sign}`)
}

function NameButtons(props: { onAnswer: (name: string) => void }) {
  const [sign, setSign] = useState<'' | '#' | 'b'>('')
  const toggle = (s: '#' | 'b') => setSign((cur) => (cur === s ? '' : s))
  return (
    <div className="learn-names">
      <div className="learn-names-row">
        {LETTERS.map((letter) => (
          <button key={letter} type="button" className="btn learn-name" onClick={() => props.onAnswer(`${letter}${sign}`)}>
            {letter}
            {sign === '#' ? '♯' : sign === 'b' ? '♭' : ''}
          </button>
        ))}
      </div>
      <div className="learn-names-row">
        <button type="button" className={`btn learn-name${sign === '#' ? ' is-on' : ''}`} aria-pressed={sign === '#'} onClick={() => toggle('#')}>
          ♯ sharp
        </button>
        <button type="button" className={`btn learn-name${sign === 'b' ? ' is-on' : ''}`} aria-pressed={sign === 'b'} onClick={() => toggle('b')}>
          ♭ flat
        </button>
      </div>
      <p className="muted small">For a sharp or flat, pick the sign first, then the letter.</p>
    </div>
  )
}

function promptText(card: NoteCard, mode: string, micOn: boolean): string {
  const where = `string ${stringNumber(card.string)}`
  if (mode === 'place') return `Put ${prettyName(card.name)} on the staff: ${positionText(card.string, card.fret)}.`
  if (mode === 'name') return 'Which note is this?'
  if (mode === 'play' && micOn) return card.position ? `Play this note on ${where}.` : 'Play this note.'
  return card.position ? `Tap this note on ${where}.` : 'Tap this note on the fretboard.'
}

/** Staff to guitar (microphone), staff to fretboard, staff to name, and name to staff, for one note card. */
export function NoteDrill(props: DrillProps<NoteCard>) {
  const { card, drill, settings, mic, frets, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone)
  const micOn = mic.status === 'on'
  // Staff to guitar falls back to tapping when the microphone is off or denied.
  const mode = drill === 'play' && !micOn ? 'tap' : drill
  const [wrongTap, setWrongTap] = useState<FretPosition | null>(null)
  const [step, setStep] = useState<number | null>(null)
  const [hint, setHint] = useState('')
  const asking = phase === 'ask'

  const reveal = (correct: boolean, silent = false) => {
    answer(correct)
    if (!silent) sound(card.midi, settings.a4)
  }

  const heard = useMicMatch(mic, asking && mode === 'play' ? card.midi : null, settings.a4, (event, midi) => {
    if (event === 'match') return reveal(true, true)
    if (event === 'tune') return setHint('Right note, but out of tune. Check the Tuner.')
    if (event === 'octave') return setHint(`Right letter, wrong octave. This one is ${midi > card.midi ? 'lower' : 'higher'}.`)
    setHint(`You played ${prettyName(noteName(midi, settings.preferFlats))}.`)
    reveal(false)
  })

  const onTap = (string: number, fret: number) => {
    if (!asking) return
    const ok = checkTap(string, fret, card)
    if (!ok) setWrongTap({ string, fret })
    reveal(ok)
  }
  const submitPlaced = () => {
    if (asking && step !== null) reveal(checkPlacement(step, card.midi, card.name))
  }
  const move = (by: number) => {
    if (asking) setStep((cur) => Math.max(MIN_STEP, Math.min(MAX_STEP, (cur ?? staffStep(59)) + by)))
  }

  useHotkeys({
    escape: onExit,
    // Space is taken in every phase, so it never scrolls the page under the drill.
    toggle: asking ? submitPlaced : finish,
    up: mode === 'place' ? () => move(1) : undefined,
    down: mode === 'place' ? () => move(-1) : undefined,
  })

  const answerNote = noteCardStaff(card).notes[0]!
  const placing = mode === 'place'
  const placedWrong = placing && phase === 'wrong' && step !== null
  const notes: StaffNote[] = !placing
    ? [answerNote]
    : asking
      ? step === null ? [] : [placedNote(step, card)]
      : placedWrong ? [placedNote(step!, card), answerNote] : [answerNote]
  const tones: Record<number, NoteTone> | undefined = asking ? undefined : placedWrong ? { 0: 'wrong', 1: 'correct' } : { 0: 'correct' }

  const marks: FretMark[] = [
    ...(wrongTap ? [{ ...wrongTap, tone: 'wrong' as const }] : []),
    ...(!asking || placing ? [{ string: card.string, fret: card.fret, label: prettyName(card.name), tone: asking ? ('default' as const) : ('correct' as const) }] : []),
  ]
  const showBoard = !asking || mode === 'tap' || placing

  return (
    <div className="learn-drill">
      <p className="learn-prompt">{promptText(card, mode, micOn)}</p>
      <Feedback phase={phase} onNext={finish}>
        <span>
          {prettyName(card.name)}: {positionText(card.string, card.fret)}.{phase === 'wrong' && hint ? ` ${hint}` : ''}
        </span>
        <button type="button" className="btn btn-sm" onClick={() => sound(card.midi, settings.a4)}>
          Hear it
        </button>
      </Feedback>
      <Staff
        notes={notes}
        tones={tones}
        size="lg"
        onPitchClick={placing && asking ? (p) => setStep(p.step) : undefined}
        label={placing && asking ? 'Staff. Click a line or a space to place the note.' : `Note ${card.name} on the staff`}
      />
      {asking && mode === 'name' && <NameButtons onAnswer={(name) => reveal(checkNoteName(name, card.midi))} />}
      {asking && mode === 'play' && (
        <div className="learn-listen">
          <span className="learn-heard">{heard === null ? '…' : prettyName(noteName(heard, settings.preferFlats))}</span>
          <span className="muted small">{hint || 'Listening. Let the note ring.'}</span>
          <button type="button" className="btn btn-sm" onClick={() => reveal(false)}>
            Show me
          </button>
        </div>
      )}
      {asking && placing && (
        <div className="row learn-actions">
          <button type="button" className="btn" onClick={() => move(-1)} aria-label="Move the note down">
            Down <span className="hint">S</span>
          </button>
          <button type="button" className="btn" onClick={() => move(1)} aria-label="Move the note up">
            Up <span className="hint">W</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={submitPlaced} disabled={step === null}>
            Check <span className="hint">Space</span>
          </button>
        </div>
      )}
      {showBoard && (
        <Fretboard
          fromFret={frets[0]}
          toFret={frets[1]}
          marks={marks}
          onTap={asking && mode === 'tap' ? onTap : undefined}
          lowStringBottom={settings.lowStringBottom}
        />
      )}
    </div>
  )
}
