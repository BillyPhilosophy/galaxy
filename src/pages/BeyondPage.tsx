import { Link, useNavigate } from 'react-router'
import { STAR_SYSTEMS } from '../data/systems'
import { CrosshairMark } from '../components/hud/HudPanel'
import { useEscapeLayer } from '../utils/escape'

export default function BeyondPage() {
  const navigate = useNavigate()
  useEscapeLayer(true, () => navigate('/'))

  return (
    <div className="beyond-page">
      <div className="beyond-stars" aria-hidden="true" />
      <div className="beyond-container">
        <header className="beyond-top">
          <Link to="/" className="scale-back">
            ← 返回首页
          </Link>
          <Link to="/story/scale" className="btn-text beyond-scale-link">
            尺度阶梯 ↗
          </Link>
        </header>

        <div className="beyond-head">
          <div className="hud-tag mono">
            <CrosshairMark />
            BEYOND THE SUN
          </div>
          <h1 className="beyond-title">太阳之外</h1>
          <p className="beyond-desc">
            从离太阳最近的比邻星，到光度百万倍于太阳的蓝特超巨星——7 个 3D 恒星系统与混沌引力实验，观察恒星世界截然不同的尺度与命运。
          </p>
        </div>

        <div className="beyond-grid">
          {STAR_SYSTEMS.map((s, i) => (
            <Link key={s.id} to={`/system/${s.id}`} className="beyond-card panel">
              <div className="beyond-card-top">
                <span className="beyond-card-num mono">{String(i + 1).padStart(2, '0')}</span>
                <span className="beyond-dot" style={{ background: s.color }} />
                <span className="beyond-card-type">{s.starType}</span>
              </div>
              <div className="beyond-card-title-row">
                <span className="beyond-zh">{s.name}</span>
                <span className="beyond-card-arrow">→</span>
              </div>
              <div className="beyond-en mono">{s.nameEn}</div>
              <div className="beyond-meta mono">距地球 · {s.distance}</div>
            </Link>
          ))}
          <div className="beyond-card panel beyond-card--disabled" aria-disabled="true">
            <div className="beyond-card-top">
              <span className="beyond-card-num mono">08</span>
              <span className="beyond-dot beyond-dot--dim" />
              <span className="beyond-card-type">深空信号解析中</span>
            </div>
            <div className="beyond-card-title-row">
              <span className="beyond-zh">未命名恒星信号</span>
            </div>
            <div className="beyond-en mono">SIGNAL DECODING</div>
            <div className="beyond-meta">新观测目标整理中，暂未开放</div>
          </div>
        </div>
      </div>
    </div>
  )
}
