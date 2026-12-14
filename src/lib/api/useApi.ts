import { useCallback, useEffect, useState } from 'react'

export type ApiState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; text: string }

/**
 * Ielādē datus no API, kad mainās key. Atgriež stāvokli un retry funkciju.
 * Vienā vietā, lai katrai lapai nav jāraksta useEffect ar fetch no jauna.
 */
export function useApi<T>(load: () => Promise<T>, key: string): [ApiState<T>, () => void] {
  const [state, setState] = useState<ApiState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setState({ status: 'loading' })
    load()
      .then((data) => alive && setState({ status: 'ready', data }))
      .catch((err: unknown) => alive && setState({ status: 'error', text: err instanceof Error ? err.message : 'Something went wrong.' }))
    return () => {
      alive = false
    }
    // load mainās katrā renderā; jaunu ielādi nosaka key un attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return [state, retry]
}
