import { Hero } from '../../components/Hero/Hero'
import { LearnTabs } from './courses/LearnTabs'
import { useMemo, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate } from '../../app/router'
import { currentStreak, todayTotals } from '../../lib/learn/progress'
import { STAGES, UNLOCK_RULE, type StageDef } from '../../lib/learn/stages'
import { stageProgress } from '../../lib/srs/unlock'
import { ProgressBar } from './parts'
import { nextLesson, planSession, useLearnData, type LearnData } from './useLearnData'

function Today({ data, lesson }: { data: LearnData; lesson: number | null }) {
  const now = Date.now()
  const plan = useMemo(() => planSession(data, now), [data.deck, data.states, data.progress, data.settings, data.unlockedStage])
  const streak = currentStreak(data.progress, now)
  const today = todayTotals(data.progress, now)
  const total = plan.queue.length
  // A first lesson comes before the first session: nothing can be asked before it is explained.
  const lessonFirst = lesson !== null && total === 0
  const go = () => (lessonFirst ? navigate('learn', ['stage', String(lesson)]) : navigate('learn', ['session']))
  useHotkeys({ toggle: go })

  return (
    <div className="card stack">
      <div className="learn-stats">
        <div><strong>{plan.due.length}</strong><span>due</span></div>
        <div><strong>{plan.fresh.length}</strong><span>new</span></div>
        <div><strong>{streak}</strong><span>{streak === 1 ? 'day streak' : 'days streak'}</span></div>
        <div><strong>{today.reviews}</strong><span>answers today</span></div>
      </div>
      <div className="row">
        <button type="button" className="btn btn-primary btn-lg" onClick={go}>
          {lessonFirst ? `Start lesson ${lesson}` : total > 0 ? "Start today's session" : 'Nothing due. Open anyway'}{' '}
          <span className="hint">Space</span>
        </button>
        {total > 0 && <span className="muted small">About {Math.max(1, Math.round(total / 4))} min</span>}
      </div>
      {lesson !== null && !lessonFirst && (
        <p className="notice">
          Stage {lesson} has a lesson you have not read. Its new cards wait until you read it.{' '}
          <a href={hrefFor('learn', ['stage', String(lesson)])}>Read lesson {lesson}</a>
        </p>
      )}
      {total === 0 && !lessonFirst && (
        <p className="muted small">All done for today. New cards arrive tomorrow. You can practice any stage below.</p>
      )}
    </div>
  )
}

function StageRow({ stage, data, anyStage }: { stage: StageDef; data: LearnData; anyStage: boolean }) {
  const locked = stage.n > data.unlockedStage
  const p = stageProgress(stage.cards.map((c) => c.id), data.states)
  const body = (
    <>
      <span className={`learn-stage-n${p.complete ? ' is-done' : ''}`}>{stage.n}</span>
      <span className="learn-grow">
        <strong>{stage.title}</strong>
        <span className="muted small learn-block">{locked ? `Locked. ${UNLOCK_RULE}` : stage.summary}</span>
        <ProgressBar value={p.mastered} max={p.total} label={`Stage ${stage.n} progress`} />
      </span>
      <span className={`badge${p.complete ? ' badge-accent' : ''}`}>{locked ? 'Locked' : `${p.mastered}/${p.total}`}</span>
    </>
  )
  if (locked && !anyStage) return <div className="list-item learn-stage is-locked">{body}</div>
  return (
    <a className="list-item learn-stage" href={hrefFor('learn', ['stage', String(stage.n)])}>
      {body}
    </a>
  )
}

/** Learn home: today's session, streak and the stage map. */
export function HomeView() {
  const data = useLearnData()
  const [anyStage, setAnyStage] = useState(false)
  return (
    <div className="page learn">
      <Hero title="Learn to read music" subtitle="A few minutes a day, one card at a time." />
      <LearnTabs active="notes" />
      <Today data={data} lesson={nextLesson(data)} />
      <div className="page-head learn-map-head">
        <div className="section-title">Stages</div>
        <label className="row small">
          <input type="checkbox" className="switch" checked={anyStage} onChange={(e) => setAnyStage(e.currentTarget.checked)} />
          Practice any stage
        </label>
      </div>
      <div className="list">
        {STAGES.map((stage) => (
          <StageRow key={stage.n} stage={stage} data={data} anyStage={anyStage} />
        ))}
      </div>
    </div>
  )
}
