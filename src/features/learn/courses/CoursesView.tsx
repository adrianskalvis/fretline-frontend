import { useState } from 'react'
import { Cover } from '../../../components/Cover/Cover'
import { hrefFor } from '../../../app/router'
import { Hero } from '../../../components/Hero/Hero'
import { ApiView } from '../../../components/ApiState/ApiState'
import { getCourses } from '../../../lib/api/fretline'
import { DIFFICULTY_LABELS, type ApiCourseListItem } from '../../../lib/api/types'
import { useApi } from '../../../lib/api/useApi'
import { LearnTabs } from './LearnTabs'
import './courses.css'

function CourseCard({ course }: { course: ApiCourseListItem }) {
  return (
    <a className="card card-link course-card" href={hrefFor('learn', ['course', String(course.id)])}>
      <Cover className="course-cover" src={course.cover_url} lazy />
      <span className="course-body">
        <span className="course-topic small">{course.topic}</span>
        <span className="course-title">{course.title}</span>
        <span className="muted small">{course.teacher}</span>
        <span className="course-meta small">
          <span className="badge">{DIFFICULTY_LABELS[course.level]}</span>
          <span>
            {course.lessons_count} lessons · {course.total_minutes} min
          </span>
        </span>
      </span>
    </a>
  )
}

/** #/learn/courses: visi kursi ar tēmu filtru. */
export function CoursesView() {
  const [state, retry] = useApi(getCourses, 'courses')
  const [topic, setTopic] = useState('')
  return (
    <div className="page learn">
      <Hero title="Courses" subtitle="Short lessons from first chords to strumming." />
      <LearnTabs active="courses" />
      <ApiView state={state} retry={retry}>
        {(courses) => {
          const topics = [...new Set(courses.map((c) => c.topic))]
          const shown = topic ? courses.filter((c) => c.topic === topic) : courses
          return (
            <>
              <div className="chips" role="group" aria-label="Topic">
                <button type="button" className={`chip${topic === '' ? ' is-active' : ''}`} onClick={() => setTopic('')}>
                  All
                </button>
                {topics.map((t) => (
                  <button key={t} type="button" className={`chip${topic === t ? ' is-active' : ''}`} onClick={() => setTopic(t)}>
                    {t}
                  </button>
                ))}
              </div>
              {shown.length === 0 ? (
                <p className="muted">No courses yet.</p>
              ) : (
                <div className="course-grid">
                  {shown.map((course) => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </div>
              )}
            </>
          )
        }}
      </ApiView>
    </div>
  )
}
