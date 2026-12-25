import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { ScienceTheme } from '../../../data/science'
import type { DayNightRecord } from '../../../utils/scienceProgress'
import { computeSunPosition, findShortestShadowHour, formatClock, shadowLengthWord } from './solarPosition'
import SkyShadowDiagram from './SkyShadowDiagram'

const LazyEarthScene = lazy(() => import('./EarthRotationScene'))

function subscribeNarrow(callback: () => void) {
  const mql = window.matchMedia('(max-width: 860px)')
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia('(max-width: 860px)').matches,
    () => false,
  )
}

interface MiniSceneBoundaryProps {
  children: ReactNode
  fallback: ReactNode
}

class MiniSceneBoundary extends Component<MiniSceneBoundaryProps, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return this.props.fallback
    return this.props.children
  }
}

function StaticEarthDiagram({ clock, theme }: { clock: string; theme: ScienceTheme }) {
  const line = theme === 'picturebook' ? '#274a68' : '#8ab8d8'
  return (
    <div className="sci-earth-fallback" role="status">
      <svg viewBox="0 0 360 220" aria-hidden="true">
        <defs>
          <linearGradient id="sci-static-daynight" x1="0" x2="1">
            <stop offset="46%" stopColor="#3f8fd2" />
            <stop offset="54%" stopColor="#162c48" />
          </linearGradient>
        </defs>
        <circle cx="180" cy="112" r="70" fill="url(#sci-static-daynight)" stroke={line} strokeWidth="1.5" />
        <line x1="180" y1="26" x2="180" y2="198" stroke="#e2b36a" strokeWidth="2" />
        <line x1="304" y1="80" x2="236" y2="80" stroke="#e2b36a" strokeWidth="3" />
        <line x1="304" y1="112" x2="250" y2="112" stroke="#e2b36a" strokeWidth="3" />
        <text x="298" y="62" fill={line} fontSize="13" textAnchor="end">太阳光 →</text>
      </svg>
      <p>3D 视图未开启或暂不可用，当前模型时刻：{clock}，左侧观测台不受影响。</p>
    </div>
  )
}

export interface DayNightExperimentProps {
  hour: number
  onHourChange: Dispatch<SetStateAction<number>>
  latitudeDeg: number
  onLatitudeChange: (lat: number) => void
  declinationDeg: number
  onDeclinationChange: (dec: number) => void
  advanced: boolean
  theme: ScienceTheme
  records: DayNightRecord[]
  onAddRecord: (rec: Omit<DayNightRecord, 'id'>) => void
  onRemoveRecord: (id: string) => void
  onClearRecords: () => void
  challengeActive: boolean
  onStopChallenge: () => void
  miniTaskSlot?: ReactNode
  miniTaskFeedback?: string
}

