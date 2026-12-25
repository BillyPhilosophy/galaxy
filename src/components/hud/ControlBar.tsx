import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import { formatSimDate } from '../../utils/format'
import { solarClock } from '../../utils/solarClock'
import HudDock from './HudDock'
import HudToggle from './HudToggle'

const PlayIcon = (
  <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden>
    <path d="M3 1.5v9l7.5-4.5z" fill="currentColor" />
  </svg>
)
const PauseIcon = (
  <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden>
    <rect x="2" y="1.5" width="2.6" height="9" fill="currentColor" />
    <rect x="7.4" y="1.5" width="2.6" height="9" fill="currentColor" />
  </svg>
)
const ResetIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
    <path d="M3 12a9 9 0 1 0 2.6-6.4" />
    <path d="M3 4v5h5" />
  </svg>
)

const SPEED_PRESETS = [0.5, 1, 2, 5, 10]

export default function ControlBar({ webglFallback = false }: { webglFallback?: boolean }) {
  const paused = useStore((s) => s.paused)
  const speed = useStore((s) => s.speed)
  const showOrbits = useStore((s) => s.showOrbits)
  const showLabels = useStore((s) => s.showLabels)
  const setPaused = useStore((s) => s.setPaused)
  const setSpeed = useStore((s) => s.setSpeed)
  const toggleOrbits = useStore((s) => s.toggleOrbits)
  const toggleLabels = useStore((s) => s.toggleLabels)
  const resetView = useStore((s) => s.resetView)
  const [dateText, setDateText] = useState(() => formatSimDate(solarClock.days))
  const [presetOpen, setPresetOpen] = useState(false)

  useEffect(() => {
    const timer = window.setInterval(() => setDateText(formatSimDate(solarClock.days)), 100)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <HudDock className="hud-controls" ariaLabel="模拟控制" hidden={webglFallback}>
      <button
        type="button"
        className="ctl-btn"
        onClick={() => setPaused(!paused)}
        aria-label={paused ? '继续模拟' : '暂停模拟'}
        title={paused ? '继续' : '暂停'}
      >
        {paused ? PlayIcon : PauseIcon}
      </button>
      <div className="ctl-speed">
        <span className="ctl-label">速度</span>
        <input
          className="slider"
          type="range"
          min={0.5}
          max={10}
          step={0.5}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          aria-label="模拟速度倍率"
        />
        <div className="speed-preset-wrap">
          <button
            type="button"
            className="speed-val-btn mono"
            aria-expanded={presetOpen}
            aria-label={`当前倍率 ${speed.toFixed(1)} 倍，选择快捷档位`}
            onClick={() => setPresetOpen(!presetOpen)}
          >
            {speed.toFixed(1)}×
          </button>
          {presetOpen && (
            <div className="speed-preset-pop panel" role="menu" aria-label="快捷倍率">
              {SPEED_PRESETS.map((v) => (
                <button
                  type="button"
                  key={v}
                  className={`speed-preset-item mono${speed === v ? ' active' : ''}`}
                  onClick={() => {
                    setSpeed(v)
                    setPresetOpen(false)
                  }}
                >
                  {v.toFixed(1)}×
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="ctl-sep" aria-hidden="true" />
      <HudToggle active={showOrbits} onClick={toggleOrbits}>
        轨道
      </HudToggle>
      <HudToggle active={showLabels} onClick={toggleLabels}>
        标签
      </HudToggle>
      <div className="hud-readout sim-date-readout" aria-label={`当前模拟日期 ${dateText}`}>
        <span className="hud-readout-label mono">SIM DATE</span>
        <span className="hud-readout-value mono">{dateText}</span>
      </div>
      <button type="button" className="ctl-btn" onClick={resetView} title="复位视角" aria-label="复位视角">
        {ResetIcon}
      </button>
    </HudDock>
  )
}
