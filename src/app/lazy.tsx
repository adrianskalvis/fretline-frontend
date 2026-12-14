import { createElement, useEffect, useState, type ComponentType, type JSX } from 'react'

/**
 * Loads a component on first render through a dynamic import, so heavy code
 * (VexFlow and its music font) stays out of the first download.
 */
export function lazyComponent<P extends object>(
  load: () => Promise<ComponentType<P>>,
): (props: P) => JSX.Element {
  let loaded: ComponentType<P> | null = null
  let pending: Promise<ComponentType<P>> | null = null

  return function Lazy(props: P) {
    const [Comp, setComp] = useState<ComponentType<P> | null>(() => loaded)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
      if (Comp) return
      let alive = true
      pending ??= load().then((c) => (loaded = c))
      pending.then(
        (c) => alive && setComp(() => c),
        () => {
          pending = null
          if (alive) setFailed(true)
        },
      )
      return () => {
        alive = false
      }
    }, [Comp])

    if (failed) {
      return (
        <div className="page">
          <p className="notice notice-error">This page could not load. Check the connection, then reload.</p>
        </div>
      )
    }
    if (!Comp) {
      return (
        <div className="page">
          <div className="spinner" role="status" aria-label="Loading" />
        </div>
      )
    }
    return createElement(Comp, props)
  }
}
