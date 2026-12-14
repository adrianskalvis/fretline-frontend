import { useEffect } from 'react'
import { useHotkeys } from '../../app/keys'
import { ChordDiagram } from '../../components/ChordDiagram/ChordDiagram'
import { Fretboard } from '../../components/Fretboard/Fretboard'
import { Staff } from '../../components/Staff/Staff'
import { playNote, strum } from '../../lib/audio/synth'
import {
  chordStaff,
  noteCardStaff,
  positionText,
  prettyName,
  shapeMidis,
  type Card,
  type ChordCard,
  type NoteCard,
} from '../../lib/learn/cards'
import { ChordMicDrill, ChordRecallDrill } from './drills/ChordDrills'
import { fretWindow, shapesFor } from './drills/chordShapes'
import { MelodyDrill } from './drills/MelodyDrill'
import { NoteDrill } from './drills/NoteDrill'
import { QuizDrill } from './drills/QuizDrill'
import { RhythmDrill } from './drills/RhythmDrill'
import type { DrillProps } from './parts'

/** Shows one card in the drill that fits its kind. Mount with a new key for every showing. */
export function CardView(props: DrillProps<Card>) {
  const { card, ...rest } = props
  switch (card.kind) {
    case 'note':
      return <NoteDrill card={card} {...rest} />
    case 'choice':
    case 'chordStaff':
      return <QuizDrill card={card} {...rest} />
    case 'rhythm':
      return <RhythmDrill card={card} {...rest} />
    case 'melody':
      return <MelodyDrill card={card} {...rest} />
    case 'chord':
      return rest.drill === 'chordmic' ? <ChordMicDrill card={card} {...rest} /> : <ChordRecallDrill card={card} {...rest} />
  }
}

/** Notes and chords are shown once with their answer before the first question. */
export function needsIntro(card: Card): card is NoteCard | ChordCard {
  return card.kind === 'note' || card.kind === 'chord'
}

function playCard(card: NoteCard | ChordCard, a4: number): void {
  try {
    if (card.kind === 'note') playNote(card.midi, { a4, duration: 1.6 })
    else strum(shapeMidis(shapesFor(card.chord)[0]?.frets ?? []), { a4 })
  } catch {
    // No audio output. The picture still teaches the card.
  }
}

type IntroProps = Pick<DrillProps<NoteCard | ChordCard>, 'card' | 'settings' | 'frets' | 'onExit'> & { onNext: () => void }

/** First meeting with a new card: the staff, the fretboard and the sound together. */
export function IntroCard({ card, settings, frets, onNext, onExit }: IntroProps) {
  useHotkeys({ toggle: onNext, next: onNext, escape: onExit })
  useEffect(() => playCard(card, settings.a4), [card, settings.a4])
  const shape = card.kind === 'chord' ? shapesFor(card.chord)[0] : undefined
  const range = card.kind === 'chord' ? fretWindow(shape, frets) : frets

  return (
    <div className="learn-drill">
      <span className="badge badge-accent">New card</span>
      {card.kind === 'note' ? (
        <>
          <p className="learn-prompt">
            This is <strong>{prettyName(card.name)}</strong>: {positionText(card.string, card.fret)}.
          </p>
          <Staff notes={noteCardStaff(card).notes} showTab={settings.showTab} label={`Note ${card.name}`} />
          <Fretboard
            fromFret={range[0]}
            toFret={range[1]}
            marks={[{ string: card.string, fret: card.fret, label: prettyName(card.name), tone: 'hint' }]}
            lowStringBottom={settings.lowStringBottom}
          />
        </>
      ) : (
        <>
          <p className="learn-prompt">
            The chord <strong className="learn-chord-name">{prettyName(card.chord)}</strong>. You will build this shape from memory.
          </p>
          {shape && (
            <>
              <div className="learn-diagram">
                <ChordDiagram name={card.chord} shape={shape} size="lg" lowStringBottom={settings.lowStringBottom} />
              </div>
              <Staff notes={chordStaff(shape.frets).notes} showTab={settings.showTab} label={`Chord ${card.chord} on the staff`} />
            </>
          )}
        </>
      )}
      <div className="row learn-actions">
        <button type="button" className="btn" onClick={() => playCard(card, settings.a4)}>
          Hear it
        </button>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Got it <span className="hint">Space</span>
        </button>
      </div>
    </div>
  )
}
