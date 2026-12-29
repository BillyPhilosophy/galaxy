import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { VolcanoEngine } from './VolcanoEngine'
import type { PhaseKey } from './VolcanoEngine'

export interface VolcanoExperienceProps {
  onEngine?: (engine: VolcanoEngine | null) => void
  onPhaseChange?: (phase: PhaseKey, label: string) => void
  onStats?: (stats: { fps: number; drawCalls: number; triangles: number }) => void
  onCinematicChange?: (enabled: boolean) => void
}

declare global {
  interface Window {
    __volcano?: { engine: VolcanoEngine }
  }
}

export default function VolcanoExperience({
  onEngine,
  onPhaseChange,
  onStats,
  onCinematicChange,
}: VolcanoExperienceProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const cbRef = useRef({ onEngine, onPhaseChange, onStats, onCinematicChange })

  useEffect(() => {
    cbRef.current = { onEngine, onPhaseChange, onStats, onCinematicChange }
  }, [onEngine, onPhaseChange, onStats, onCinematicChange])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let engine: VolcanoEngine | null = null
    let cancelled = false
    try {
      engine = new VolcanoEngine(host, {
        onPhaseChange: (p, l) => cbRef.current.onPhaseChange?.(p, l),
        onStats: (s) => cbRef.current.onStats?.(s),
        onCinematicChange: (c) => cbRef.current.onCinematicChange?.(c),
        onContextLost: () => {
          queueMicrotask(() => {
            if (!cancelled) setError('图形上下文已丢失（可能是显卡资源紧张），请刷新页面重新初始化火山场景。')
          })
        },
      })
      window.__volcano = { engine }
      const created = engine
      queueMicrotask(() => {
        if (!cancelled) cbRef.current.onEngine?.(created)
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      queueMicrotask(() => {
        if (!cancelled) setError(`当前浏览器无法初始化 WebGL2 实时火山场景：${msg}`)
      })
    }

    return () => {
      cancelled = true
      delete window.__volcano
      cbRef.current.onEngine?.(null)
      engine?.dispose()
    }
  }, [])

  return (
    <div className="volcano-experience">
      <div ref={hostRef} className="volcano-canvas-host" aria-label="实时三维火山喷发模拟画面" />
      {error && (
        <div className="volcano-fallback" role="alert">
          <div className="volcano-fallback-card">
            <div className="volcano-fallback-kicker mono">WEBGL2 · VOLUME RENDERING</div>
            <h2>实时火山场景暂不可用</h2>
            <p>{error}</p>
            <p className="volcano-fallback-note">请确认浏览器已开启硬件加速并支持 WebGL2。</p>
            <Link to="/" className="btn btn-secondary">返回首页</Link>
          </div>
        </div>
      )}
    </div>
  )
}
