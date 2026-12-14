import { hrefFor, type Route } from '../../app/router'
import { lazyComponent } from '../../app/lazy'
import { getStage, isDrillType, parseStageNumber } from '../../lib/learn/stages'
import { HomeView } from './HomeView'
import { CoursesView } from './courses/CoursesView'
import { CourseView } from './courses/CourseView'
import { LessonView } from './courses/LessonView'
import './learn.css'

// The staff views pull in VexFlow (about 700 KB); the home view does not, so it opens at once.
const DrillView = lazyComponent(() => import('./DrillView').then((m) => m.DrillView))
const SessionView = lazyComponent(() => import('./SessionView').then((m) => m.SessionView))
const StageView = lazyComponent(() => import('./StageView').then((m) => m.StageView))

function NotFound({ text }: { text: string }) {
  return (
    <div className="page learn">
      <h1 className="page-title">Learn</h1>
      <p className="notice notice-warn">{text}</p>
      <p>
        <a className="btn" href={hrefFor('learn')}>
          Back to Learn
        </a>
      </p>
    </div>
  )
}

/**
 * Learn routes: #/learn (home), #/learn/stage/<n>, #/learn/session, #/learn/drill/<type>?stage=<n>,
 * #/learn/courses, #/learn/course/<id>, #/learn/lesson/<id>.
 */
export function LearnPage({ route }: { route: Route }) {
  const [view, arg] = route.parts
  if (!view) return <HomeView />
  if (view === 'session') return <SessionView />
  if (view === 'courses') return <CoursesView />
  if (view === 'course' && arg) return <CourseView key={arg} id={arg} />
  if (view === 'lesson' && arg) return <LessonView key={arg} id={arg} />

  if (view === 'stage') {
    const stage = getStage(parseStageNumber(arg) ?? 0)
    return stage ? <StageView key={stage.n} stage={stage} /> : <NotFound text="There is no such stage. Stages run from 1 to 8." />
  }

  if (view === 'drill') {
    const stage = getStage(parseStageNumber(route.query.get('stage')) ?? 0)
    if (!stage) return <NotFound text="This drill link has no valid stage." />
    if (!isDrillType(arg) || !stage.drills.includes(arg)) return <NotFound text={`Stage ${stage.n} has no drill of this type.`} />
    return <DrillView key={`${stage.n}-${arg}`} stage={stage} drill={arg} />
  }

  return <NotFound text="This Learn page does not exist." />
}
