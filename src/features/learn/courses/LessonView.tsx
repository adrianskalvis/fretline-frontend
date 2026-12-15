import { hrefFor } from '../../../app/router'
import { Cover } from '../../../components/Cover/Cover'
import { ApiView } from '../../../components/ApiState/ApiState'
import { ChordDiagram } from '../../../components/ChordDiagram/ChordDiagram'
import { getLesson } from '../../../lib/api/fretline'
import { findChord } from '../../../lib/chords/library'
import { youTubeId } from '../../../lib/songs/links'
import { useApi } from '../../../lib/api/useApi'
import { useSettings } from '../../../lib/storage/hooks'
import { setDone, useDoneLessons } from './progress'
import './courses.css'

/** Nodarbībā minētie akordi kā diagrammas no esošās akordu bibliotēkas. */
function LessonChords({ names }: { names: string[] }) {
  const [settings] = useSettings()
  const entries = names.map((name) => findChord(name)).filter((e) => e !== null)
  if (entries.length === 0) return null
  return (
    <div className="lesson-chords">
      {entries.map((entry) => (
        <a key={entry.name} href={hrefFor('chords', [entry.name])} className="card card-link">
          <ChordDiagram name={entry.name} shape={entry.shapes[0]!} lowStringBottom={settings.lowStringBottom} />
        </a>
      ))}
    </div>
  )
}

/** #/learn/lesson/<id>: viena nodarbība ar tekstu, medijiem un akordiem. */
export function LessonView({ id }: { id: string }) {
  const [state, retry] = useApi(() => getLesson(id), `lesson-${id}`)
  const done = useDoneLessons()
  return (
    <div className="page learn lesson">
      <ApiView state={state} retry={retry}>
        {(lesson) => {
          const video = lesson.video_url ? youTubeId(lesson.video_url) : null
          const isDone = done.includes(lesson.id)
          return (
            <>
              <div className="page-head">
                <a className="btn btn-sm" href={hrefFor('learn', ['course', String(lesson.course.id)])}>
                  {lesson.course.title}
                </a>
                <span className="muted small">
                  Lesson {lesson.position} · {lesson.minutes} min
                </span>
              </div>
              <h1 className="page-title">{lesson.title}</h1>
              <Cover className="lesson-image" src={lesson.image_url} fallback={null} />
              {video && (
                <div className="song-video">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video}`}
                    title={`Video for ${lesson.title}`}
                    loading="lazy"
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              )}
              <p className="lesson-content pre-line">{lesson.content}</p>
              {lesson.audio_url && <audio className="song-audio" controls preload="none" src={lesson.audio_url} />}
              <LessonChords names={lesson.chords} />
              {lesson.song && (
                <p>
                  Practice song:{' '}
                  <a href={hrefFor('songs', ['song', String(lesson.song.id)])} className="lesson-song">
                    {lesson.song.title}
                  </a>
                </p>
              )}
              <div className="row lesson-nav">
                {lesson.prev_id && (
                  <a className="btn" href={hrefFor('learn', ['lesson', String(lesson.prev_id)])}>
                    Previous
                  </a>
                )}
                <button type="button" className={`btn${isDone ? '' : ' btn-accent'}`} onClick={() => setDone(lesson.id, !isDone)}>
                  {isDone ? 'Done ✓' : 'Mark as done'}
                </button>
                {lesson.next_id && (
                  <a className="btn btn-primary" href={hrefFor('learn', ['lesson', String(lesson.next_id)])}>
                    Next lesson
                  </a>
                )}
              </div>
            </>
          )
        }}
      </ApiView>
    </div>
  )
}
