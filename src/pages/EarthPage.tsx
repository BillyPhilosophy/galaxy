import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { CameraPresetKey, PhaseKey, VolcanoEngine } from '../components/earth/volcano/VolcanoEngine'
import { useEscapeLayer } from '../utils/escape'

const VolcanoExperience = lazy(() => import('../components/earth/volcano/VolcanoExperience'))

const PHASE_STEPS: { key: PhaseKey; label: string; sub: string }[] = [
  { key: 'calm', label: '平静蒸汽', sub: 'CALM' },
  { key: 'buildup', label: '蓄力震动', sub: 'PRESSURIZE' },
  { key: 'pulse', label: '主喷发', sub: 'ERUPTION' },
  { key: 'surge', label: '持续翻涌', sub: 'SUSTAINED' },
  { key: 'decay', label: '回落', sub: 'DECAY' },
]

const CAMERA_PRESETS: { key: CameraPresetKey; label: string }[] = [
  { key: 'wide', label: '远景全景' },
  { key: 'crater', label: '火山口近景' },
  { key: 'flank', label: '山腰碎屑流' },
  { key: 'skyward', label: '仰视烟柱' },
]

type DrawerKind = 'projects' | 'science' | null

export default function EarthPage() {
  const navigate = useNavigate()
  const [engine, setEngine] = useState<VolcanoEngine | null>(null)
  const [phase, setPhase] = useState<PhaseKey>('buildup')
  const [cinematic, setCinematic] = useState(true)
  const [drawer, setDrawer] = useState<DrawerKind>(null)
  const [guiOpen, setGuiOpen] = useState(false)
  const [hudHidden, setHudHidden] = useState(false)
  const [cameraActive, setCameraActive] = useState<string>('')

  const guiHostRef = useRef<HTMLDivElement>(null)
  const fpsRef = useRef<HTMLSpanElement>(null)
  const callsRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!guiOpen || !engine || !guiHostRef.current) return
    const host = guiHostRef.current
    let cancelled = false
    void engine.attachGui(host).then(() => {
      if (cancelled) engine.detachGui()
    })
    return () => {
      cancelled = true
      engine.detachGui()
    }
  }, [engine, guiOpen])

  useEscapeLayer(true, () => {
    if (drawer) {
      setDrawer(null)
      return
    }
    if (guiOpen) {
      setGuiOpen(false)
      return
    }
    if (hudHidden) {
      setHudHidden(false)
      return
    }
    navigate('/')
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === 'g' || e.key === 'G') setGuiOpen((v) => !v)
      else if (e.key === 'h' || e.key === 'H') setHudHidden((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleStats = useCallback((s: { fps: number; drawCalls: number; triangles: number }) => {
    if (fpsRef.current) fpsRef.current.textContent = `${s.fps}`
    if (callsRef.current) callsRef.current.textContent = `${s.drawCalls}`
  }, [])

  const handleEngine = useCallback((e: VolcanoEngine | null) => {
    setEngine(e)
  }, [])

  const handlePhaseChange = useCallback((p: PhaseKey) => {
    setPhase(p)
  }, [])

  const handleCinematicChange = useCallback((c: boolean) => {
    setCinematic(c)
  }, [])

  const onSeekPhase = (key: PhaseKey) => {
    engine?.seekPhase(key)
    setPhase(key)
  }

  const onPreset = (key: CameraPresetKey) => {
    engine?.setCameraPreset(key)
    setCameraActive(key)
    setCinematic(false)
  }

  const onToggleCinematic = () => {
    if (!engine) return
    const next = !cinematic
    engine.setCinematic(next)
    setCinematic(next)
    if (next) setCameraActive('')
  }

  return (
    <div className={`earth-shell ${hudHidden ? 'earth-shell--clean' : ''}`}>
      <div className="earth-stage">
        <Suspense
          fallback={
            <div className="earth-loading" role="status">
              <div className="earth-loading-ring" aria-hidden="true" />
              <div>正在初始化火山地形、噪声场与体积渲染管线…</div>
            </div>
          }
        >
          <VolcanoExperience
            onEngine={handleEngine}
            onPhaseChange={handlePhaseChange}
            onStats={handleStats}
            onCinematicChange={handleCinematicChange}
          />
        </Suspense>
      </div>

      <header className="earth-topbar">
        <div className="earth-topbar-left">
          <Link to="/" className="earth-back" aria-label="返回首页">
            ← 首页
          </Link>
          <div className="earth-brand">
            <span className="earth-brand-name">地球家园</span>
            <span className="earth-brand-sub mono">EARTH HOME · PLANETARY FORCES</span>
          </div>
        </div>
        <nav className="earth-topbar-actions" aria-label="地球家园控制">
          <button
            type="button"
            className={`earth-chip ${drawer === 'projects' ? 'is-active' : ''}`}
            onClick={() => setDrawer(drawer === 'projects' ? null : 'projects')}
          >
            探索项目
          </button>
          <button
            type="button"
            className={`earth-chip ${drawer === 'science' ? 'is-active' : ''}`}
            onClick={() => setDrawer(drawer === 'science' ? null : 'science')}
          >
            科学解读
          </button>
          <button
            type="button"
            className={`earth-chip ${cinematic ? 'is-active' : ''}`}
            onClick={onToggleCinematic}
            title="按键 C 切换自动电影运镜 / 自由环绕（拖拽画面也可切换）"
          >
            {cinematic ? '电影运镜中' : '自由环绕'} <kbd>C</kbd>
          </button>
          <button
            type="button"
            className={`earth-chip ${guiOpen ? 'is-active' : ''}`}
            onClick={() => setGuiOpen((v) => !v)}
            title="打开 lil-gui 调试面板（按键 G）"
          >
            参数面板 <kbd>G</kbd>
          </button>
          <button
            type="button"
            className="earth-chip earth-chip--quiet"
            onClick={() => setHudHidden(true)}
            title="隐藏全部界面（按键 H 或 Esc 恢复）"
          >
            纯净画面 <kbd>H</kbd>
          </button>
        </nav>
      </header>

      {hudHidden && (
        <button type="button" className="earth-restore-hud" onClick={() => setHudHidden(false)}>
          显示界面 (H)
        </button>
      )}

      <div className="earth-stats mono" aria-live="off">
        <span><b ref={fpsRef}>--</b> FPS</span>
        <span><b ref={callsRef}>--</b> draw calls</span>
      </div>

      <div className="earth-scale-note mono">程序化物理与体积重建 · 示意比例，非真实大小/距离</div>

      <div className="earth-dock">
        <div className="earth-dock-title">
          <div className="earth-kicker mono">PROJECT 01 · 地球内部能量 · 成层火山</div>
          <h1>火山喷发</h1>
          <p>
            地幔与地壳岩浆房中的熔融岩体因挥发分减压膨胀而喷发；灰烬烟柱靠浮力上升并随风剪切，碎屑流沿山坡高速奔涌，烟柱内电荷分离触发放电。
          </p>
        </div>

        <div className="earth-phase-strip" role="group" aria-label="喷发节奏阶段（点击跳转）">
          {PHASE_STEPS.map((s, i) => (
            <button
              key={s.key}
              type="button"
              className={`earth-phase ${phase === s.key ? 'is-current' : ''}`}
              onClick={() => onSeekPhase(s.key)}
            >
              <span className="earth-phase-idx mono">0{i + 1}</span>
              <span className="earth-phase-label">{s.label}</span>
            </button>
          ))}
        </div>

        <div className="earth-dock-controls">
          <div className="earth-cam-presets" role="group" aria-label="相机预设视角">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                className={`earth-preset ${cameraActive === p.key && !cinematic ? 'is-active' : ''}`}
                onClick={() => onPreset(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="earth-triggers">
            <button type="button" className="earth-fire-btn earth-fire-btn--primary" onClick={() => engine?.triggerPulse()}>
              触发主喷发 <kbd>Space</kbd>
            </button>
            <button type="button" className="earth-fire-btn" onClick={() => engine?.triggerLightning(3)}>
              触发闪电 <kbd>L</kbd>
            </button>
          </div>
        </div>
      </div>

      <div className={`earth-gui-slot ${guiOpen ? 'is-open' : ''}`} ref={guiHostRef} />

      {drawer && (
        <aside className={`earth-drawer earth-drawer--${drawer}`} aria-label={drawer === 'projects' ? '地球家园探索项目' : '火山喷发科学解读'}>
          <div className="earth-drawer-head">
            <div>
              <div className="earth-kicker mono">{drawer === 'projects' ? 'EARTH EXPLORATION' : 'SCIENCE NOTES'}</div>
              <h2>{drawer === 'projects' ? '地球家园 · 探索项目' : '看见火山背后的物理'}</h2>
            </div>
            <button type="button" className="earth-drawer-close" onClick={() => setDrawer(null)} aria-label="关闭面板">
              ✕
            </button>
          </div>

          {drawer === 'projects' ? (
            <div className="earth-drawer-body">
              <p className="earth-drawer-lead">
                从深时与行星尺度重新认识我们唯一的家园：地球的内部能量、磁场护盾与大气海洋如何共同塑造宜居世界。
              </p>
              <div className="earth-project-list">
                <button
                  type="button"
                  className="earth-project-card is-live"
                  onClick={() => {
                    setDrawer(null)
                    onPreset('wide')
                  }}
                >
                  <span className="earth-project-num mono">01 · 已上线</span>
                  <strong>火山喷发 · 内部能量释放</strong>
                  <span>实时体积烟柱、岩浆黑体辐射、GPU 火山弹与火山闪电。</span>
                  <em>正在探索 →</em>
                </button>
                <div className="earth-project-card is-wip" aria-disabled="true">
                  <span className="earth-project-num mono">02 · 规划中</span>
                  <strong>极光与地磁暴</strong>
                  <span>太阳风带电粒子沿地球磁场沉降，激发氧氮原子发光。</span>
                </div>
                <div className="earth-project-card is-wip" aria-disabled="true">
                  <span className="earth-project-num mono">03 · 规划中</span>
                  <strong>台风与洋流</strong>
                  <span>科里奥利效应塑造旋转风暴，海气热量交换驱动环流。</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="earth-drawer-body">
              <div className="earth-fact">
                <h3>岩浆为什么是暗壳亮缝？</h3>
                <p>
                  岩浆出露后表面迅速冷却结成暗色玄武岩壳，内部仍在流动的熔岩把壳层撑裂，裂缝中露出约 1100–2000K 的炽热熔体。颜色越偏黄白温度越高（黑体辐射），画面仅让高于 Bloom 阈值的亮缝与火星发光。
                </p>
              </div>
              <div className="earth-fact">
                <h3>烟柱为何底部橙红、上部深灰？</h3>
                <p>
                  底部烟柱被火山口岩浆点光源以 1/d² 衰减照亮；向上升腾的火山灰反照率很低（约 0.12–0.2），吸收大部分月光，只有受光薄边呈现银色轮廓，内部阴影来自多步二次光路追踪。
                </p>
              </div>
              <div className="earth-fact">
                <h3>火山闪电与碎屑流</h3>
                <p>
                  火山闪电主要来自烟柱内火山灰颗粒与冰晶碰撞、破碎造成的电荷分离（摩擦起电与碎裂起电），在中上部烟柱内密集放电。火山碎屑流是高温气体与岩石碎屑组成的重力流，贴坡向下翻涌而非缓慢流淌。
                </p>
              </div>
              <div className="earth-fact earth-fact--warn">
                <h3>真实火山观测安全提示</h3>
                <p>本页面为艺术化实时物理模拟（示意比例）。现实中的活火山受气象与地质部门严格警戒管理，切勿进入划定的禁区，严禁在无任何防护时靠近火山灰云或火山碎屑流路径。</p>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  )
}
