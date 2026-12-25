import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isNumericFact } from '../../utils/format'

export interface HudFact {
  label: string
  value: string
}

interface HudPanelProps {
  code: string
  title?: string
  en?: string
  tagline?: string
  description?: string
  facts?: HudFact[]
  actions?: ReactNode
  children?: ReactNode
  footerNote?: string
  onClose?: () => void
  closeLabel?: string
  open?: boolean
  className?: string
  id?: string
}

export function CrosshairMark({ className = '' }: { className?: string }) {
  return (
    <svg className={`crosshair-mark ${className}`} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0v10M0 5h10" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

export default function HudPanel({
  code,
  title,
  en,
  tagline,
  description,
  facts,
  actions,
  children,
  footerNote,
  onClose,
  closeLabel = '关闭面板',
  open = true,
  className = '',
  id,
}: HudPanelProps) {
  const [expandedFor, setExpandedFor] = useState<string | null>(null)
  const expanded = expandedFor !== null && expandedFor === description
  const [clamped, setClamped] = useState(false)
  const descRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const el = descRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      setClamped(el.scrollHeight > el.clientHeight + 1)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [description])

  return (
    <aside
      id={id}
      className={`hud hud-panel panel${open ? ' open' : ''}${className ? ` ${className}` : ''}`}
      aria-hidden={!open}
    >
      <div className="hud-panel-head">
        <span className="hud-tag mono">
          <CrosshairMark />
          {code}
        </span>
        {onClose && (
          <button type="button" className="hud-panel-close" onClick={onClose} aria-label={closeLabel} title={closeLabel}>
            ×
          </button>
        )}
      </div>

      {title && <div className="info-name">{title}</div>}
      {en && <div className="info-en">{en}</div>}
      {tagline && <div className="info-tag">{tagline}</div>}
      {description && (
        <>
          <p ref={descRef} className={`info-desc${!expanded ? ' info-desc--clamp' : ''}`}>{description}</p>
          {(clamped || expanded) && (
            <button type="button" className="hud-text-btn" onClick={() => setExpandedFor(expanded ? null : description ?? '')}>
              {expanded ? '收起' : '展开全文'}
            </button>
          )}
        </>
      )}

      {facts && facts.length > 0 && (
        <div className="info-facts kv-list">
          {facts.map((f) => {
            const numeric = isNumericFact(f.value)
            return (
              <div className="fact kv-row" key={f.label}>
                <span className="fact-label">{f.label}</span>
                <span className={`fact-value${numeric ? ' fact-value--num' : ''}`}>{f.value}</span>
              </div>
            )
          })}
        </div>
      )}

      {children}
      {actions && <div className="hud-panel-actions">{actions}</div>}
      {footerNote && <div className="hud-panel-note">{footerNote}</div>}
    </aside>
  )
}
