import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface HudToggleProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  active: boolean
  children: ReactNode
}

export default function HudToggle({ active, children, className = '', type = 'button', ...rest }: HudToggleProps) {
  return (
    <button
      type={type}
      className={`hud-toggle${className ? ` ${className}` : ''}`}
      aria-pressed={active}
      {...rest}
    >
      {children}
    </button>
  )
}
