import type { ReactNode } from 'react'

interface HudDockProps {
  children: ReactNode
  className?: string
  hidden?: boolean
  ariaLabel?: string
}

export default function HudDock({ children, className = '', hidden = false, ariaLabel }: HudDockProps) {
  if (hidden) return null
  return (
    <div className={`hud hud-dock panel${className ? ` ${className}` : ''}`} role="region" aria-label={ariaLabel}>
      {children}
    </div>
  )
}
