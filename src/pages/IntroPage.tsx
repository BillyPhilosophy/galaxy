import { Link } from 'react-router'

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5)

export default function IntroPage() {
  return (
    <div className="app intro-page">
      <div className="intro">
        <div className="intro-veil" aria-hidden="true" />

        <header className="intro-topbar">
          <Link to="/" className="intro-brand">
            <span className="intro-brand-dot" />
            太阳系探索
          </Link>
          <nav className="intro-nav" aria-label="主导航">
            <Link to="/beyond">太阳之外</Link>
            <Link to="/lab">实验室</Link>
            <Link to="/story">叙事</Link>
          </nav>
        </header>

        <div className="intro-instrument" aria-hidden="true">
          <svg viewBox="0 0 800 800" className="intro-orbit-svg">
            <defs>
              <radialGradient id="intro-sun-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#F0C784" stopOpacity="0.95" />
                <stop offset="18%" stopColor="#E2B36A" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#E2B36A" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#E2B36A" stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d="M60 400h680M400 60v680" className="intro-cross-line" />
            <circle cx="400" cy="400" r="350" className="intro-orbit-stroke" />
            <circle cx="400" cy="400" r="342" className="intro-orbit-stroke intro-orbit-faint" />
            <g className="intro-ticks">
              {TICKS.map((deg) => (
                <line
                  key={deg}
                  x1="400"
                  y1={deg % 45 === 0 ? 42 : 50}
                  x2="400"
                  y2={deg % 45 === 0 ? 56 : 58}
                  transform={`rotate(${deg} 400 400)`}
                />
              ))}
            </g>
            <text x="400" y="30" textAnchor="middle" className="intro-svg-label">
              000°
            </text>
            <text x="776" y="404" textAnchor="middle" className="intro-svg-label">
              090°
            </text>
            <text x="400" y="784" textAnchor="middle" className="intro-svg-label">
              180°
            </text>
            <text x="26" y="404" textAnchor="middle" className="intro-svg-label">
              270°
            </text>

            <circle cx="400" cy="400" r="300" className="intro-orbit-stroke" />
            <circle cx="400" cy="400" r="238" className="intro-orbit-stroke" />
            <circle cx="400" cy="400" r="184" className="intro-orbit-stroke" />
            <circle cx="400" cy="400" r="136" className="intro-orbit-stroke" />

            <g className="intro-rotor intro-rotor--a">
              <circle cx="400" cy="100" r="5" className="intro-planet-dot intro-planet-dot--blue" />
              <circle cx="400" cy="100" r="12" className="intro-orbit-stroke intro-orbit-faint" />
            </g>
            <g className="intro-rotor intro-rotor--b">
              <circle cx="400" cy="162" r="3.5" className="intro-planet-dot" />
            </g>
            <g className="intro-rotor intro-rotor--c">
              <circle cx="400" cy="216" r="4.5" className="intro-planet-dot intro-planet-dot--ice" />
            </g>
            <g className="intro-rotor intro-rotor--d">
              <circle cx="400" cy="262" r="3" className="intro-planet-dot" />
            </g>

            <circle cx="400" cy="400" r="92" fill="url(#intro-sun-glow)" />
            <circle cx="400" cy="400" r="18" className="intro-sun-core" />
          </svg>
          <div className="intro-instrument-tag mono">HELIOCENTRIC INSTRUMENT · 1:10⁶</div>
        </div>

        <div className="intro-editorial">
          <div className="intro-kicker">SOLAR SYSTEM EXPLORER</div>
          <h1 className="intro-title">太阳系探索</h1>
          <p className="intro-desc">
            拖拽旋转视角，滚动缩放距离。从八大行星出发，
            <br className="intro-br" />
            也可以越过太阳，探访系外恒星与星系的未来。
          </p>
          <div className="intro-actions">
            <Link to="/solar" className="btn btn-primary intro-main-btn">
              进入太阳系 →
            </Link>
            <div className="intro-sub-grid">
              <Link
                to="/beyond"
                className="btn btn-secondary intro-sub-btn"
                aria-label="太阳之外 · 系外恒星世界"
                title="太阳之外 · 系外恒星世界"
              >
                <span className="intro-sub-title">太阳之外 ↗</span>
                <small className="intro-sub-note">系外恒星世界</small>
              </Link>
              <Link to="/lab" className="btn btn-secondary intro-sub-btn">
                <span className="intro-sub-title">宇宙实验室 ↗</span>
                <small className="intro-sub-note">星系引力推演</small>
              </Link>
              <Link to="/story" className="btn btn-secondary intro-sub-btn">
                <span className="intro-sub-title">宇宙叙事 ↗</span>
                <small className="intro-sub-note">恒星生命时间线</small>
              </Link>
              <Link
                to="/science"
                className="btn btn-secondary intro-sub-btn"
                aria-label="科普专栏 · 给孩子的宇宙课"
                title="科普专栏 · 给孩子的宇宙课"
              >
                <span className="intro-sub-title">科普专栏 ↗</span>
                <small className="intro-sub-note">给孩子的宇宙课</small>
              </Link>
            </div>
            <Link
              to="/earth"
              className="intro-earth-btn"
              aria-label="地球家园 · 火山喷发实时三维探索"
              title="地球家园 · 火山喷发实时三维探索"
            >
              <span className="intro-earth-btn-text">
                <span className="intro-earth-btn-title">地球家园 ↗</span>
                <small className="intro-earth-btn-note">火山喷发 · 实时 3D 行星奇观</small>
              </span>
              <span className="intro-earth-btn-arrow" aria-hidden="true">
                →
              </span>
            </Link>
          </div>
          <div className="intro-meta">
            8 大行星 + 1 矮行星 · 真实轨道周期比例 · 程序化生成贴图
          </div>
        </div>

        <div className="intro-beian">
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noreferrer"
            className="intro-beian-link"
          >
            豫ICP备2025115223号-2
          </a>
        </div>
      </div>
    </div>
  )
}
