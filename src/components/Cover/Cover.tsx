import { useState } from 'react'

/** Rezerves bilde, ja admins vāku nav pievienojis vai fails neielādējas. */
export const FALLBACK_COVER = './images/gosau-wide-1200.webp'

interface Props {
  src: string | null | undefined
  className?: string
  /** Ko rādīt kļūdas gadījumā. null nozīmē neko nerādīt. */
  fallback?: string | null
  lazy?: boolean
}

/**
 * Bilde no API. Ja fails neielādējas (piemēram, nepareizs formāts vai nav storage:link),
 * tukša rāmja vietā rāda kalnu bildi vai neko.
 */
export function Cover({ src, className, fallback = FALLBACK_COVER, lazy = false }: Props) {
  const [failed, setFailed] = useState(false)
  const shown = !src || failed ? fallback : src
  if (!shown) return null
  return <img className={className} src={shown} alt="" loading={lazy ? 'lazy' : undefined} onError={() => setFailed(true)} />
}
