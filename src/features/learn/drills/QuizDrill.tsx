import { useState } from 'react'
import { useHotkeys } from '../../../app/keys'
import { ChordDiagram } from '../../../components/ChordDiagram/ChordDiagram'
import { Staff } from '../../../components/Staff/Staff'
import { strum } from '../../../lib/audio/synth'
import { chordStaff, shapeMidis, type ChoiceCard, type ChordStaffCard } from '../../../lib/learn/cards'
import { Feedback, useAnswer, type DrillProps } from '../parts'
import { shapeFor } from './chordShapes'

interface Question {
  text: string
  options: readonly string[]
  answer: string
  explain: string
}

function questionOf(card: ChoiceCard | ChordStaffCard): Question {
  if (card.kind === 'choice') return { text: card.question, options: card.options, answer: card.answer, explain: card.explain }
  return {
    text: 'Which chord is written here?',
    options: card.options,
    answer: card.chord,
    explain: `These notes are the open ${card.chord} chord.`,
  }
}

function optionClass(option: string, q: Question, picked: string | null): string {
  if (picked === null) return 'btn learn-option'
  if (option === q.answer) return 'btn learn-option is-right'
  return option === picked ? 'btn learn-option is-wrong' : 'btn learn-option'
}

/** A staff picture with fixed answers: line or space, ledger notes, key signatures, note values, chords. */
export function QuizDrill(props: DrillProps<ChoiceCard | ChordStaffCard>) {
  const { card, settings, onExit } = props
  const { phase, answer, finish } = useAnswer(props.onDone)
  const [picked, setPicked] = useState<string | null>(null)
  const q = questionOf(card)
  const spec = card.kind === 'choice' ? card.staff : chordStaff(card.frets)
  const chord = card.kind === 'chordStaff' ? card : null

  const pick = (option: string) => {
    if (picked !== null) return
    setPicked(option)
    answer(option === q.answer)
    if (!chord) return
    try {
      strum(shapeMidis(chord.frets), { a4: settings.a4 })
    } catch {
      // No audio output. The diagram still shows the answer.
    }
  }

  useHotkeys({ escape: onExit, toggle: phase === 'ask' ? () => {} : finish })

  return (
    <div className="learn-drill">
      <p className="learn-prompt">{q.text}</p>
      <Feedback phase={phase} onNext={finish}>
        <span>{q.explain}</span>
      </Feedback>
      <Staff
        notes={spec.notes}
        keySignature={spec.key}
        timeSignature={spec.time}
        size="lg"
        showTab={phase !== 'ask' && !!chord && settings.showTab}
        tones={phase === 'right' && spec.notes.length === 1 ? { 0: 'correct' } : undefined}
        label="Staff picture for the question"
      />
      <div className="learn-options">
        {q.options.map((option) => (
          <button key={option} type="button" className={optionClass(option, q, picked)} disabled={picked !== null} onClick={() => pick(option)}>
            {option}
          </button>
        ))}
      </div>
      {phase !== 'ask' && chord && (
        <div className="learn-diagram">
          <ChordDiagram name={chord.chord} shape={shapeFor(chord.chord, chord.frets)} size="md" lowStringBottom={settings.lowStringBottom} />
        </div>
      )}
    </div>
  )
}
