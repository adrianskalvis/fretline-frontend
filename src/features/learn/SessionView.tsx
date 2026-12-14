import { useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from '../../app/keys'
import { hrefFor, navigate } from '../../app/router'
import { drillForCard } from '../../lib/learn/cards'
import { currentStreak } from '../../lib/learn/progress'
import { DRILL_LABELS, getStage } from '../../lib/learn/stages'
import { saveAnswer } from '../../lib/learn/store'
import { gradeFor, isNew, type Grade } from '../../lib/srs/leitner'
import { advance, currentCard, startSession } from '../../lib/srs/session'
import { CardView, IntroCard, needsIntro } from './CardView'
import { ConfirmLeave, MicBar, ProgressBar, type DrillResult } from './parts'
import { planSession, useLearnData } from './useLearnData'
import { useMic } from './useMic'

interface Stats {
  good: number
  hard: number
  wrong: number
  fresh: number
  unlocked: number | null
}

const NO_STATS: Stats = { good: 0, hard: 0, wrong: 0, fresh: 0, unlocked: null }
const DEFAULT_FRETS: readonly [number, number] = [0, 4]

function minutesText(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000))
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

function Summary({ stats, streak, elapsed }: { stats: Stats; streak: number; elapsed: number }) {
  const home = () => navigate('learn')
  useHotkeys({ toggle: home, escape: home })
  const total = stats.good + stats.hard + stats.wrong
  return (
    <div className="card stack learn-summary">
      <h2 className="dialog-title">{total === 0 ? 'Nothing is due right now' : 'Session done'}</h2>
      {total === 0 ? (
        <p className="muted">No cards are due and today's new cards are done. Come back tomorrow, or practice any stage.</p>
      ) : (
        <>
          <div className="learn-stats">
            <div><strong>{total}</strong><span>answers</span></div>
            <div><strong>{stats.good}</strong><span>good</span></div>
            <div><strong>{stats.hard}</strong><span>slow</span></div>
            <div><strong>{stats.wrong}</strong><span>wrong</span></div>
            <div><strong>{stats.fresh}</strong><span>new cards</span></div>
          </div>
          <p className="muted">
            {minutesText(elapsed)} of practice. Streak: {streak} {streak === 1 ? 'day' : 'days'}.
            {stats.wrong + stats.hard > 0 ? ' Slow and wrong cards come back first next time.' : ''}
          </p>
        </>
      )}
      {stats.unlocked !== null && (
        <p className="notice">
          Stage {stats.unlocked} is open: {getStage(stats.unlocked)?.title}.{' '}
          <a href={hrefFor('learn', ['stage', String(stats.unlocked)])}>Read its lesson</a>
        </p>
      )}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={home}>
          Back to Learn <span className="hint">Space</span>
        </button>
      </div>
    </div>
  )
}

function count(stats: Stats, grade: Grade, wasNew: boolean, unlocked: number | null): Stats {
  return {
    ...stats,
    [grade]: stats[grade] + 1,
    fresh: stats.fresh + (wasNew ? 1 : 0),
    unlocked: unlocked ?? stats.unlocked,
  }
}

/** Today's session: due cards first, then new cards. Every answer is saved at once. */
export function SessionView() {
  const data = useLearnData()
  const mic = useMic(data.settings.useMicInLessons)
  const [session, setSession] = useState(() => startSession(planSession(data, Date.now())))
  const [seq, setSeq] = useState(0)
  const [introduced, setIntroduced] = useState<readonly string[]>([])
  const [stats, setStats] = useState(NO_STATS)
  const [confirming, setConfirming] = useState(false)
  const startedRef = useRef(Date.now())

  const id = currentCard(session)
  const card = id ? data.byId[id] : undefined
  const micOn = mic.status === 'on'
  // The drill type is fixed when the card comes up, so a saved answer does not swap the view mid card.
  const drill = useMemo(
    () => (card ? drillForCard(card, data.states[card.id]?.reps ?? 0, micOn) : null),
    [seq, card?.id],
  )

  // A card whose song was deleted is no longer in the deck: drop it from the queue.
  useEffect(() => {
    if (id && !card) setSession((s) => ({ ...s, queue: s.queue.slice(1) }))
  }, [id, card])

  const onDone = (result: DrillResult) => {
    if (!card) return
    const now = Date.now()
    const grade = result.grade ?? gradeFor(result.correct, result.ms)
    const wasNew = isNew(data.states[card.id])
    const saved = saveAnswer(card.id, grade, now)
    setSession((s) => advance(s, grade, saved.state, now))
    setStats((s) => count(s, grade, wasNew, saved.unlocked))
    setSeq((n) => n + 1)
  }
  const askLeave = () => setConfirming(true)

  if (!card || !drill) {
    if (id) return null
    return (
      <div className="page learn">
        <Summary stats={stats} streak={currentStreak(data.progress, Date.now())} elapsed={Date.now() - startedRef.current} />
      </div>
    )
  }

  const answered = stats.good + stats.hard + stats.wrong
  const frets = getStage(card.stage)?.frets ?? DEFAULT_FRETS
  const intro = needsIntro(card) && isNew(data.states[card.id]) && !introduced.includes(card.id)

  return (
    <div className="page learn">
      <div className="learn-top">
        <button type="button" className="btn btn-sm" onClick={askLeave}>
          Exit <span className="hint">Esc</span>
        </button>
        <ProgressBar value={answered} max={answered + session.queue.length} label="Session progress" />
        <span className="muted small">{session.queue.length} left</span>
      </div>
      <MicBar mic={mic} />
      <div className="muted small learn-kind">{DRILL_LABELS[drill].title}</div>
      {intro && needsIntro(card) ? (
        <IntroCard
          key={`intro-${card.id}`}
          card={card}
          settings={data.settings}
          frets={frets}
          onNext={() => setIntroduced((list) => [...list, card.id])}
          onExit={askLeave}
        />
      ) : (
        <CardView
          key={`${card.id}-${seq}`}
          card={card}
          drill={drill}
          settings={data.settings}
          mic={mic}
          frets={frets}
          onDone={onDone}
          onExit={askLeave}
        />
      )}
      {confirming && (
        <ConfirmLeave
          text="Answers so far are saved. The cards that are left stay due."
          onStay={() => setConfirming(false)}
          onLeave={() => navigate('learn')}
        />
      )}
    </div>
  )
}
