import { hrefFor } from '../../../app/router'
import { Cover } from '../../../components/Cover/Cover'
import { ApiView } from '../../../components/ApiState/ApiState'
import { getCourse } from '../../../lib/api/fretline'
import { DIFFICULTY_LABELS } from '../../../lib/api/types'
import { useApi } from '../../../lib/api/useApi'
import { useDoneLessons } from './progress'
import './courses.css'

/** #/learn/course/<id>: kursa apraksts un nodarbību saraksts ar ķeksīšiem. */
export function CourseView({ id }: { id: string }) {
  const [state, retry] = useApi(() => getCourse(id), `course-${id}`)
  const done = useDoneLessons()
  return (
    <div className="page learn">
      <div className="page-head">
        <a className="btn btn-sm" href={hrefFor('learn', ['courses'])}>
          All courses
        </a>
      </div>
      <ApiView state={state} retry={retry}>
        {(course) => {
          const finished = course.lessons.filter((l) => done.includes(l.id)).length
          return (
            <>
              <header className="course-head">
                <Cover className="course-head-cover" src={course.cover_url} />
                <div>
                  <p className="course-topic small">{course.topic}</p>
                  <h1 className="page-title">{course.title}</h1>
                  <p className="muted">
                    {course.teacher} · <span className="badge">{DIFFICULTY_LABELS[course.level]}</span> · {course.total_minutes} min
                  </p>
                </div>
              </header>
              <p className="pre-line">{course.description}</p>
              <p className="muted small">
                {finished} of {course.lessons.length} lessons done
              </p>
              <div className="list">
                {course.lessons.map((lesson) => (
                  <a key={lesson.id} className="list-item lesson-row" href={hrefFor('learn', ['lesson', String(lesson.id)])}>
                    <span className={`lesson-check${done.includes(lesson.id) ? ' is-done' : ''}`} aria-hidden="true">
                      {done.includes(lesson.id) ? '✓' : lesson.position}
                    </span>
                    <span className="lesson-row-title">{lesson.title}</span>
                    <span className="muted small">{lesson.minutes} min</span>
                  </a>
                ))}
              </div>
            </>
          )
        }}
      </ApiView>
    </div>
  )
}
