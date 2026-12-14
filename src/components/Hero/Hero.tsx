import type { ReactNode } from 'react'
import './Hero.css'

interface Props {
  title: string
  subtitle?: string
  children?: ReactNode
}

/**
 * Kalnu ainava lapas augšā. Telefonā vertikālā bilde, citur platā.
 * Foto: Daniel J. Schwarz, Unsplash.
 */
export function Hero({ title, subtitle, children }: Props) {
  return (
    <header className="hero">
      <picture>
        <source media="(max-width: 640px)" srcSet="./images/gosau-tall-640.webp 640w, ./images/gosau-tall-987.webp 987w" />
        <source srcSet="./images/gosau-wide-1200.webp 1200w, ./images/gosau-wide-1920.webp 1920w" />
        <img className="hero-img" src="./images/gosau-wide-1200.webp" alt="" decoding="async" />
      </picture>
      <div className="hero-text">
        <h1 className="hero-title">{title}</h1>
        {subtitle && <p className="hero-subtitle">{subtitle}</p>}
      </div>
      {children}
    </header>
  )
}
