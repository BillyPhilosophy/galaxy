import { useCallback, useEffect, useRef, useState } from 'react'
import SceneCanvas from '../../SceneCanvas'
import ChapterShell from '../../story/ChapterShell'
import GalaxyCollisionScene from './GalaxyCollisionScene'
import type { CollisionViewMode } from './GalaxyCollisionScene'
import LabBench from './LabBench'
import type { BenchState } from './LabBench'
import PredictionMachine from './PredictionMachine'
import StarLab from './StarLab'
import GuideG from './GuideG'
import BadgeTray from './BadgeTray'
import Certificate from './Certificate'
import { BADGE_DEFS, COLLISION_SHELL, COLLISION_STAGE_MARKS, OUTCOME_META, guideLineFor, stageAt } from './data'
import type { OutcomeId } from './data'
import { useEscapeLayer } from '../../../utils/escape'
import { CrosshairMark } from '../../hud/HudPanel'
import HudDock from '../../hud/HudDock'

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

const QUIZ_OPTIONS = [
  { id: 'explode', label: '会！到处都是大爆炸' },
  { id: 'bump', label: '会，像弹珠一样乱撞' },
  { id: 'space', label: '不会，大多数会穿过去' },
] as const

const HYPOTHESES: { id: OutcomeId; tag: string; question: string }[] = [
  { id: 'merge', tag: '假说 A', question: '第一次擦肩减速后就会合并吗？' },
  { id: 'loop', tag: '假说 B', question: '它们要绕行好几圈才合得来吗？' },
  { id: 'headon', tag: '假说 C', question: '接近正面相撞会撞碎一切吗？' },
  { id: 'miss', tag: '假说 D', question: '它们会不会只是擦肩而过？' },
]

const WELCOME_LINE = '欢迎来到引力实验台：拖动底部时间轴，推演未来几十亿年的星系相遇。'
const STAGE_GYR = [0, 4.0, 4.5, 5.0, 6.0, 7.0]

function modelTimeGyr(progress: number): number {
  const t = Math.min(1, Math.max(0, progress))
  for (let i = 0; i < COLLISION_STAGE_MARKS.length - 1; i++) {
    const a = COLLISION_STAGE_MARKS[i]
    const b = COLLISION_STAGE_MARKS[i + 1]
    if (t <= b) {
      const k = (t - a) / (b - a)
      return STAGE_GYR[i] + k * (STAGE_GYR[i + 1] - STAGE_GYR[i])
    }
  }
  return STAGE_GYR[STAGE_GYR.length - 1]
}

