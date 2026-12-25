import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { ScienceTheme } from '../../../data/science'
import type { DayNightRecord } from '../../../utils/scienceProgress'
import { computeSunPosition, findShortestShadowHour, formatClock, shadowLengthWord } from './solarPosition'

const LazyEarthScene = lazy(() => import('./EarthRotationScene'))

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
        <line x1="304" y1="144" x2="236" y2="144" stroke="#e2b36a" strokeWidth="3" />
        <text x="298" y="62" fill={line} fontSize="13" textAnchor="end">太阳光 →</text>
        <text x="180" y="22" fill={line} fontSize="12" textAnchor="middle">N 自转轴</text>
        <text x="180" y="216" fill={line} fontSize="12" textAnchor="middle">左半亮右半暗 · 光照示意</text>
      </svg>
      <p>3D 地球暂未加载或当前设备未开启 WebGL，已切换为光照示意图。当前模型时刻：{clock}，2D 观测台与文字实验不受影响。</p>
    </div>
  )
}

interface SkyShadowCanvasProps {
  hour: number
  latitudeDeg: number
  declinationDeg: number
  theme: ScienceTheme
}

function SkyShadowCanvas({ hour, latitudeDeg, declinationDeg, theme }: SkyShadowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [compact, setCompact] = useState(false)
  const logicalH = compact ? 538 : 376
  const currentPos = computeSunPosition(hour, latitudeDeg, declinationDeg)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const obs = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? canvas.clientWidth
      setCompact(w < 640)
    })
    obs.observe(canvas)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const draw = () => {
      const cssW = Math.max(260, canvas.clientWidth || 680)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const targetW = Math.round(cssW * dpr)
      const targetH = Math.round(logicalH * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const light = theme === 'picturebook'
      const cBg = light ? '#f7f3e8' : '#0b1220'
      const cPanel = light ? '#fffdf7' : '#101a2b'
      const cLine = light ? 'rgba(35, 58, 82, 0.25)' : 'rgba(150, 190, 230, 0.22)'
      const cText = light ? '#1f3347' : '#e8edf5'
      const cMuted = light ? '#4c6378' : '#a6b6c9'
      const cShadow = light ? '#2f4d6b' : '#9dc2ec'
      const fontFamily = '"PingFang SC", "Microsoft YaHei", sans-serif'
      const pos = computeSunPosition(hour, latitudeDeg, declinationDeg)

      ctx.fillStyle = cBg
      ctx.fillRect(0, 0, cssW, logicalH)

      const drawCompass = (cx: number, cy: number, cr: number) => {
        ctx.save()
        ctx.strokeStyle = cLine
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(cx, cy, cr, 0, Math.PI * 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(cx - cr - 6, cy)
        ctx.lineTo(cx + cr + 6, cy)
        ctx.moveTo(cx, cy - cr - 6)
        ctx.lineTo(cx, cy + cr + 6)
        ctx.stroke()

        ctx.fillStyle = cMuted
        ctx.font = `600 12px ${fontFamily}`
        ctx.textAlign = 'center'
        ctx.fillText('北', cx, cy - cr - 9)
        ctx.fillText('南', cx, cy + cr + 20)
        ctx.fillText('西', cx - cr - 15, cy + 4)
        ctx.fillText('东', cx + cr + 15, cy + 4)

        const horizLen = Math.hypot(pos.east, pos.north) || 1
        const ux = pos.east / horizLen
        const uy = pos.north / horizLen
        if (pos.isDaylight) {
          ctx.strokeStyle = light ? 'rgba(218, 145, 20, 0.5)' : 'rgba(240, 197, 110, 0.45)'
          ctx.setLineDash([4, 4])
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(cx + ux * (cr + 16), cy - uy * (cr + 16))
          ctx.lineTo(cx, cy)
          ctx.stroke()
          ctx.setLineDash([])
          ctx.fillStyle = '#f2b31e'
          ctx.beginPath()
          ctx.arc(cx + ux * (cr + 16), cy - uy * (cr + 16), 7, 0, Math.PI * 2)
          ctx.fill()

          const shadowLen = Math.min(pos.shadowLengthRatio ?? 1, 3.6) * (cr / 4.2)
          const sx = cx - ux * shadowLen
          const sy = cy + uy * shadowLen
          ctx.strokeStyle = cShadow
          ctx.lineWidth = 6
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(cx, cy)
          ctx.lineTo(sx, sy)
          ctx.stroke()

          const angle = Math.atan2(sy - cy, sx - cx)
          ctx.fillStyle = cShadow
          ctx.beginPath()
          ctx.moveTo(sx + Math.cos(angle) * 4, sy + Math.sin(angle) * 4)
          ctx.lineTo(sx - Math.cos(angle - 0.5) * 12, sy - Math.sin(angle - 0.5) * 12)
          ctx.lineTo(sx - Math.cos(angle + 0.5) * 12, sy - Math.sin(angle + 0.5) * 12)
          ctx.closePath()
          ctx.fill()
        }
        ctx.fillStyle = cText
        ctx.beginPath()
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      if (!compact) {
        const skyH = 168
        const panel2Y = 184
        ctx.fillStyle = cPanel
        ctx.fillRect(8, 8, cssW - 16, skyH)
        ctx.fillRect(8, panel2Y, cssW - 16, logicalH - panel2Y - 8)
        ctx.strokeStyle = cLine
        ctx.strokeRect(8.5, 8.5, cssW - 17, skyH - 1)
        ctx.strokeRect(8.5, panel2Y + 0.5, cssW - 17, logicalH - panel2Y - 9)

        ctx.font = `600 14px ${fontFamily}`
        ctx.fillStyle = cText
        ctx.textAlign = 'left'
        ctx.fillText('A · 面朝南看天空（左东右西）', 22, 31)

        const ox = cssW * 0.4
        const oy = 144
        const R = 98

        ctx.save()
        ctx.beginPath()
        ctx.rect(9, 38, cssW - 18, oy - 38)
        ctx.clip()
        const skyGrad = ctx.createLinearGradient(0, 38, 0, oy)
        skyGrad.addColorStop(0, light ? '#cfe6fb' : '#10233f')
        skyGrad.addColorStop(1, light ? '#e9f3fc' : '#182e4c')
        ctx.fillStyle = skyGrad
        ctx.fillRect(9, 38, cssW - 18, oy - 38)

        ctx.beginPath()
        for (let t = 0; t <= 24; t += 0.1) {
          const p = computeSunPosition(t, latitudeDeg, declinationDeg)
          const x = ox - p.east * R
          const y = oy - p.up * R
          if (t === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.setLineDash([5, 5])
        ctx.strokeStyle = light ? 'rgba(184, 116, 20, 0.5)' : 'rgba(240, 197, 110, 0.45)'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()

        ctx.fillStyle = light ? '#d9cbb4' : '#1b2638'
        ctx.fillRect(9, oy, cssW - 18, 32)
        ctx.strokeStyle = cLine
        ctx.beginPath()
        ctx.moveTo(9, oy)
        ctx.lineTo(cssW - 9, oy)
        ctx.stroke()

        if (!pos.isDaylight) {
          ctx.fillStyle = '#d7e3f4'
          for (const [sx, sy] of [[0.25, 0.5], [0.32, 0.65], [0.55, 0.48], [0.6, 0.7]]) {
            ctx.beginPath()
            ctx.arc(cssW * sx, oy * sy, 1.5, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        const sunX = ox - pos.east * R
        const sunY = oy - pos.up * R
        if (pos.isDaylight) {
          ctx.strokeStyle = light ? 'rgba(217, 138, 22, 0.55)' : 'rgba(255, 209, 102, 0.65)'
          ctx.setLineDash([3, 4])
          ctx.beginPath()
          ctx.moveTo(sunX, sunY)
          ctx.lineTo(ox, oy - 24)
          ctx.stroke()
          ctx.setLineDash([])
        }
        ctx.fillStyle = '#f2b31e'
        ctx.beginPath()
        ctx.arc(sunX, sunY, pos.isDaylight ? 10 : 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = cPanel
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.fillStyle = cText
        ctx.fillRect(ox - 3, oy - 24, 6, 24)
        ctx.beginPath()
        ctx.arc(ox, oy - 28, 4.5, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = cText
        ctx.font = `600 13px ${fontFamily}`
        ctx.textAlign = 'right'
        ctx.fillText('东 E', ox - R - 10, oy - 6)
        ctx.textAlign = 'left'
        ctx.fillText('西 W', ox + R + 10, oy - 6)
        ctx.fillStyle = cMuted
        ctx.font = `12px ${fontFamily}`
        ctx.fillText('小人与立杆在操场中央 · 虚线为今日轨迹', ox + 16, oy - 26)

        const rightX = cssW * 0.66
        ctx.fillStyle = cMuted
        ctx.font = `13px ${fontFamily}`
        ctx.textAlign = 'left'
        ctx.fillText('此刻太阳状态', rightX, 62)
        ctx.fillStyle = cText
        ctx.font = `600 16px ${fontFamily}`
        ctx.fillText(pos.isDaylight ? `${pos.sunDirectionLabel}方天空` : '地平线下（夜晚）', rightX, 90)
        ctx.fillText(pos.isDaylight ? `高度角 ${pos.altitudeDeg.toFixed(1)}°` : '看不到太阳直射光', rightX, 118)

        ctx.font = `600 14px ${fontFamily}`
        ctx.fillStyle = cText
        ctx.textAlign = 'left'
        ctx.fillText('B · 俯看影子罗盘（上北下南、左西右东）', 22, panel2Y + 25)

        drawCompass(104, 282, 44)

        const rows = [
          ['模型时刻', `${formatClock(hour)}（地方太阳时）`],
          ['太阳方位', pos.isDaylight ? `${pos.sunDirectionLabel}方 · 高度角 ${pos.altitudeDeg.toFixed(1)}°` : '在地平线下（夜晚）'],
          ['影子朝向', pos.isDaylight ? `指向${pos.shadowDirectionLabel}方` : '无太阳直射，不画太阳影'],
          ['影长 / 杆高', pos.shadowLengthRatio !== null ? `约 ${pos.shadowLengthRatio.toFixed(2)} 倍（${shadowLengthWord(pos.shadowLengthRatio)}）` : '—'],
        ]
        rows.forEach(([label, value], idx) => {
          const y = 248 + idx * 29
          ctx.textAlign = 'left'
          ctx.fillStyle = cMuted
          ctx.font = `14px ${fontFamily}`
          ctx.fillText(label, 198, y)
          ctx.fillStyle = cText
          ctx.font = `600 16px ${fontFamily}`
          ctx.fillText(value, 292, y)
        })
      } else {
        const panel2Y = 218
        ctx.fillStyle = cPanel
        ctx.fillRect(6, 6, cssW - 12, 204)
        ctx.fillRect(6, panel2Y, cssW - 12, logicalH - panel2Y - 6)
        ctx.strokeStyle = cLine
        ctx.strokeRect(6.5, 6.5, cssW - 13, 203)
        ctx.strokeRect(6.5, panel2Y + 0.5, cssW - 13, logicalH - panel2Y - 7)

        ctx.font = `600 13.5px ${fontFamily}`
        ctx.fillStyle = cText
        ctx.textAlign = 'left'
        ctx.fillText('A · 面朝南看天空（左东右西）', 16, 28)

        const ox = cssW * 0.48
        const oy = 166
        const R = Math.min(96, cssW * 0.25)

        ctx.save()
        ctx.beginPath()
        ctx.rect(7, 38, cssW - 14, oy - 38)
        ctx.clip()
        const skyGrad = ctx.createLinearGradient(0, 38, 0, oy)
        skyGrad.addColorStop(0, light ? '#cfe6fb' : '#10233f')
        skyGrad.addColorStop(1, light ? '#e9f3fc' : '#182e4c')
        ctx.fillStyle = skyGrad
        ctx.fillRect(7, 38, cssW - 14, oy - 38)

        ctx.beginPath()
        for (let t = 0; t <= 24; t += 0.1) {
          const p = computeSunPosition(t, latitudeDeg, declinationDeg)
          const x = ox - p.east * R
          const y = oy - p.up * R
          if (t === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.setLineDash([4, 4])
        ctx.strokeStyle = light ? 'rgba(184, 116, 20, 0.5)' : 'rgba(240, 197, 110, 0.45)'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.setLineDash([])
        ctx.restore()

        ctx.fillStyle = light ? '#d9cbb4' : '#1b2638'
        ctx.fillRect(7, oy, cssW - 14, 44)
        ctx.strokeStyle = cLine
        ctx.beginPath()
        ctx.moveTo(7, oy)
        ctx.lineTo(cssW - 7, oy)
        ctx.stroke()

        const sunX = ox - pos.east * R
        const sunY = oy - pos.up * R
        if (pos.isDaylight) {
          ctx.strokeStyle = light ? 'rgba(217, 138, 22, 0.55)' : 'rgba(255, 209, 102, 0.65)'
          ctx.setLineDash([3, 4])
          ctx.beginPath()
          ctx.moveTo(sunX, sunY)
          ctx.lineTo(ox, oy - 24)
          ctx.stroke()
          ctx.setLineDash([])
        }
        ctx.fillStyle = '#f2b31e'
        ctx.beginPath()
        ctx.arc(sunX, sunY, pos.isDaylight ? 10 : 7, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = cText
        ctx.fillRect(ox - 3, oy - 24, 6, 24)
        ctx.beginPath()
        ctx.arc(ox, oy - 28, 4.5, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = cText
        ctx.font = `600 13px ${fontFamily}`
        ctx.textAlign = 'right'
        ctx.fillText('东 E', ox - R - 8, oy - 6)
        ctx.textAlign = 'left'
        ctx.fillText('西 W', ox + R + 8, oy - 6)
        ctx.textAlign = 'right'
        ctx.font = `600 13px ${fontFamily}`
        ctx.fillStyle = light ? '#8a4e07' : '#f0c56e'
        ctx.fillText(pos.isDaylight ? `高度 ${pos.altitudeDeg.toFixed(0)}°` : '夜晚', cssW - 18, 52)

        ctx.font = `600 13.5px ${fontFamily}`
        ctx.fillStyle = cText
        ctx.textAlign = 'left'
        ctx.fillText('B · 俯看影子（上北下南、左西右东）', 16, panel2Y + 24)

        drawCompass(cssW / 2, panel2Y + 112, 50)

        const rows = [
          ['时刻', `${formatClock(hour)} 地方太阳时`],
          ['太阳', pos.isDaylight ? `${pos.sunDirectionLabel}方 · 高度 ${pos.altitudeDeg.toFixed(1)}°` : '在地平线下（夜晚）'],
          ['影子', pos.isDaylight ? `指向${pos.shadowDirectionLabel}方` : '无太阳直射影'],
          ['影长', pos.shadowLengthRatio !== null ? `约为杆高的 ${pos.shadowLengthRatio.toFixed(2)} 倍` : '—'],
        ]
        rows.forEach(([label, value], idx) => {
          const y = panel2Y + 206 + idx * 26
          ctx.fillStyle = cMuted
          ctx.font = `14px ${fontFamily}`
          ctx.textAlign = 'left'
          ctx.fillText(label, 18, y)
          ctx.fillStyle = cText
          ctx.font = `600 15px ${fontFamily}`
          ctx.fillText(value, 72, y)
        })
      }
    }

    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [hour, latitudeDeg, declinationDeg, theme, compact, logicalH])

  return (
    <canvas
      ref={canvasRef}
      className="sci-sky-canvas"
      style={{ height: `${logicalH}px`, aspectRatio: 'auto' }}
      role="img"
      aria-label={`操场天空与影子示意图，当前模型时间 ${formatClock(hour)}，太阳方位 ${currentPos.sunDirectionLabel}，影子朝向 ${currentPos.shadowDirectionLabel}`}
    />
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
}: DayNightExperimentProps) {
  const [playing, setPlaying] = useState(false)
  const [layout, setLayout] = useState<'split' | 'ground' | 'space'>('split')
  const [enable3d, setEnable3d] = useState(true)
  const [inView3d, setInView3d] = useState(true)
  const [checkState, setCheckState] = useState<{ hour: number; message: string } | null>(null)
  const threeWrapRef = useRef<HTMLDivElement>(null)

  const checkMessage =
    checkState && Math.abs(checkState.hour - hour) < 1e-6 ? checkState.message : null

  const pos = useMemo(() => computeSunPosition(hour, latitudeDeg, declinationDeg), [hour, latitudeDeg, declinationDeg])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      onHourChange((h) => (h + 0.25) % 24)
    }, 250)
    return () => window.clearInterval(timer)
  }, [playing, onHourChange])

  useEffect(() => {
    const el = threeWrapRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver((entries) => {
      const entry = entries[0]
      setInView3d(entry ? entry.isIntersecting : true)
    }, { threshold: 0.05 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [layout, enable3d])

  const stepHour = (delta: number) => {
    setPlaying(false)
    onHourChange((h) => (((h + delta) % 24) + 24) % 24)
  }

  const handleRecord = () => {
    onAddRecord({
      clock: formatClock(hour),
      hour,
      latitudeDeg,
      declinationDeg,
      sunLabel: pos.isDaylight ? `${pos.sunDirectionLabel}方（高度 ${pos.altitudeDeg.toFixed(0)}°）` : '地平线下',
      shadowLabel: pos.isDaylight ? `${pos.shadowDirectionLabel}方` : '—',
      shadowWord: shadowLengthWord(pos.shadowLengthRatio),
    })
  }

  const checkMinShadow = () => {
    const best = findShortestShadowHour(latitudeDeg, declinationDeg)
    const diff = Math.min(Math.abs(hour - best), 24 - Math.abs(hour - best))
    if (diff <= 0.5) {
      onAddRecord({
        clock: formatClock(hour),
        hour,
        latitudeDeg,
        declinationDeg,
        sunLabel: `挑战成功：影子最短附近（${pos.sunDirectionLabel}方）`,
        shadowLabel: `${pos.shadowDirectionLabel}方`,
        shadowWord: '挑战达标',
      })
      onStopChallenge()
    } else {
      const hint =
        hour < best
          ? '太阳还在往高处爬，试试把滑块往正午方向拨大一点。'
          : '太阳已经往西斜了，试试把滑块往回拨小一点。'
      setCheckState({
        hour,
        message: `当前 ${formatClock(hour)} 影长约是杆高的 ${(pos.shadowLengthRatio ?? 0).toFixed(2)} 倍，还不是最短。${hint}`,
      })
    }
  }

  return (
    <div className="sci-lab">
      <div className="sci-lab-toolbar">
        <div className="sci-chip-group" role="group" aria-label="视图布局选择">
          <button type="button" className={layout === 'split' ? 'is-active' : ''} onClick={() => setLayout('split')}>
            并排双视图
          </button>
          <button type="button" className={layout === 'ground' ? 'is-active' : ''} onClick={() => setLayout('ground')}>
            只看操场观测台
          </button>
          <button type="button" className={layout === 'space' ? 'is-active' : ''} onClick={() => setLayout('space')}>
            只看太空地球
          </button>
        </div>
        {layout !== 'ground' && (
          <button
            type="button"
            className={`sci-outline-btn sci-sm-btn ${enable3d ? 'is-active' : ''}`}
            onClick={() => setEnable3d((v) => !v)}
          >
            {enable3d ? '关闭 3D（低配省电）' : '开启 3D 地球'}
          </button>
        )}
      </div>

      {challengeActive && (
        <div className="sci-challenge-bar" role="status">
          <div>
            <strong>线上挑战：找出影子最短的时刻</strong>
            <span>拖动滑块或点 －/＋ 调整时间，找到后点右侧按钮验证（提示：看太阳高度角什么时候最大）。</span>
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

      <div className={`sci-dual-grid sci-dual-grid--${layout}`}>
        {layout !== 'space' && (
          <div className="sci-panel-card sci-ground-card">
            <div className="sci-panel-head">
              <h4>地面视角 · 站在操场抬头看</h4>
              <span className="sci-tag">{pos.isDaylight ? `白昼 · ${pos.sunDirectionLabel}方天空` : '夜晚 · 太阳在地平线下'}</span>
            </div>
            <SkyShadowCanvas hour={hour} latitudeDeg={latitudeDeg} declinationDeg={declinationDeg} theme={theme} />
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
              <h4>太空视角 · 看地球自西向东自转</h4>
              <span className="sci-tag">视角：赤道北侧斜视</span>
            </div>
            <MiniSceneBoundary fallback={<StaticEarthDiagram clock={formatClock(hour)} theme={theme} />}>
              <Suspense fallback={<StaticEarthDiagram clock={formatClock(hour)} theme={theme} />}>
                <LazyEarthScene hour={hour} latitudeDeg={latitudeDeg} inView={inView3d} theme={theme} />
              </Suspense>
            </MiniSceneBoundary>
            <p className="sci-mini-note">拖动画面可换角度看；红点与你的位置一起随地球转，转到向阳面就是白天，背阳面就是黑夜。</p>
          </div>
        )}
      </div>

      <div className="sci-time-console">
        <div className="sci-clock-readout">
          <span className="sci-mono sci-clock-big">{formatClock(hour)}</span>
          <span className="sci-mini-note">地方太阳时（模型把当地太阳最高时刻放在 12:00 附近）</span>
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
        <div className="sci-preset-row">
          {[6, 9, 12, 15, 18].map((t) => (
            <button
              key={t}
              type="button"
              className={`sci-preset-btn ${Math.abs(hour - t) < 0.01 ? 'is-active' : ''}`}
              onClick={() => {
                setPlaying(false)
                onHourChange(t)
              }}
            >
              {formatClock(t)} {t === 6 ? '清晨' : t === 9 ? '上午' : t === 12 ? '正午' : t === 15 ? '下午' : '傍晚'}
            </button>
          ))}
          <button
            type="button"
            className={`sci-outline-btn ${playing ? 'is-active' : ''}`}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? '暂停自转演示' : '播放自转演示'}
          </button>
        </div>
        <p className="sci-mini-note">
          {playing ? '正在加速演示：1 秒 ≈ 1 小时，一天约 24 秒放完。真实地球自转一圈要约 24 小时。' : '提示：时间是加速播放的模型，真实地球每约 24 小时自转一圈，方向为自西向东。'}
        </p>
      </div>

      {advanced && (
        <div className="sci-advanced-box">
          <div className="sci-advanced-badge">12+ 进阶参数 · 控制变量</div>
          <div className="sci-advanced-controls">
            <div>
              <span className="sci-control-label">观测点纬度 φ：</span>
              <div className="sci-chip-group">
                {[
                  { v: 20, label: '20°N 低纬（北回归线以南附近）' },
                  { v: 40, label: '40°N 中纬（北京附近）' },
                  { v: 60, label: '60°N 高纬' },
                ].map((item) => (
                  <button
                    key={item.v}
                    type="button"
                    className={latitudeDeg === item.v ? 'is-active' : ''}
                    onClick={() => onLatitudeChange(item.v)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="sci-control-label">太阳赤纬 δ（季节）：</span>
              <div className="sci-chip-group">
                {[
                  { v: -23.5, label: '冬至附近 δ ≈ −23.5°' },
                  { v: 0, label: '春秋分附近 δ ≈ 0°' },
                  { v: 23.5, label: '夏至附近 δ ≈ +23.5°' },
                ].map((item) => (
                  <button
                    key={item.v}
                    type="button"
                    className={declinationDeg === item.v ? 'is-active' : ''}
                    onClick={() => onDeclinationChange(item.v)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="sci-model-notice">
        <strong>模型说明（请和孩子一起读一遍）：</strong>
        本实验用地方太阳时简化模型（按太阳高度判定昼夜，忽略经度时差与均时差细节）；天空弧线按太阳方向正交投影画出，3D 地球大小、立杆与光线为示意比例，非真实天体尺寸。面南看天空是左东右西，俯视地图是上北下南左西右东，两幅图方向标注不同是因为「站的位置与朝向不同」。夜晚也会有灯光形成的影子，本表只统计太阳直射形成的影子。
      </div>

      <div className="sci-records-box">
        <div className="sci-records-head">
          <div>
            <h4>我的观测记录表（存在本机）</h4>
            <p className="sci-mini-note">拨到你想研究的时刻点「记录这次观测」，最多保留最新 12 条。多记几个时刻就能找规律。</p>
          </div>
          <button type="button" className="sci-btn-accent" onClick={handleRecord}>
            记录这次观测
          </button>
        </div>
        {records.length === 0 ? (
          <p className="sci-empty-hint">还没有记录。建议先记 09:00、12:00、15:00 三条，比比影子方向与长短！</p>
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
        {records.length > 0 && (
          <div className="sci-records-actions">
            <button type="button" className="sci-link-btn" onClick={onClearRecords}>
              清空观测记录
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