export default function DayNightExperiment({
  hour,
  onHourChange,
  latitudeDeg,
  onLatitudeChange,
  declinationDeg,
  onDeclinationChange,
  advanced,
  theme,
  records,
  onAddRecord,
  onRemoveRecord,
  onClearRecords,
  challengeActive,
  onStopChallenge,
  miniTaskSlot,
  miniTaskFeedback,
}: DayNightExperimentProps) {
  const isNarrow = useNarrowScreen()
  const [playing, setPlaying] = useState(false)
  const [layout, setLayout] = useState<'split' | 'ground' | 'space'>('split')
  const [enable3d, setEnable3d] = useState(true)
  const [inView3d, setInView3d] = useState(true)
  const [checkState, setCheckState] = useState<{ hour: number; message: string } | null>(null)
  const threeWrapRef = useRef<HTMLDivElement>(null)

  const pos = useMemo(() => computeSunPosition(hour, latitudeDeg, declinationDeg), [hour, latitudeDeg, declinationDeg])
  const diagramCompact = isNarrow && layout === 'split'
  const checkMessage = checkState && Math.abs(checkState.hour - hour) < 1e-6 ? checkState.message : null

  const setHourSmooth = useCallback(
    (action: SetStateAction<number>) => {
      onHourChange(action)
    },
    [onHourChange],
  )

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setHourSmooth((h) => (h + 0.25) % 24)
    }, 250)
    return () => window.clearInterval(timer)
  }, [playing, setHourSmooth])

  useEffect(() => {
    const el = threeWrapRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        setInView3d(entry ? entry.isIntersecting : true)
      },
      { threshold: 0.05 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [layout, enable3d])

  const stepHour = (delta: number) => {
    setPlaying(false)
    onHourChange((h) => (((h + delta) % 24) + 24) % 24)
  }

  const buildRecord = (extraLabel?: string): Omit<DayNightRecord, 'id'> => ({
    clock: formatClock(hour),
    hour,
    latitudeDeg,
    declinationDeg,
    sunLabel: extraLabel ?? (pos.isDaylight ? `${pos.sunDirectionLabel}方（高度 ${pos.altitudeDeg.toFixed(0)}°）` : '地平线下'),
    shadowLabel: pos.isDaylight ? `${pos.shadowDirectionLabel}方` : '—',
    shadowWord: extraLabel ? '挑战达标' : shadowLengthWord(pos.shadowLengthRatio),
  })

  const checkMinShadow = () => {
    const best = findShortestShadowHour(latitudeDeg, declinationDeg)
    const diff = Math.min(Math.abs(hour - best), 24 - Math.abs(hour - best))
    if (diff <= 0.5) {
      onAddRecord(buildRecord(`挑战成功：影子最短附近（${pos.sunDirectionLabel}方）`))
      onStopChallenge()
    } else {
      const hint = hour < best ? '太阳还在往高处爬，把滑块往正午方向调大。' : '太阳已经往西斜了，把滑块往回调小一点。'
      setCheckState({
        hour,
        message: `当前 ${formatClock(hour)} 影长约是杆高的 ${(pos.shadowLengthRatio ?? 0).toFixed(2)} 倍，还不是最短。${hint}`,
      })
    }
  }

  return (
    <div className="sci-lab" id="sci-lab">
      <div className="sci-time-console">
        <div className="sci-console-row-main">
          <div className="sci-clock-readout">
            <span className="sci-mono sci-clock-big">{formatClock(hour)}</span>
            <span className={`sci-phase-tag ${pos.isDaylight ? 'is-day' : 'is-night'}`}>
              {pos.isDaylight ? `${pos.sunDirectionLabel}方 · 白昼` : '夜晚'}
            </span>
          </div>
          <div className="sci-slider-row">
            <button type="button" className="sci-step-btn" onClick={() => stepHour(-1)} aria-label="时间倒退 1 小时">
              －1时
            </button>
            <input
              type="range"
              min={0}
              max={23.75}
              step={0.25}
              value={hour}
              aria-label="模型时间（小时）"
              onChange={(e) => {
                setPlaying(false)
                onHourChange(Number(e.target.value))
              }}
            />
            <button type="button" className="sci-step-btn" onClick={() => stepHour(1)} aria-label="时间前进 1 小时">
              ＋1时
            </button>
          </div>
          <button
            type="button"
            className={`sci-btn-accent sci-play-btn ${playing ? 'is-playing' : ''}`}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? '❚❚ 暂停' : '▶ 播放自转'}
          </button>
        </div>

        <div className="sci-console-row-sub">
          <div className="sci-chip-group sci-presets-compact" role="group" aria-label="常用时刻">
            {[
              { t: 6, word: '清晨' },
              { t: 9, word: '上午' },
              { t: 12, word: '正午' },
              { t: 15, word: '下午' },
              { t: 18, word: '傍晚' },
            ].map(({ t, word }) => (
              <button
                key={t}
                type="button"
                className={`sci-preset-btn ${Math.abs(hour - t) < 0.01 ? 'is-active' : ''}`}
                onClick={() => {
                  setPlaying(false)
                  onHourChange(t)
                }}
              >
                {formatClock(t)}
                <span className="sci-preset-word"> {word}</span>
              </button>
            ))}
          </div>

          <div className="sci-console-tools-right">
            <div className="sci-chip-group sci-layout-switch" role="group" aria-label="视角显示方式">
              <button type="button" className={layout === 'split' ? 'is-active' : ''} onClick={() => setLayout('split')}>
                <span className="sci-lbl-full">双视角同屏</span>
                <span className="sci-lbl-short">双视角</span>
              </button>
              <button type="button" className={layout === 'ground' ? 'is-active' : ''} onClick={() => setLayout('ground')}>
                <span className="sci-lbl-full">单看地面</span>
                <span className="sci-lbl-short">看地面</span>
              </button>
              <button type="button" className={layout === 'space' ? 'is-active' : ''} onClick={() => setLayout('space')}>
                <span className="sci-lbl-full">单看太空</span>
                <span className="sci-lbl-short">看太空</span>
              </button>
            </div>
            {layout !== 'ground' && (
              <button
                type="button"
                className={`sci-outline-btn sci-ctrl-btn ${!enable3d ? 'is-active' : ''}`}
                onClick={() => setEnable3d((v) => !v)}
                title="低配或省电时可关闭 3D 只保留图解"
              >
                {enable3d ? '3D开' : '3D关'}
              </button>
            )}
            <button type="button" className="sci-outline-btn sci-ctrl-btn sci-record-top-btn" onClick={() => onAddRecord(buildRecord())}>
              记录观测
            </button>
          </div>
        </div>

        {playing && (
          <p className="sci-speed-live" role="status">
            时间加速演示中：1 秒 ≈ 1 小时（真实地球约 24 小时转一圈）
          </p>
        )}
      </div>

      {challengeActive && (
        <div className="sci-challenge-bar" role="status">
          <div>
            <strong>线上挑战：找出影子最短的时刻</strong>
            <span>拖动上方滑块，找到后点「检查这个时刻」。</span>
          </div>
          <div className="sci-chip-group">
            <button type="button" className="sci-btn-accent sci-sm-btn" onClick={checkMinShadow}>
              检查这个时刻
            </button>
            <button type="button" className="sci-outline-btn sci-sm-btn" onClick={onStopChallenge}>
              退出挑战
            </button>
          </div>
          {checkMessage && <p className="sci-challenge-feedback">{checkMessage}</p>}
        </div>
      )}

      {advanced && (
        <div className="sci-advanced-box">
          <div className="sci-advanced-badge">12+ 进阶参数 · 控制变量</div>
          <div className="sci-advanced-controls">
            <div className="sci-adv-line">
              <span className="sci-control-label">纬度 φ</span>
              <div className="sci-chip-group">
                {[20, 40, 60].map((lat) => (
                  <button key={lat} type="button" className={latitudeDeg === lat ? 'is-active' : ''} onClick={() => onLatitudeChange(lat)}>
                    {lat}°N{lat === 20 ? ' 低纬' : lat === 40 ? ' 北京附近' : ' 高纬'}
                  </button>
                ))}
              </div>
            </div>
            <div className="sci-adv-line">
              <span className="sci-control-label">季节赤纬 δ</span>
              <div className="sci-chip-group">
                {[
                  { v: -23.5, label: '冬至 −23.5°' },
                  { v: 0, label: '春秋分 0°' },
                  { v: 23.5, label: '夏至 +23.5°' },
                ].map((item) => (
                  <button key={item.v} type="button" className={declinationDeg === item.v ? 'is-active' : ''} onClick={() => onDeclinationChange(item.v)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={`sci-dual-grid sci-dual-grid--${layout}`}>
        {layout !== 'space' && (
          <div className="sci-panel-card sci-ground-card">
            <div className="sci-panel-head">
              <h4>{diagramCompact ? '地面看天与影' : '地面视角 · 操场看天与影'}</h4>
              <span className="sci-tag">{diagramCompact ? '模型时刻同步' : `面朝南 · 模型 ${formatClock(hour)}`}</span>
            </div>
            <SkyShadowDiagram
              hour={hour}
              latitudeDeg={latitudeDeg}
              declinationDeg={declinationDeg}
              theme={theme}
              compact={diagramCompact}
            />
            <p className="sci-sr-only" aria-live="polite">
              {pos.isDaylight
                ? `当前模型时间 ${formatClock(hour)}，太阳在${pos.sunDirectionLabel}方天空，高度角 ${pos.altitudeDeg.toFixed(1)} 度；影子指向${pos.shadowDirectionLabel}方，长度约为立杆高度的 ${pos.shadowLengthRatio?.toFixed(2)} 倍。`
                : `当前模型时间 ${formatClock(hour)}，太阳在地平线下（夜晚），没有太阳直射形成的影子。`}
            </p>
          </div>
        )}

        {layout !== 'ground' && enable3d && (
          <div className="sci-panel-card sci-space-card" ref={threeWrapRef}>
            <div className="sci-panel-head">
              <h4>太空视角 · 地球自转</h4>
              <span className="sci-tag">自西向东</span>
            </div>
            <MiniSceneBoundary fallback={<StaticEarthDiagram clock={formatClock(hour)} theme={theme} />}>
              <Suspense fallback={<StaticEarthDiagram clock={formatClock(hour)} theme={theme} />}>
                <LazyEarthScene
                  hour={hour}
                  latitudeDeg={latitudeDeg}
                  inView={inView3d}
                  theme={theme}
                  compact={diagramCompact}
                />
              </Suspense>
            </MiniSceneBoundary>
            <div className="sci-earth-legend" aria-label="3D 图例">
              <span><i className="sci-dot gold" />平行太阳光</span>
              <span><i className="sci-dot red" />观测站小旗</span>
              <span><i className="sci-dot blue" />自转方向环</span>
              {!diagramCompact && <span><i className="sci-line-gold" />金色轴线＝自转轴</span>}
            </div>
          </div>
        )}
      </div>

      <div className="sci-sync-readout">
        <div className="sci-readout-tile">
          <span className="sci-readout-label">太阳在哪</span>
          <strong>{pos.isDaylight ? `${pos.sunDirectionLabel}方 · 高度 ${pos.altitudeDeg.toFixed(1)}°` : '地平线下（夜晚）'}</strong>
        </div>
        <div className="sci-readout-tile">
          <span className="sci-readout-label">影子朝向</span>
          <strong className="is-shadow">{pos.isDaylight ? `指向${pos.shadowDirectionLabel}方` : '无太阳直射影'}</strong>
        </div>
        <div className="sci-readout-tile">
          <span className="sci-readout-label">影长 / 杆高</span>
          <strong>{pos.shadowLengthRatio !== null ? `${pos.shadowLengthRatio.toFixed(2)} 倍（${shadowLengthWord(pos.shadowLengthRatio)}）` : '—'}</strong>
        </div>
      </div>

      {miniTaskFeedback && (
        <p className="sci-mini-feedback" role="status">
          {miniTaskFeedback}
        </p>
      )}
      {miniTaskSlot}

      <details className="sci-model-details">
        <summary>模型比例与时间说明（非真实比例 · 地方太阳时）</summary>
        <p>
          本实验用地方太阳时简化模型：把当地太阳升到最高的时刻近似放在 12:00，忽略经度时差与均时差细节。面南看天空是左东右西，俯视地图是上北下南左西右东，两幅图方位标注不同是因为「站的位置与朝向不同」。3D 地球、立杆小旗与光线宽度均为示意比例；夜晚也会有灯光影子，本实验只统计太阳直射形成的影子。
        </p>
      </details>

      <div className="sci-records-box">
        <div className="sci-records-head">
          <div>
            <h4>我的观测记录（本机保存）</h4>
            <p className="sci-mini-note">上方点「记录观测」即可把当前时刻存入表中，建议对比 09:00、12:00、15:00。</p>
          </div>
          {records.length > 0 && (
            <button type="button" className="sci-link-btn" onClick={onClearRecords}>
              清空记录
            </button>
          )}
        </div>
        {records.length === 0 ? (
          <p className="sci-empty-hint">还没有记录，拨好滑块后点上方「记录观测」吧！</p>
        ) : (
          <div className="sci-table-wrap">
            <table className="sci-table">
              <thead>
                <tr>
                  <th>时刻</th>
                  <th>太阳在哪</th>
                  <th>影子朝向</th>
                  <th>影长感觉</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="sci-mono">{r.clock}</td>
                    <td>{r.sunLabel}</td>
                    <td>{r.shadowLabel}</td>
                    <td>{r.shadowWord}</td>
                    <td>
                      <button type="button" className="sci-link-btn" onClick={() => onRemoveRecord(r.id)}>
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
