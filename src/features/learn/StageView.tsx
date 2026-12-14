import { useState } from 'react'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate } from '../../app/router'
import { Fretboard } from '../../components/Fretboard/Fretboard'
import { Staff } from '../../components/Staff/Staff'
import type { LessonScreen } from '../../lib/learn/lessons1'
import { DRILL_LABELS, UNLOCK_RULE, cardsForDrill, type StageDef } from '../../lib/learn/stages'
import { saveLessonRead } from '../../lib/learn/store'
import { stageProgress } from '../../lib/srs/unlock'
import { ProgressBar } from './parts'
import { useLearnData, type LearnData } from './useLearnData'

function Screen({ screen, stage, data }: { screen: LessonScreen; stage: StageDef; data: LearnData }) {
  const highest = Math.max(stage.frets[1], ...(screen.marks ?? []).map((m) => m.fret))
  return (
    <div className="learn-lesson-screen">
      <h2 className="learn-lesson-title">{screen.title}</h2>
      {screen.staff && (
        <Staff
          notes={screen.staff.notes}
          keySignature={screen.staff.key}
          timeSignature={screen.staff.time}
          showTab={!!screen.tab}
          label={`Staff picture: ${screen.title}`}
        />
      )}
      {screen.marks && (
        <Fretboard
          fromFret={stage.frets[0]}
          toFret={highest}
          marks={screen.marks.map((m) => ({ ...m, tone: 'hint' as const }))}
          lowStringBottom={data.settings.lowStringBottom}
        />
      )}
      {screen.text.map((line) => (
        <p key={line} className="learn-lesson-text">
          {line}
        </p>
      ))}
    </div>
  )
}

/** Intro lesson: 2 to 5 screens. Q and E turn the screens, Space goes forward. */
function Lesson({ stage, data, onDone }: { stage: StageDef; data: LearnData; onDone: () => void }) {
  const [index, setIndex] = useState(0)
  const last = stage.lesson.length - 1
  const screen = stage.lesson[index]
  const prev = () => setIndex((i) => Math.max(0, i - 1))
  const next = () => (index >= last ? onDone() : setIndex(index + 1))
  useHotkeys({ prev, next, toggle: next, escape: () => navigate('learn') })
  if (!screen) return null

  return (
    <div className="card stack">
      <div className="row">
        <span className="badge">
          Lesson {index + 1} of {stage.lesson.length}
        </span>
        <ProgressBar value={index + 1} max={stage.lesson.length} label="Lesson progress" />
      </div>
      <Screen key={index} screen={screen} stage={stage} data={data} />
      <div className="row learn-actions">
        <button type="button" className="btn" onClick={prev} disabled={index === 0}>
          Back <span className="hint">Q</span>
        </button>
        <button type="button" className="btn btn-primary" onClick={next}>
          {index >= last ? 'Finish the lesson' : 'Next'} <span className="hint">E</span>
        </button>
      </div>
    </div>
  )
}

function DrillList({ stage, data }: { stage: StageDef; data: LearnData }) {
  useHotkeys({ toggle: () => navigate('learn', ['session']), escape: () => navigate('learn') })
  return (
    <div className="list">
      {stage.drills.map((drill) => {
        const count = cardsForDrill(data.deck, stage.n, drill).length
        return (
          <a key={drill} className="list-item" href={hrefFor('learn', ['drill', drill], { stage: String(stage.n) })}>
            <span className="learn-grow">
              <strong>{DRILL_LABELS[drill].title}</strong>
              <span className="muted small learn-block">{DRILL_LABELS[drill].hint}</span>
            </span>
            <span className="badge">{count} cards</span>
          </a>
        )
      })}
    </div>
  )
}

/** One stage: its intro lesson, then the drills to practice it. */
export function StageView({ stage }: { stage: StageDef }) {
  const data = useLearnData()
  const read = data.progress.lessonsRead.includes(stage.n)
  const [reading, setReading] = useState(!read)
  const locked = stage.n > data.unlockedStage
  const progress = stageProgress(stage.cards.map((c) => c.id), data.states)
  const finishLesson = () => {
    saveLessonRead(stage.n)
    setReading(false)
  }

  return (
    <div className="page learn">
      <div className="page-head">
        <h1 className="page-title">
          Stage {stage.n}: {stage.title}
        </h1>
        <a className="btn btn-sm" href={hrefFor('learn')}>
          All stages
        </a>
      </div>
      {locked && (
        <p className="notice">
          This stage is still locked for daily sessions. {UNLOCK_RULE} You can read the lesson and practice it already.
        </p>
      )}
      {reading ? (
        <Lesson stage={stage} data={data} onDone={finishLesson} />
      ) : (
        <div className="stack">
          <div className="card stack">
            <div className="row">
              <span className="learn-grow muted">
                {progress.mastered} of {progress.total} cards in box 3 or higher, {progress.seen} seen
              </span>
              <button type="button" className="btn btn-sm" onClick={() => setReading(true)}>
                Read the lesson again
              </button>
            </div>
            <ProgressBar value={progress.mastered} max={progress.total} label="Stage progress" />
            <p className="muted small">
              New cards of this stage arrive in the daily session.{' '}
              <a href={hrefFor('learn', ['session'])}>Start today's session</a> (Space).
            </p>
          </div>
          <div className="section-title">Practice this stage</div>
          <DrillList stage={stage} data={data} />
        </div>
      )}
    </div>
  )
}