function storageRead(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function storageWrite(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 无痕模式下静默失败
  }
}
function readBadges(): Set<string> {
  try {
    const raw = JSON.parse(storageRead('gc-badges') ?? '[]')
    return new Set(Array.isArray(raw) ? raw.filter((x) => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

function initialProgress() {
  const raw = Number(new URLSearchParams(window.location.search).get('t'))
  return Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0
}
function initialView(): CollisionViewMode {
  const params = new URLSearchParams(window.location.search)
  if (params.get('sun') === '1') return 'cosmic'
  const v = params.get('view')
  return v === 'cosmic' || v === 'future' ? v : 'sky'
}
function initialOutcome(): OutcomeId {
  const o = new URLSearchParams(window.location.search).get('o')
  return o === 'loop' || o === 'headon' || o === 'miss' ? o : 'merge'
}

export default function GalaxyCollisionChapter() {
  const [progress, setProgress] = useState(initialProgress)
  const [playing, setPlaying] = useState(false)
  const [viewMode, setViewMode] = useState<CollisionViewMode>(initialView)
  const [outcome, setOutcome] = useState<OutcomeId>(initialOutcome)
  const [bench, setBench] = useState<BenchState>({ speed: 0.3, dir: 0.6, neighbor: 0.5 })
  const [benchOpen, setBenchOpen] = useState(false)
  const [hypothesesOpen, setHypothesesOpen] = useState(false)
  const [machineOpen, setMachineOpen] = useState(false)
  const [starLabOpen, setStarLabOpen] = useState(false)
  const [certOpen, setCertOpen] = useState(false)
  const [badgePanelOpen, setBadgePanelOpen] = useState(false)
  const [quizOpen, setQuizOpen] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [infoOpen, setInfoOpen] = useState(false)
  const [introDone, setIntroDone] = useState(() => storageRead('lab_intro_seen') === '1')
  const [focusSun, setFocusSun] = useState(() => new URLSearchParams(window.location.search).get('sun') === '1')
  const [badges, setBadges] = useState<Set<string>>(readBadges)
  const [galaxyName, setGalaxyName] = useState(() => storageRead('gc-name') ?? '')
  const [clusterName, setClusterName] = useState(() => storageRead('gc-cluster') ?? '')
  const [guideMuted, setGuideMuted] = useState(() => storageRead('gc-guide-muted') === '1')
  const [eventLine, setEventLine] = useState<string | null>(null)
  const [isCompact, setIsCompact] = useState(() => window.matchMedia('(max-width: 860px)').matches)
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const quizSeen = useRef(false)
  const progressRef = useRef(progress)
  const outcomeRef = useRef(outcome)
  const badgesRef = useRef(badges)
  const eventTimer = useRef(0)
  const lastHudSyncRef = useRef(0)

  const flashEvent = useCallback((line: string) => {
    setEventLine(line)
    window.clearTimeout(eventTimer.current)
    eventTimer.current = window.setTimeout(() => setEventLine(null), 4200)
  }, [])

  const earn = useCallback(
    (id: string) => {
      if (badgesRef.current.has(id)) return
      const next = new Set(badgesRef.current).add(id)
      badgesRef.current = next
      setBadges(next)
      storageWrite('gc-badges', JSON.stringify([...next]))
      const def = BADGE_DEFS.find((b) => b.id === id)
      if (next.size >= BADGE_DEFS.length) {
        flashEvent('四枚徽章集齐！隐藏镜头「未来夜空」解锁了！')
      } else {
        flashEvent(`获得徽章：${def?.name ?? ''}！`)
      }
    },
    [flashEvent],
  )

  const apply = useCallback(
    (value: number) => {
      const next = Math.min(1, Math.max(0, value))
      progressRef.current = next
      setProgress(next)
      const o = outcomeRef.current
      if (next >= 0.97) {
        if (o === 'miss') earn('miss')
        else if (o === 'loop') earn('loop')
      }
      if (next >= 0.6 && o !== 'miss') earn('tidal')
    },
    [earn],
  )

  const applyOutcome = useCallback(
    (id: OutcomeId) => {
      outcomeRef.current = id
      setOutcome(id)
      setFocusSun(false)
      setViewMode((v) => (v === 'future' ? v : 'cosmic'))
      flashEvent(`新的未来已装入：${OUTCOME_META[id].label}`)
    },
    [flashEvent],
  )

  useEffect(() => {
    if (introDone) return
    const timer = window.setTimeout(() => {
      setIntroDone(true)
      storageWrite('lab_intro_seen', '1')
    }, 6000)
    return () => window.clearTimeout(timer)
  }, [introDone])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 860px)')
    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setIsCompact(media.matches)
    const updateMotion = () => setReducedMotion(motionMedia.matches)
    media.addEventListener('change', update)
    motionMedia.addEventListener('change', updateMotion)
    return () => {
      media.removeEventListener('change', update)
      motionMedia.removeEventListener('change', updateMotion)
    }
  }, [])

  useEffect(() => {
    const pauseWhenHidden = () => {
      if (document.hidden) setPlaying(false)
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden)
  }, [])

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let last = performance.now()
    lastHudSyncRef.current = last
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const previous = progressRef.current
      const next = previous + dt / 72

      if (!quizSeen.current && previous < 0.3 && next >= 0.3) {
        apply(0.3)
        quizSeen.current = true
        setPlaying(false)
        setInfoOpen(false)
        setQuizOpen(true)
        return
      }
      if (viewMode === 'sky' && next >= 0.24) setViewMode('cosmic')

      progressRef.current = next
      if (now - lastHudSyncRef.current >= 100 || next >= 1) {
        lastHudSyncRef.current = now
        setProgress(next)
      }
      const o = outcomeRef.current
      if (next >= 0.97) {
        if (o === 'miss') earn('miss')
        else if (o === 'loop') earn('loop')
      }
      if (next >= 0.6 && o !== 'miss') earn('tidal')

      if (next >= 1) {
        setPlaying(false)
        return
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [playing, viewMode, apply, earn])

  const closeAllOverlays = useCallback(() => {
    setQuizOpen(false)
    setHypothesesOpen(false)
    setBenchOpen(false)
    setMachineOpen(false)
    setStarLabOpen(false)
    setCertOpen(false)
    setBadgePanelOpen(false)
  }, [])

  const anyOverlayOpen =
    quizOpen || hypothesesOpen || benchOpen || machineOpen || starLabOpen || certOpen || badgePanelOpen

  useEscapeLayer(
    anyOverlayOpen,
    () => {
      if (certOpen) setCertOpen(false)
      else if (starLabOpen) setStarLabOpen(false)
      else if (machineOpen) setMachineOpen(false)
      else if (benchOpen) setBenchOpen(false)
      else if (hypothesesOpen) setHypothesesOpen(false)
      else if (badgePanelOpen) setBadgePanelOpen(false)
      else if (quizOpen) setQuizOpen(false)
    },
    50,
  )

  const stage = stageAt(progress, outcome)
  const futureUnlocked = badges.size >= BADGE_DEFS.length
  const future = viewMode === 'future'
  const guideLine = !introDone
    ? WELCOME_LINE
    : eventLine ?? (future ? '这片铺满新星星的夜空，是用四枚徽章换来的哦。' : guideLineFor(outcome, stage.id))

  const enterView = (mode: CollisionViewMode) => {
    setFocusSun(false)
    if (mode !== 'cosmic') setPlaying(false)
    setViewMode(mode)
  }

  const handleInfoOpenChange = (next: boolean) => {
    setInfoOpen(next)
    if (next) closeAllOverlays()
  }

  const toggleOverlay = (target: 'hypotheses' | 'quiz' | 'bench' | 'badges') => {
    const currentlyOpen =
      target === 'hypotheses'
        ? hypothesesOpen
        : target === 'quiz'
          ? quizOpen
          : target === 'bench'
            ? benchOpen
            : badgePanelOpen
    closeAllOverlays()
    if (currentlyOpen) return
    setInfoOpen(false)
    if (target === 'hypotheses') setHypothesesOpen(true)
    else if (target === 'quiz') setQuizOpen(true)
    else if (target === 'bench') setBenchOpen(true)
    else setBadgePanelOpen(true)
  }

  const controls = (
    <div className="collision-bottom-stack">
      <div className="collision-actions" aria-label="实验工具">
        <button
          type="button"
          className={`ctl-toggle collision-touch${hypothesesOpen ? ' on' : ''}`}
          aria-expanded={hypothesesOpen}
          title="选择一种可能的星系相遇结局直接推演"
          onClick={() => toggleOverlay('hypotheses')}
        >
          未来假说
        </button>
        <button
          type="button"
          className={`ctl-toggle collision-touch${quizOpen ? ' on' : ''}`}
          aria-expanded={quizOpen}
          title="恒星会像碰碰车一样大量相撞吗？"
          onClick={() => toggleOverlay('quiz')}
        >
          恒星碰撞问答
        </button>
        <button
          type="button"
          className={`ctl-toggle collision-touch${benchOpen ? ' on' : ''}`}
          aria-expanded={benchOpen}
          title="调节星系相遇的初始速度、方向与引力拉力"
          onClick={() => toggleOverlay('bench')}
        >
          实验台
        </button>
        <button
          type="button"
          className="ctl-toggle collision-touch"
          title="用随机微扰同时推演 100 条可能的轨道未来"
          onClick={() => {
            closeAllOverlays()
            setInfoOpen(false)
            setPlaying(false)
            setMachineOpen(true)
          }}
        >
          发射100个未来
        </button>
        <button
          type="button"
          className="ctl-toggle collision-touch"
          title="挤压气体云，模拟新星系里新恒星的诞生"
          onClick={() => {
            closeAllOverlays()
            setInfoOpen(false)
            setPlaying(false)
            setStarLabOpen(true)
          }}
        >
          点亮恒星
        </button>
        <button
          type="button"
          className={`ctl-toggle collision-touch${focusSun ? ' on' : ''}`}
          aria-pressed={focusSun}
          title="追踪太阳在星系相遇中的运动轨迹"
          onClick={() => {
            setViewMode('cosmic')
            setFocusSun(!focusSun)
          }}
        >
          {focusSun ? '定位太阳中' : '寻找太阳'}
        </button>
        <button
          type="button"
          className={`ctl-toggle collision-touch${badgePanelOpen ? ' on' : ''}`}
          aria-expanded={badgePanelOpen}
          title="查看已收集的结局徽章与隐藏视角进度"
          onClick={() => toggleOverlay('badges')}
        >
          徽章 {badges.size}/{BADGE_DEFS.length}
        </button>
      </div>
      <HudDock className="collision-controls" ariaLabel="引力推演控制">
      <button
        type="button"
        className="ctl-btn collision-touch"
        onClick={() => setPlaying(!playing)}
        aria-label={playing ? '暂停推演' : '播放推演'}
        title={playing ? '暂停未来' : '播放未来'}
      >
        {playing ? PauseIcon : PlayIcon}
      </button>
      <input
        className="slider chapter-slider collision-slider"
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={progress}
        onChange={(event) => {
          setPlaying(false)
          apply(Number(event.target.value))
        }}
        aria-label="星系相遇时间"
      />
      <button
        type="button"
        className="ctl-btn collision-touch"
        onClick={() => {
          setPlaying(false)
          setViewMode('sky')
          setFocusSun(false)
          setAnswer(null)
          setQuizOpen(false)
          quizSeen.current = false
          apply(0)
        }}
        title="重播并回到今天"
        aria-label="重播推演"
      >
        {ResetIcon}
      </button>
      <div className="segmented collision-view-switch" role="group" aria-label="观察视角">
        <button
          type="button"
          className={`segmented-item${viewMode === 'sky' ? ' active' : ''}`}
          aria-pressed={viewMode === 'sky'}
          onClick={() => enterView('sky')}
        >
          地球天空
        </button>
        <button
          type="button"
          className={`segmented-item${viewMode === 'cosmic' ? ' active' : ''}`}
          aria-pressed={viewMode === 'cosmic'}
          onClick={() => enterView('cosmic')}
        >
          宇宙全景
        </button>
        {futureUnlocked && (
          <button
            type="button"
            className={`segmented-item${future ? ' active' : ''}`}
            aria-pressed={future}
            onClick={() => enterView('future')}
          >
            未来夜空
          </button>
        )}
      </div>
      <div className="hud-readout collision-time-readout" title="T+ 表示模型推演时间，单位 Gyr（十亿年）">
        <span className="hud-readout-label mono">MODEL TIME</span>
        <span className="hud-readout-value mono">
          T + {modelTimeGyr(progress).toFixed(2)} <span className="collision-gyr-unit">Gyr</span>
        </span>
      </div>
      </HudDock>
    </div>
  )

  return (
    <ChapterShell
      ch={COLLISION_SHELL}
      backTo="/lab"
      backLabel="← 返回实验室"
      topTitle="银河系 × 仙女座 · 引力推演"
      panelOpen={infoOpen}
      onPanelOpenChange={handleInfoOpenChange}
      defaultPanelOpen={false}
      infoToggleLabel="实验说明 ⓘ"
      panelCode="LAB · 01 // FIELD GUIDE"
      controls={controls}
      hint={null}
      overlay={
        <>
          <div className="hud collision-caption" aria-live="polite">
            <span className="collision-caption-time mono">
              {future ? '隐藏镜头 · HIDDEN VIEW' : `${stage.time} · ${OUTCOME_META[outcome].label}`}
            </span>
            <strong>{future ? '未来夜空 · 新星系铺满夜空' : stage.label}</strong>
            <span className="collision-caption-detail">
              {future ? '集齐四枚徽章解锁的视角，也是众多可能未来中的一种。' : stage.detail}
            </span>
          </div>

          {!quizOpen && !hypothesesOpen && !infoOpen && progress < 0.98 && (
            <GuideG
              line={guideLine}
              muted={guideMuted}
              onToggle={() => {
                const next = !guideMuted
                setGuideMuted(next)
                storageWrite('gc-guide-muted', next ? '1' : '0')
              }}
            />
          )}

          <BadgeTray
            earned={badges}
            open={badgePanelOpen}
            unlockedAll={futureUnlocked}
            onToggle={() => setBadgePanelOpen(false)}
          />

          {progress >= 0.98 && !certOpen && (
            <button
              type="button"
              className="hud collision-cert-cta"
              onClick={() => {
                closeAllOverlays()
                setPlaying(false)
                setCertOpen(true)
              }}
            >
              领取我的未来证书 →
            </button>
          )}

          {hypothesesOpen && (
            <div className="hud collision-hypotheses panel" role="dialog" aria-modal="true" aria-labelledby="hypotheses-title">
              <div className="hypotheses-head">
                <span className="hud-tag mono">
                  <CrosshairMark />
                  HYPOTHESES // 04
                </span>
                <button
                  type="button"
                  className="hud-panel-close"
                  onClick={() => setHypothesesOpen(false)}
                  aria-label="关闭未来假说"
                >
                  ×
                </button>
              </div>
              <div className="hypotheses-title" id="hypotheses-title">
                选择一种可能的未来
              </div>
              <p className="hypotheses-desc">
                当前正在推演：<b>{OUTCOME_META[outcome].label}</b>。未来并非唯一，选择下面的假说即可直接观察对应的轨道结果。
              </p>
              <div className="hypotheses-grid">
                {HYPOTHESES.map((h) => {
                  const meta = OUTCOME_META[h.id]
                  const selected = outcome === h.id
                  return (
                    <button
                      type="button"
                      key={h.id}
                      className={`hypothesis-card${selected ? ' active' : ''}`}
                      aria-pressed={selected}
                      onClick={() => {
                        setHypothesesOpen(false)
                        setPlaying(false)
                        applyOutcome(h.id)
                        apply(0.02)
                        if (!reducedMotion) setPlaying(true)
                      }}
                    >
                      <span className="hypothesis-tag mono">{h.tag}</span>
                      <b className="hypothesis-question">{h.question}</b>
                      <span className="hypothesis-outcome mono">{meta.label}</span>
                      <span className="hypothesis-text">{meta.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {quizOpen && (
            <div className="hud collision-quiz panel" role="dialog" aria-modal="true" aria-labelledby="collision-quiz-title">
              <button type="button" className="collision-quiz-close" onClick={() => setQuizOpen(false)} aria-label="关闭问答">
                ×
              </button>
              <div className="collision-kicker mono">恒星碰撞问答</div>
              <div className="collision-quiz-title" id="collision-quiz-title">
                两个星系相遇，恒星会像碰碰车一样大量相撞吗？
              </div>
              <div className="collision-answers">
                {QUIZ_OPTIONS.map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    className={`collision-answer${answer === option.id ? ' selected' : ''}`}
                    onClick={() => setAnswer(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {answer && (
                <div className={`collision-result${answer === 'space' ? ' correct' : ''}`}>
                  <b>{answer === 'space' ? '答对啦！' : '这个想法很自然，不过答案更神奇！'}</b>
                  <span>星系里绝大部分都是空旷空间，恒星几乎都会彼此穿过；气体云却会挤压并点亮新恒星。</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizOpen(false)
                      setViewMode('cosmic')
                      setPlaying(!reducedMotion)
                    }}
                  >
                    继续引力之舞 →
                  </button>
                </div>
              )}
            </div>
          )}

          {benchOpen && (
            <LabBench
              value={bench}
              applied={outcome}
              onChange={setBench}
              onApply={(o) => {
                applyOutcome(o)
                apply(progressRef.current < 0.6 ? progressRef.current : 0.05)
                setBenchOpen(false)
                if (!reducedMotion) setPlaying(true)
              }}
              onClose={() => setBenchOpen(false)}
            />
          )}
          {machineOpen && <PredictionMachine onClose={() => setMachineOpen(false)} />}
          {starLabOpen && (
            <StarLab
              onClose={() => setStarLabOpen(false)}
              onIgnite={(name) => {
                setClusterName(name)
                storageWrite('gc-cluster', name)
                earn('stars')
                setStarLabOpen(false)
                setViewMode('cosmic')
                apply(0.8)
                setPlaying(!reducedMotion)
              }}
            />
          )}
          {certOpen && (
            <Certificate
              outcome={outcome}
              clusterName={clusterName}
              savedName={galaxyName}
              onSaveName={(name) => {
                setGalaxyName(name)
                storageWrite('gc-name', name)
                flashEvent(`「${name}」写进了未来星图！`)
              }}
              onClose={() => setCertOpen(false)}
            />
          )}
          {future && <div className="collision-future-glow" aria-hidden="true" />}
          {reducedMotion && <div className="hud collision-motion-note mono">已遵循系统设置：减少动态效果</div>}
        </>
      }
    >
      <SceneCanvas
        camera={{ position: [0, 4, 18], fov: 52, near: 0.1, far: 1200 }}
        dpr={isCompact ? [1, 1.5] : [1, 2]}
        gl={{ antialias: !isCompact, alpha: false, powerPreference: 'high-performance' }}
        fallbackTitle="MILKY WAY × ANDROMEDA // STATIC PREVIEW"
        fallbackVariant="galaxy"
      >
        <GalaxyCollisionScene
          progressRef={progressRef}
          viewMode={viewMode}
          count={isCompact ? 28000 : 80000}
          focusSun={focusSun}
          reducedMotion={reducedMotion}
          outcome={outcome}
        />
      </SceneCanvas>
    </ChapterShell>
  )
}
