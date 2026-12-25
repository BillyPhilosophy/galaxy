import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import HudPanel from '../hud/HudPanel'
import Viewfinder from '../Viewfinder'
import { useEscapeLayer } from '../../utils/escape'

interface ChapterHotspot {
  id: string
  label: string
  title: string
  desc: string
  facts: { label: string; value: string }[]
}

export interface ShellChapter {
  color: string
  title: string
  titleEn: string
  num: string
  teaser: string
  description: string
  facts: { label: string; value: string }[]
}

export interface ShellNav {
  title: string
  to: string
}

interface ChapterShellProps {
  ch: ShellChapter
  prev?: ShellNav | null
  next?: ShellNav | null
  backTo?: string
  backLabel?: string
  topTitle?: string
  defaultPanelOpen?: boolean
  panelOpen?: boolean
  onPanelOpenChange?: (open: boolean) => void
  infoToggleLabel?: string
  panelCode?: string
  description?: string
  children: ReactNode
  controls?: ReactNode
  overlay?: ReactNode
  selectedHotspot?: ChapterHotspot | null
  onCloseHotspot?: () => void
  hint?: ReactNode
}

export default function ChapterShell({
  ch,
  prev,
  next,
  backTo = '/story',
  backLabel = '← 时间轴',
  topTitle,
  defaultPanelOpen,
  panelOpen: controlledPanelOpen,
  onPanelOpenChange,
  infoToggleLabel = '了解本章',
  panelCode,
  description,
  children,
  controls,
  overlay,
  selectedHotspot,
  onCloseHotspot,
  hint = '拖拽旋转 · 滚轮缩放',
}: ChapterShellProps) {
  const [internalPanelOpen, setInternalPanelOpen] = useState(() => defaultPanelOpen ?? window.innerWidth >= 768)
  const panelOpen = controlledPanelOpen ?? internalPanelOpen
  const setPanelOpen = (next: boolean) => {
    if (onPanelOpenChange) onPanelOpenChange(next)
    else setInternalPanelOpen(next)
  }
  const navigate = useNavigate()

  const showingHotspot = !!selectedHotspot
  const open = panelOpen || showingHotspot

  useEscapeLayer(true, () => {
    if (showingHotspot) onCloseHotspot?.()
    else if (open) setPanelOpen(false)
    else navigate(backTo)
  }, showingHotspot ? 20 : open ? 10 : 0)

  const code =
    panelCode ??
    (/^\d+[A-Z]?$/.test(ch.num) ? `STAGE ${ch.num} // ${ch.titleEn}` : `${ch.num} // FIELD GUIDE`)

  return (
    <div className={`chapter-page${open ? ' chapter-page--panel-open' : ''}`}>
      {children}
      <Viewfinder />
      <div className="hud chapter-top">
        <Link to={backTo} className="scale-back">
          {backLabel}
        </Link>
        <div className="scale-title">
          {topTitle ?? ch.title}
          <small className="mono">
            {ch.num} · {ch.titleEn}
          </small>
        </div>
      </div>
      <button
        type="button"
        className="hud chapter-info-toggle"
        aria-expanded={open}
        aria-controls="chapter-info-panel"
        onClick={() => setPanelOpen(true)}
      >
        {infoToggleLabel}
      </button>
      {showingHotspot && selectedHotspot ? (
        <HudPanel
          id="chapter-info-panel"
          open={open}
          code={`DETAIL // ${selectedHotspot.label}`}
          title={selectedHotspot.title}
          en={`场景部件 · ${selectedHotspot.label}`}
          description={selectedHotspot.desc}
          facts={selectedHotspot.facts}
          onClose={onCloseHotspot}
          actions={
            <button type="button" className="btn btn-secondary hud-panel-block-btn" onClick={onCloseHotspot}>
              ← 本章总述
            </button>
          }
        />
      ) : (
        <HudPanel
          id="chapter-info-panel"
          open={open}
          code={code}
          title={ch.title}
          en={`${ch.num} · ${ch.titleEn}`}
          tagline={ch.teaser}
          description={description ?? ch.description}
          facts={ch.facts}
          onClose={() => setPanelOpen(false)}
          actions={
            prev || next ? (
              <div className="chapter-nav" style={{ marginTop: 0 }}>
                {next && (
                  <Link className="chapter-nav-btn chapter-nav-btn--primary" to={next.to}>
                    下一章：{next.title} →
                  </Link>
                )}
                {prev && (
                  <Link className="chapter-nav-btn" to={prev.to}>
                    ← {prev.title}
                  </Link>
                )}
                <Link className="chapter-nav-btn" to={backTo}>
                  返回目录
                </Link>
              </div>
            ) : undefined
          }
        />
      )}
      {controls}
      {overlay}
      {hint && <div className="hud hud-hint">{hint}</div>}
    </div>
  )
}
