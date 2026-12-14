import { hrefFor } from '../../../app/router'

/** Pārslēgs starp nošu nodarbībām un adminu veidotajiem kursiem. */
export function LearnTabs({ active }: { active: 'notes' | 'courses' }) {
  return (
    <nav className="segmented learn-tabs" aria-label="Learn">
      <a className={active === 'notes' ? 'is-active' : ''} aria-current={active === 'notes' ? 'page' : undefined} href={hrefFor('learn')}>
        Notes
      </a>
      <a className={active === 'courses' ? 'is-active' : ''} aria-current={active === 'courses' ? 'page' : undefined} href={hrefFor('learn', ['courses'])}>
        Courses
      </a>
    </nav>
  )
}
