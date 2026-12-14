import { useMemo, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate } from '../../app/router'
import type { Card, DrillType } from '../../lib/learn/cards'
import { DRILL_LABELS, cardsForDrill, type StageDef } from '../../lib/learn/stages'
import { savePracticeAnswer } from '../../lib/learn/store'
import { RESHOW_WITHIN } from '../../lib/srs/session'
import { CardView } from './CardView'
import { ChordChanges } from './drills/ChordChanges'
import { ConfirmLeave, MicBar, ProgressBar, shuffled, type DrillResult } from './parts'
import { useLearnData } from './useLearnData'
import { useMic } from './useMic'

interface Round {
  queue: readonly Card[]
  right: number
  wrong: number
}

function newRound(cards: readonly Card[]): Round {
  return { queue: shuffled(cards), right: 0, wrong: 0 }
}

/** A wrong card returns as the 4th card at the latest, like in a session. */
function nextRound(round: Round, correct: boolean): Round {
  const [card, ...rest] = round.queue
  if (!card) return round
  const at = Math.min(RESHOW_WITHIN - 1, rest.length)
  const queue = correct ? rest : [...rest.slice(0, at), card, ...rest.slice(at)]
  return { queue, right: round.right + (correct ? 1 : 0), wrong: round.wrong + (correct ? 0 : 1) }
}

function RoundDone(props: { round: Round; onAgain: () => void; onBack: () => void }) {
  useHotkeys({ toggle: props.onAgain, escape: props.onBack })
  const { right, wrong } = props.round
  return (
    <div className="card stack learn-summary">
      <h2 className="dialog-title">Round done</h2>
      <div className="learn-stats">
        <div><strong>{right + wrong}</strong><span>answers</span></div>
        <div><strong>{right}</strong><span>right</span></div>
        <div><strong>{wrong}</strong><span>wrong</span></div>
      </div>
      <p className="muted">Practice rounds count for your streak. They do not move cards between boxes.</p>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={props.onAgain}>
          Again <span className="hint">Space</span>
        </button>
        <button type="button" className="btn" onClick={props.onBack}>
          Back to the stage <span className="hint">Esc</span>
        </button>
      </div>
    </div>
  )
}

/** Free practice of one drill type with the cards of one stage. Rounds repeat as long as the player wants. */
export function DrillView({ stage, drill }: { stage: StageDef; drill: DrillType }) {
  const data = useLearnData()
  const wantsMic = drill === 'play' || drill === 'melody' || drill === 'chordmic'
  const mic = useMic(wantsMic && data.settings.useMicInLessons)
  const cards = useMemo(() => cardsForDrill(data.deck, stage.n, drill), [data.deck, stage.n, drill])
  const [round, setRound] = useState(() => newRound(cards))
  const [seq, setSeq] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const back = () => navigate('learn', ['stage', String(stage.n)])
  const card = round.queue[0]
  const answered = round.right + round.wrong

  const onDone = (result: DrillResult) => {
    const correct = result.grade ? result.grade !== 'wrong' : result.correct
    savePracticeAnswer(correct, Date.now())
    setRound((r) => nextRound(r, correct))
    setSeq((n) => n + 1)
  }
  // Nothing is lost before the first answer, so Esc leaves at once then.
  const askLeave = () => (answered > 0 ? setConfirming(true) : back())

  return (
    <div className="page learn">
      <div className="learn-top">
        <a className="btn btn-sm" href={hrefFor('learn', ['stage', String(stage.n)])}>
          Stage {stage.n}
        </a>
        {drill !== 'changes' && <ProgressBar value={answered} max={answered + round.queue.length} label="Round progress" />}
        <span className="muted small">{DRILL_LABELS[drill].title}</span>
      </div>
      {wantsMic && <MicBar mic={mic} />}
      {drill === 'changes' ? (
        <ChordChanges
          chords={cards.flatMap((c) => (c.kind === 'chord' ? [c.chord] : []))}
          progress={data.progress}
          settings={data.settings}
          onExit={back}
        />
      ) : cards.length === 0 ? (
        <p className="empty">This stage has no cards for this drill.</p>
      ) : card ? (
        <CardView
          key={`${card.id}-${seq}`}
          card={card}
          drill={drill}
          settings={data.settings}
          mic={mic}
          frets={stage.frets}
          onDone={onDone}
          onExit={askLeave}
        />
      ) : (
        <RoundDone
          round={round}
          onAgain={() => {
            setRound(newRound(cards))
            setSeq((n) => n + 1)
          }}
          onBack={back}
        />
      )}
      {confirming && (
        <ConfirmLeave text="This round is not finished. Your answers so far are counted." onStay={() => setConfirming(false)} onLeave={back} />
      )}
    </div>
  )
}
