import { useId } from 'react'
import type { ScienceTheme } from '../../../data/science'
import { computeSunPosition, formatClock } from './solarPosition'

interface SkyShadowDiagramProps {
  hour: number
  latitudeDeg: number
  declinationDeg: number
  theme: ScienceTheme
  compact: boolean
}

function buildPathPoints(latitudeDeg: number, declinationDeg: number, ox: number, oy: number, r: number): string {
  const pts: string[] = []
  for (let t = 0; t <= 24; t += 0.25) {
    const p = computeSunPosition(t, latitudeDeg, declinationDeg)
    if (p.up >= -0.005) {
      pts.push(`${t === 0 || pts.length === 0 ? 'M' : 'L'}${(ox - p.east * r).toFixed(1)},${(oy - p.up * r).toFixed(1)}`)
    }
  }
  return pts.join(' ')
}

export default function SkyShadowDiagram({
  hour,
  latitudeDeg,
  declinationDeg,
  theme,
  compact,
}: SkyShadowDiagramProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '')
  const light = theme === 'picturebook'
  const pos = computeSunPosition(hour, latitudeDeg, declinationDeg)

  const c = {
    bg: light ? '#f8f4ea' : '#0c1524',
    card: light ? '#fffdf8' : '#111d30',
    line: light ? '#cbd7e2' : '#28405e',
    text: light ? '#1d3146' : '#eaf0f8',
    muted: light ? '#4f657b' : '#a7b9ce',
    gold: light ? '#b56f0d' : '#f3c46b',
    sun: '#f8bd36',
    shadow: light ? '#2f6296' : '#8fc2ff',
    skyTop: light ? '#bcdcf8' : '#0f2342',
    skyBottom: light ? '#eef6ff' : '#1f3d63',
    ground: light ? '#d8c9ad' : '#1c2a3e',
  }

  if (compact) {
    const ox = 90
    const oy = 86
    const r = 56
    const sx = ox - pos.east * r
    const sy = oy - pos.up * r
    const cx = 90
    const cy = 188
    const cr = 34
    const hLen = Math.hypot(pos.east, pos.north) || 1
    const ux = pos.east / hLen
    const uy = pos.north / hLen
    const shLen = pos.isDaylight ? Math.max(17, Math.min(pos.shadowLengthRatio ?? 1, 3.4) / 3.4 * (cr - 6)) : 0
    const shX = cx - ux * shLen
    const shY = cy + uy * shLen
    const angle = (Math.atan2(shY - cy, shX - cx) * 180) / Math.PI

    return (
      <svg viewBox="0 0 180 262" className="sci-diagram-svg" role="img" aria-label={`操场天空与影子示意图，${formatClock(hour)}`}>
        <defs>
          <linearGradient id={`sky-c-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.skyTop} />
            <stop offset="100%" stopColor={c.skyBottom} />
          </linearGradient>
          <radialGradient id={`sun-g-${rawId}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={c.sun} stopOpacity="0.55" />
            <stop offset="100%" stopColor={c.sun} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="3" y="3" width="174" height="108" rx="10" fill={`url(#sky-c-${rawId})`} stroke={c.line} />
        <path
          d={buildPathPoints(latitudeDeg, declinationDeg, ox, oy, r)}
          fill="none"
          stroke={c.gold}
          strokeWidth="1.8"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <rect x="4" y={oy} width="172" height="24" fill={c.ground} />
        <line x1="4" y1={oy} x2="176" y2={oy} stroke={c.gold} strokeOpacity="0.45" strokeWidth="1.3" />

        <text x="11" y="21" fill={c.text} fontSize="12" fontWeight="700">地面看天</text>
        <text x="169" y="21" textAnchor="end" fill={c.gold} fontSize="11.5" fontWeight="700">
          {pos.isDaylight ? `高 ${pos.altitudeDeg.toFixed(0)}°` : '夜晚'}
        </text>

        {pos.isDaylight && (
          <>
            <line x1={sx} y1={sy} x2={ox} y2={oy - 16} stroke={c.sun} strokeWidth="1.4" strokeDasharray="3 3" opacity="0.75" />
            <circle cx={sx} cy={sy} r="18" fill={`url(#sun-g-${rawId})`} />
          </>
        )}
        <circle cx={sx} cy={sy} r={pos.isDaylight ? 7.5 : 5} fill={c.sun} stroke={c.card} strokeWidth="1.5" />
        <rect x={ox - 1.8} y={oy - 16} width="3.6" height="16" rx="1" fill={c.text} />

        <text x="12" y="80" fill={c.text} fontSize="12.5" fontWeight="700">东</text>
        <text x="168" y="80" textAnchor="end" fill={c.text} fontSize="12.5" fontWeight="700">西</text>

        <rect x="3" y="119" width="174" height="140" rx="10" fill={c.card} stroke={c.line} />
        <circle cx={cx} cy={cy} r={cr} fill={light ? '#f6f1e6' : '#0b1524'} stroke={c.line} strokeWidth="1.5" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30 * Math.PI) / 180
          const inner = i % 3 === 0 ? cr - 6 : cr - 3
          return (
            <line
              key={i}
              x1={cx + Math.sin(a) * inner}
              y1={cy - Math.cos(a) * inner}
              x2={cx + Math.sin(a) * cr}
              y2={cy - Math.cos(a) * cr}
              stroke={c.muted}
              strokeWidth={i % 3 === 0 ? 1.5 : 1}
            />
          )
        })}
        <text x={cx} y={cy - cr - 9} textAnchor="middle" fill={c.gold} fontSize="12.5" fontWeight="700">北</text>
        <text x={cx} y={cy + cr + 18} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">南</text>
        <text x={cx - cr - 13} y={cy + 4} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">西</text>
        <text x={cx + cr + 13} y={cy + 4} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">东</text>

        {pos.isDaylight && (
          <>
            <line x1={cx + ux * (cr - 3)} y1={cy - uy * (cr - 3)} x2={cx + ux * (cr - 13)} y2={cy - uy * (cr - 13)} stroke={c.sun} strokeWidth="3" strokeLinecap="round" />
            <circle cx={cx + ux * (cr - 3)} cy={cy - uy * (cr - 3)} r="5" fill={c.sun} stroke={c.card} strokeWidth="1.4" />
            <line x1={cx} y1={cy} x2={shX} y2={shY} stroke={c.shadow} strokeWidth="6" strokeLinecap="round" />
            <g transform={`translate(${shX}, ${shY}) rotate(${angle})`}>
              <polygon points="4,0 -7,-6 -7,6" fill={c.shadow} />
            </g>
          </>
        )}
        <circle cx={cx} cy={cy} r="3.5" fill={c.text} />
      </svg>
    )
  }

  const ox = 174
  const oy = 244
  const r = 106
  const sx = ox - pos.east * r
  const sy = oy - pos.up * r
  const cx = 452
  const cy = 140
  const cr = 62
  const hLen = Math.hypot(pos.east, pos.north) || 1
  const ux = pos.east / hLen
  const uy = pos.north / hLen
  const shLen = pos.isDaylight ? Math.max(24, Math.min(pos.shadowLengthRatio ?? 1, 3.6) / 3.6 * (cr - 8)) : 0
  const shX = cx - ux * shLen
  const shY = cy + uy * shLen
  const angle = (Math.atan2(shY - cy, shX - cx) * 180) / Math.PI
  const hourTicks = [7, 9, 12, 15, 17].map((t) => computeSunPosition(t, latitudeDeg, declinationDeg))

  return (
    <svg viewBox="0 0 560 304" className="sci-diagram-svg" role="img" aria-label={`操场天空与影子示意图，${formatClock(hour)}，太阳在${pos.sunDirectionLabel}方，影子朝${pos.shadowDirectionLabel}方`}>
      <defs>
        <linearGradient id={`sky-w-${rawId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.skyTop} />
          <stop offset="100%" stopColor={c.skyBottom} />
        </linearGradient>
        <radialGradient id={`sun-w-${rawId}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.sun} stopOpacity="0.5" />
          <stop offset="100%" stopColor={c.sun} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="8" y="8" width="334" height="288" rx="14" fill={`url(#sky-w-${rawId})`} stroke={c.line} strokeWidth="1.3" />
      <path d={buildPathPoints(latitudeDeg, declinationDeg, ox, oy, r)} fill="none" stroke={c.gold} strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" opacity="0.85" />
      {hourTicks.map((p, idx) => (
        p.up > 0.01 ? (
          <circle
            key={idx}
            cx={ox - p.east * r}
            cy={oy - p.up * r}
            r="2.6"
            fill={c.gold}
          />
        ) : null
      ))}

      <rect x="9" y={oy} width="332" height="51" rx="0" fill={c.ground} />
      <line x1="9" y1={oy} x2="341" y2={oy} stroke={c.gold} strokeOpacity="0.5" strokeWidth="1.4" />

      <rect x="18" y="17" width="124" height="25" rx="12.5" fill={c.card} fillOpacity="0.88" />
      <text x="80" y="34" textAnchor="middle" fill={c.text} fontSize="12" fontWeight="600">面朝南看天空</text>
      <rect x="252" y="17" width="80" height="25" rx="12.5" fill={c.card} fillOpacity="0.88" />
      <text x="292" y="34" textAnchor="middle" fill={c.gold} fontSize="12" fontWeight="600">左东右西</text>

      {!pos.isDaylight && (
        <g fill={light ? '#7b95b0' : '#d8e6f8'}>
          {[[56, 66], [98, 56], [248, 64], [302, 84], [226, 92], [132, 88], [46, 122]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 1.8 : 1.2} />
          ))}
        </g>
      )}

      {pos.isDaylight && (
        <>
          <line x1={sx} y1={sy} x2={ox} y2={oy - 28} stroke={c.sun} strokeWidth="1.6" strokeDasharray="4 4" opacity="0.7" />
          <circle cx={sx} cy={sy} r="30" fill={`url(#sun-w-${rawId})`} />
        </>
      )}
      <circle cx={sx} cy={sy} r={pos.isDaylight ? 11 : 7} fill={c.sun} stroke={c.card} strokeWidth="2" />

      <g>
        <rect x={ox - 2.2} y={oy - 28} width="4.4" height="28" rx="1.5" fill={c.text} />
        {[6, 13, 20].map((dy) => (
          <line key={dy} x1={ox - 6} y1={oy - dy} x2={ox + 6} y2={oy - dy} stroke={c.gold} strokeWidth="1.3" />
        ))}
        <circle cx={ox + 14} cy={oy - 12} r="5" fill={c.text} opacity="0.8" />
        <path d={`M${ox + 10},${oy} L${ox + 18},${oy} L${ox + 16},${oy - 8} L${ox + 12},${oy - 8} Z`} fill={c.text} opacity="0.8" />
      </g>

      <text x="24" y="265" fill={c.text} fontSize="12.5" fontWeight="700">东 E</text>
      <text x="326" y="265" textAnchor="end" fill={c.text} fontSize="12.5" fontWeight="700">西 W</text>
      <text x={ox} y="265" textAnchor="middle" fill={c.text} fontSize="12" fontWeight="600">
        立杆测量点（刻度为杆高标记）
      </text>
      <text x={ox} y="286" textAnchor="middle" fill={c.muted} fontSize="11.5">
        {pos.isDaylight ? `太阳在${pos.sunDirectionLabel}方天空 · 金色虚线为今日轨迹` : '夜晚：太阳在地平线下 · 白天轨迹为参考虚线'}
      </text>

      <rect x="352" y="8" width="200" height="288" rx="14" fill={c.card} stroke={c.line} strokeWidth="1.3" />
      <text x={cx} y="29" textAnchor="middle" fill={c.text} fontSize="13" fontWeight="600">俯看影子罗盘</text>
      <text x={cx} y="45" textAnchor="middle" fill={c.muted} fontSize="10.5">上北下南 · 左西右东</text>

      <circle cx={cx} cy={cy} r={cr} fill={light ? '#f6f1e6' : '#0b1524'} stroke={c.line} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={cr - 7} fill="none" stroke={c.line} strokeDasharray="2 4" strokeWidth="1" />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i * 15 * Math.PI) / 180
        const inner = i % 6 === 0 ? cr - 9 : i % 2 === 0 ? cr - 6 : cr - 4
        return (
          <line
            key={i}
            x1={cx + Math.sin(a) * inner}
            y1={cy - Math.cos(a) * inner}
            x2={cx + Math.sin(a) * cr}
            y2={cy - Math.cos(a) * cr}
            stroke={i % 6 === 0 ? c.gold : c.muted}
            strokeOpacity={i % 6 === 0 ? 0.8 : 0.45}
            strokeWidth={i % 6 === 0 ? 1.6 : 1}
          />
        )
      })}

      <text x={cx} y={cy - cr - 8} textAnchor="middle" fill={c.gold} fontSize="13" fontWeight="700">北</text>
      <text x={cx} y={cy + cr + 18} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">南</text>
      <text x={cx - cr - 14} y={cy + 4} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">西</text>
      <text x={cx + cr + 14} y={cy + 4} textAnchor="middle" fill={c.muted} fontSize="12" fontWeight="600">东</text>

      {pos.isDaylight && (
        <>
          <line x1={cx + ux * (cr - 4)} y1={cy - uy * (cr - 4)} x2={cx + ux * (cr - 18)} y2={cy - uy * (cr - 18)} stroke={c.sun} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={cx + ux * (cr - 4)} cy={cy - uy * (cr - 4)} r="6.5" fill={c.sun} stroke={c.card} strokeWidth="1.8" />
          <line x1={cx} y1={cy} x2={shX} y2={shY} stroke={c.shadow} strokeWidth="8" strokeLinecap="round" />
          <g transform={`translate(${shX}, ${shY}) rotate(${angle})`}>
            <polygon points="5,0 -8,-7.5 -8,7.5" fill={c.shadow} />
          </g>
        </>
      )}
      <circle cx={cx} cy={cy} r="4" fill={c.text} />

      <rect x="362" y="232" width="180" height="54" rx="10" fill={light ? '#f4ecda' : '#0c1728'} stroke={c.line} />
      <text x="452" y="253" textAnchor="middle" fill={pos.isDaylight ? c.shadow : c.muted} fontSize="13.5" fontWeight="700">
        {pos.isDaylight ? `影子朝${pos.shadowDirectionLabel}方` : '夜晚无太阳直射影'}
      </text>
      <text x="452" y="275" textAnchor="middle" fill={c.text} fontSize="12.5" fontWeight="600">
        {pos.shadowLengthRatio !== null ? `影长约为杆高的 ${pos.shadowLengthRatio.toFixed(2)} 倍` : '高度角低于地平线'}
      </text>
    </svg>
  )
}
