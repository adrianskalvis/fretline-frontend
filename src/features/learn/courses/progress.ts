import { useEffect, useState } from 'react'

/** Izpildītās nodarbības glabājas tikai šajā pārlūkā, bez login. */
const KEY = 'fretline:lessons-done'
const EVENT = 'fretline:lessons-done-change'

export function readDone(): number[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((n): n is number => typeof n === 'number') : []
  } catch {
    return []
  }
}

export function setDone(lessonId: number, done: boolean): void {
  const list = readDone().filter((id) => id !== lessonId)
  if (done) list.push(lessonId)
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // Glabātuve pilna: atzīme paliek līdz pārlādei.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useDoneLessons(): number[] {
  const [done, setState] = useState(readDone)
  useEffect(() => {
    const onChange = () => setState(readDone())
    window.addEventListener(EVENT, onChange)
    return () => window.removeEventListener(EVENT, onChange)
  }, [])
  return done
}
