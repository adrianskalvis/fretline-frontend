import type { ReactNode } from 'react'
import type { ApiState } from '../../lib/api/useApi'
import './ApiState.css'

/** Rāda lādēšanos vai kļūdu, citādi bērnus ar datiem. */
export function ApiView<T>({ state, retry, children }: { state: ApiState<T>; retry: () => void; children: (data: T) => ReactNode }) {
  if (state.status === 'loading') {
    return (
      <div className="row api-loading" role="status">
        <span className="spinner" aria-hidden="true" /> Loading
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="api-error card">
        <img src="./images/gosau-tall-640.webp" alt="" className="api-error-img" />
        <div>
          <p className="api-error-title">Can't reach the Fretline server</p>
          <p className="muted small">{state.text} Tuner, Chords, Notes and pasted songs still work.</p>
          <button type="button" className="btn btn-sm" onClick={retry}>
            Try again
          </button>
        </div>
      </div>
    )
  }
  return <>{children(state.data)}</>
}
