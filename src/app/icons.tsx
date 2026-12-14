import type { JSX } from 'react'
import type { Section } from './router'

type IconProps = { size?: number; title?: string }

function Svg({ size = 24, title, children }: IconProps & { children: JSX.Element | JSX.Element[] }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : <g />}
      {children}
    </svg>
  )
}

export function TunerIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="M12 16l3.5-5" />
      <circle cx="12" cy="16" r="1.2" />
    </Svg>
  )
}

export function ChordsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="3.5" y="5" width="17" height="14" rx="1.5" />
      <path d="M3.5 9.7h17M3.5 14.3h17M9.2 5v14M14.8 5v14" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    </Svg>
  )
}

export function SongsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </Svg>
  )
}

export function LearnIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3 7h18M3 10.5h18M3 14h18M3 17.5h18" />
      <ellipse cx="10" cy="15.8" rx="2.2" ry="1.6" fill="currentColor" />
      <path d="M12.2 15.8V6" />
    </Svg>
  )
}

export function SettingsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </Svg>
  )
}

export function KeyboardIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10" />
    </Svg>
  )
}

export const SECTION_ICONS: Record<Section, (p: IconProps) => JSX.Element> = {
  tuner: TunerIcon,
  chords: ChordsIcon,
  songs: SongsIcon,
  learn: LearnIcon,
  settings: SettingsIcon,
}
