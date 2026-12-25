import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  DAY_NIGHT_CARDS,
  DAY_NIGHT_GLOSSARY,
  DAY_NIGHT_HOOKS,
  getDayNightQuestions,
  type ScienceLessonMeta,
} from '../../../data/science'
import {
  buildDayNightClipMaps,
  getDayNightCardQueue,
  getDayNightGlossaryQueue,
  getDayNightGuideClips,
} from '../../../data/scienceNarration'
import NarrationButton, { NarrationGuideBar } from '../narration/NarrationButton'
import { useStore } from '../../../store'
import { collapseNarrationDock, scrollToScienceAnchor } from '../../../utils/scienceScroll'
import {
  readScienceProgress,
  saveSciencePrefs,
  saveScienceProgress,
  useSciencePrefs,
  useScienceProgress,
  type DayNightRecord,
} from '../../../utils/scienceProgress'
import DayNightExperiment from '../widgets/DayNightExperiment'
import { computeSunPosition } from '../widgets/solarPosition'
import DayNightQuiz from './DayNightQuiz'

const PREDICT_OPTIONS = [
  { id: 'earth-rotates', label: '地球自己在慢慢自转' },
  { id: 'sun-orbits', label: '太阳绕着地球跑了一圈' },
  { id: 'clouds-push', label: '风或云把太阳推着走' },
]

const SHADOW_9_OPTIONS = [
  { id: 'east', label: '东边（跟着太阳走）' },
  { id: 'west', label: '西边' },
  { id: 'northwest', label: '西北方（太阳的对面）' },
]

const MODE_LABEL: Record<string, string> = {
  family: '3–6 亲子',
  explore: '6–9 探索',
  researcher: '9–12 研究员',
}

export default function DayNightLesson({ lesson }: { lesson: ScienceLessonMeta }) {
  const prefs = useSciencePrefs()
  const progress = useScienceProgress()
  const { theme, ageMode, advanced } = prefs

  const [hour, setHour] = useState(9)
  const [latitudeDeg, setLatitudeDeg] = useState(40)
  const [declinationDeg, setDeclinationDeg] = useState(0)
  const [shadow9Guess, setShadow9Guess] = useState<string | null>(null)
  const [openTerm, setOpenTerm] = useState<string | null>(null)
  const [challengeActive, setChallengeActive] = useState(false)
  const [quizInfo, setQuizInfo] = useState({ allSolved: false, solvedCount: 0, totalCount: 0 })

  const questions = useMemo(() => getDayNightQuestions(ageMode, advanced), [ageMode, advanced])
  const predictedId = progress.predictions[lesson.slug] ?? null
  const predictedLabel = PREDICT_OPTIONS.find((o) => o.id === predictedId)?.label ?? '还没选过猜想'
  const isCompleted = progress.completedSlugs.includes(lesson.slug)
  const showReport = isCompleted || quizInfo.allSolved

  const handleQuizProgress = useCallback((allSolved: boolean, solvedCount: number, totalCount: number) => {
    setQuizInfo((prev) =>
      prev.allSolved === allSolved && prev.solvedCount === solvedCount && prev.totalCount === totalCount
        ? prev
        : { allSolved, solvedCount, totalCount },
    )
  }, [])

  useEffect(() => {
    if (!quizInfo.allSolved || quizInfo.totalCount === 0) return
    const cur = readScienceProgress()
    if (cur.completedSlugs.includes(lesson.slug)) return
    saveScienceProgress({
      completedSlugs: [...cur.completedSlugs, lesson.slug],
      badges: cur.badges.includes(lesson.badgeName) ? cur.badges : [...cur.badges, lesson.badgeName],
    })
  }, [quizInfo.allSolved, quizInfo.totalCount, lesson.slug, lesson.badgeName])

  const selectPrediction = (id: string) => {
    const cur = readScienceProgress()
    saveScienceProgress({ predictions: { ...cur.predictions, [lesson.slug]: id } })
  }

  const addRecord = (rec: Omit<DayNightRecord, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const cur = readScienceProgress()
    const next = [{ ...rec, id }, ...cur.dayNightRecords].slice(0, 12)
    saveScienceProgress({ dayNightRecords: next })
  }

  const removeRecord = (id: string) => {
    const cur = readScienceProgress()
    saveScienceProgress({ dayNightRecords: cur.dayNightRecords.filter((r) => r.id !== id) })
  }

  const clearRecords = () => {
    saveScienceProgress({ dayNightRecords: [] })
  }

  const goToLabTime = (t: number) => {
    collapseNarrationDock()
    setHour(t)
    scrollToScienceAnchor('sci-lab')
  }

  const startShadowChallenge = () => {
    collapseNarrationDock()
    setChallengeActive(true)
    setHour(15)
    scrollToScienceAnchor('sci-lab')
  }

  const goToSolarEarth = () => {
    useStore.getState().select('earth')
  }

  const hookText = DAY_NIGHT_HOOKS[ageMode] ?? DAY_NIGHT_HOOKS.explore
  const storyPalette =
    theme === 'picturebook'
      ? {
          skyTop: '#cfe8ff',
          skyBottom: '#f2f8ff',
          hillFar: '#b8d4c4',
          hillNear: '#8fbf9f',
          ground: '#d9cbb0',
          track: '#c8b494',
          bubble: '#ffffff',
          ink: '#1f3347',
          muted: '#4d657c',
        }
      : {
          skyTop: '#101f3a',
          skyBottom: '#254c74',
          hillFar: '#1c3548',
          hillNear: '#27475b',
          ground: '#1e2c40',
          track: '#2d3f59',
          bubble: '#13263f',
          ink: '#eaf0f8',
          muted: '#a9bbd1',
        }
  const uid = 'story-svg'
  const clipMap = useMemo(() => buildDayNightClipMaps(), [])
  const guideClips = useMemo(() => getDayNightGuideClips(ageMode, advanced), [ageMode, advanced])
  const cardQueue = useMemo(() => getDayNightCardQueue(ageMode, advanced), [ageMode, advanced])
  const glossaryQueue = useMemo(() => getDayNightGlossaryQueue(), [])
  const shadow9Pos = computeSunPosition(9, latitudeDeg, declinationDeg)
  const shadow9Actual = `${shadow9Pos.sunDirectionLabel}方天空的太阳 → 影子朝${shadow9Pos.shadowDirectionLabel}方`

  return (
    <>
      <div className="sci-lesson-body">
        <section className="sci-hero sci-hero--lesson">
          <div className="sci-eyebrow">{lesson.code} · 地月日观测站</div>
          <h1 className="sci-title">{lesson.title}</h1>
          <p className="sci-subtitle">{lesson.subtitle}</p>
          <div className="sci-meta-chips">
            <span className="sci-chip-strong">{lesson.audienceLabel}</span>
            <span className="sci-chip">{lesson.durationLabel}</span>
            {isCompleted && <span className="sci-chip is-done">已获得「{lesson.badgeName}」</span>}
          </div>
          <div className="sci-toolbar-row">
            <div className="sci-chip-group" role="group" aria-label="切换本课阅读模式">
              <button type="button" className={ageMode === 'family' ? 'is-active' : ''} onClick={() => saveSciencePrefs({ ageMode: 'family' })}>
                3–6 亲子
              </button>
              <button type="button" className={ageMode === 'explore' ? 'is-active' : ''} onClick={() => saveSciencePrefs({ ageMode: 'explore' })}>
                6–9 探索
              </button>
              <button type="button" className={ageMode === 'researcher' ? 'is-active' : ''} onClick={() => saveSciencePrefs({ ageMode: 'researcher' })}>
                9–12 研究员
              </button>
              <button
                type="button"
                className={advanced ? 'is-active' : ''}
                aria-pressed={advanced}
                onClick={() => saveSciencePrefs({ advanced: !advanced })}
              >
                12+ 进阶标签{advanced ? '：开' : ''}
              </button>
            </div>
          </div>
          <NarrationGuideBar guideClips={guideClips} modeLabel={MODE_LABEL[ageMode] ?? '探索'} />
          <nav className="sci-toc" aria-label="本课五个步骤导航">
            <button type="button" onClick={() => scrollToScienceAnchor('sci-step-1')}>1 先猜</button>
            <button type="button" onClick={() => scrollToScienceAnchor('sci-lab')}>2 做实验</button>
            <button type="button" onClick={() => scrollToScienceAnchor('sci-step-3')}>3 懂原理</button>
            <button type="button" onClick={() => scrollToScienceAnchor('sci-step-4')}>4 动手做</button>
            <button type="button" onClick={() => scrollToScienceAnchor('sci-step-5')}>5 闯关集章</button>
          </nav>
        </section>

        <section id="sci-step-1" className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">01</span>
            <div>
              <span className="sci-step-kicker">先猜一猜 · 不判对错</span>
              <h2 className="sci-h2">太阳每天东升西落，是谁在动？</h2>
            </div>
          </div>

          <div className="sci-panel-card sci-story-card">
            <svg viewBox="0 0 720 228" className="sci-story-svg" role="img" aria-label="清晨小漫画：太阳在东边升起，立杆的影子投向右边西边">
              <defs>
                <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={storyPalette.skyTop} />
                  <stop offset="100%" stopColor={storyPalette.skyBottom} />
                </linearGradient>
                <radialGradient id={`${uid}-halo`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#f9c94c" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#f9c94c" stopOpacity="0" />
                </radialGradient>
                <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#d9f5ff" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#6ec3d9" stopOpacity="0.85" />
                </linearGradient>
              </defs>

              <rect x="0" y="0" width="720" height="228" rx="14" fill={`url(#${uid}-sky)`} />
              <circle cx="112" cy="74" r="74" fill={`url(#${uid}-halo)`} />
              <g stroke="#f6c453" strokeWidth="3.5" strokeLinecap="round" opacity="0.9">
                {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                  const rad = (deg * Math.PI) / 180
                  return (
                    <line
                      key={deg}
                      x1={112 + Math.cos(rad) * 36}
                      y1={74 + Math.sin(rad) * 36}
                      x2={112 + Math.cos(rad) * 46}
                      y2={74 + Math.sin(rad) * 46}
                    />
                  )
                })}
              </g>
              <circle cx="112" cy="74" r="26" fill="#f8c548" />

              <path d="M206 60q8-14 22-8q8-14 22-6q14 2 14 14h-58Z" fill="#ffffff" opacity={theme === 'picturebook' ? 0.85 : 0.16} />
              <path d="M0 148Q70 112 156 144T328 140T500 146V170H0Z" fill={storyPalette.hillFar} />
              <path d="M0 162Q96 134 198 160T404 156V174H0Z" fill={storyPalette.hillNear} />
              <rect x="0" y="168" width="720" height="60" fill={storyPalette.ground} />
              <rect x="0" y="186" width="720" height="14" fill={storyPalette.track} opacity="0.75" />

              <polygon points="218,170 336,178 336,184 218,174" fill={theme === 'picturebook' ? '#3f5874' : '#0c1422'} opacity="0.55" />
              <line x1="218" y1="108" x2="218" y2="170" stroke={storyPalette.ink} strokeWidth="4.5" strokeLinecap="round" />
              {[120, 133, 146].map((y) => (
                <line key={y} x1="212" y1={y} x2="224" y2={y} stroke="#e2b36a" strokeWidth="2" />
              ))}
              <circle cx="218" cy="106" r="4" fill="#e2b36a" />
              <g>
                <line x1="234" y1="189" x2="326" y2="189" stroke={theme === 'picturebook' ? '#a8620d' : '#e2b36a'} strokeWidth="2.4" />
                <polygon points="336,189 325,183.5 325,194.5" fill={theme === 'picturebook' ? '#a8620d' : '#e2b36a'} />
                <text x="346" y="194" fill={theme === 'picturebook' ? '#8a4e07' : '#f0c56e'} fontSize="12.5" fontWeight="700">影子往西</text>
              </g>

              <g transform="translate(24, 200)">
                <text x="0" y="14" fill={storyPalette.muted} fontSize="12.5">左＝东（太阳升起） · 右＝西（影子落处） · 只看影子，别直视太阳</text>
              </g>

              <g transform="translate(420, 102)">
                <ellipse cx="0" cy="76" rx="42" ry="8" fill="#0b1524" opacity="0.22" />
                <path d="M-14 60v14M14 60v14" stroke="#7fc7b8" strokeWidth="10" strokeLinecap="round" />
                <rect x="-26" y="18" width="52" height="48" rx="18" fill="#8fd8be" />
                <circle cx="0" cy="42" r="7" fill="#ffd166" />
                <path d="M-12 -4l-6-14M12 -4l6-14" stroke="#8fd8be" strokeWidth="4" strokeLinecap="round" />
                <circle cx="-18" cy="-19" r="4" fill="#ffd166" />
                <circle cx="18" cy="-19" r="4" fill="#ffd166" />
                <circle cx="0" cy="0" r="30" fill="#a8e6d3" />
                <circle cx="0" cy="2" r="23" fill={`url(#${uid}-visor)`} stroke="#3d7c8c" strokeWidth="1.5" />
                <ellipse cx="-8" cy="-2" rx="3.6" ry="4.6" fill="#16293c" />
                <ellipse cx="8" cy="-2" rx="3.6" ry="4.6" fill="#16293c" />
                <circle cx="-9" cy="-4" r="1.3" fill="#ffffff" />
                <circle cx="7" cy="-4" r="1.3" fill="#ffffff" />
                <path d="M-6 10q6 5 12 0" fill="none" stroke="#1d4256" strokeWidth="2.4" strokeLinecap="round" />
              </g>

              <path d="M462 116L446 128L478 112Z" fill={storyPalette.bubble} stroke="#e2b36a" strokeWidth="1.4" />
              <rect x="462" y="22" width="244" height="94" rx="14" fill={storyPalette.bubble} stroke="#e2b36a" strokeWidth="1.5" />
              <text x="480" y="54" fill={storyPalette.ink} fontSize="16" fontWeight="700">咦？影子往西边跑，</text>
              <text x="480" y="80" fill={storyPalette.ink} fontSize="16" fontWeight="700">太阳却从东边升起来？</text>
              <text x="480" y="103" fill={theme === 'picturebook' ? '#a8620d' : '#e2b36a'} fontSize="13" fontWeight="600">沐星：到底是谁在动呢？</text>
            </svg>
            <div className="sci-story-speech-row">
              <p className="sci-story-speech">{hookText}</p>
              <NarrationButton clip={guideClips[0]} queue={guideClips} label="小向导的话" idleText="听小向导说" />
            </div>
            {advanced && (
              <p className="sci-advanced-inline">
                12+ 进阶观察任务：注意观察本页模型里的「12:00」，看看它和日常钟表上的北京时间 12:00 是不是必然重合。
              </p>
            )}

            <div className="sci-predict-block">
              <p className="sci-prompt-line">选一个你现在最想支持的猜想（随时可以改选）：</p>
              <div className="sci-predict-options">
                {PREDICT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`sci-predict-btn ${predictedId === opt.id ? 'is-active' : ''}`}
                    aria-pressed={predictedId === opt.id}
                    onClick={() => selectPrediction(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {predictedId && (
                <p className="sci-predict-note" role="status">
                  已悄悄记下你的第一个猜想：「{predictedLabel}」。它不会被打分，学完第 5 步我们回来看看它！
                </p>
              )}
            </div>
          </div>
        </section>

        <section id="sci-step-2" className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">02</span>
            <div>
              <span className="sci-step-kicker">核心实验 · 两个视角同时看</span>
              <h2 className="sci-h2">操场观测台 × 太空地球实验室</h2>
            </div>
          </div>

          <DayNightExperiment
            hour={hour}
            onHourChange={setHour}
            latitudeDeg={latitudeDeg}
            onLatitudeChange={setLatitudeDeg}
            declinationDeg={declinationDeg}
            onDeclinationChange={setDeclinationDeg}
            advanced={advanced}
            theme={theme}
            records={progress.dayNightRecords}
            onAddRecord={addRecord}
            onRemoveRecord={removeRecord}
            onClearRecords={clearRecords}
            challengeActive={challengeActive}
            onStopChallenge={() => setChallengeActive(false)}
            miniTaskFeedback={shadow9Guess ? `09:00 结果核对：${shadow9Actual}（你的猜想：${SHADOW_9_OPTIONS.find((o) => o.id === shadow9Guess)?.label}）` : undefined}
            miniTaskSlot={
              <div className="sci-panel-card sci-mini-task">
                <div>
                  <strong>小预测：</strong>上午 09:00（地方太阳时），影子朝哪边？
                </div>
                <div className="sci-chip-group">
                  {SHADOW_9_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={shadow9Guess === opt.id ? 'is-active' : ''}
                      onClick={() => {
                        setShadow9Guess(opt.id)
                        collapseNarrationDock()
                        setHour(9)
                        scrollToScienceAnchor('sci-lab')
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {shadow9Guess && (
                  <p className="sci-mini-note" style={{ marginTop: 6 }}>
                    你的猜想：「{SHADOW_9_OPTIONS.find((o) => o.id === shadow9Guess)?.label}」（已拨到 09:00，上面读数区可直接核对）
                  </p>
                )}
              </div>
            }
          />
        </section>

        <section id="sci-step-3" className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">03</span>
            <div>
              <span className="sci-step-kicker">解释原理 · 纠正小误会</span>
              <h2 className="sci-h2">四张知识卡，把现象连成因果</h2>
            </div>
          </div>

          <div className="sci-cards-grid">
            {DAY_NIGHT_CARDS.map((card) => {
              const bodyClip = clipMap.get(`day-night:card:${card.id}:${ageMode}`)!
              const advClip = clipMap.get(`day-night:adv:${card.id}`)!
              return (
                <article key={card.id} className="sci-panel-card sci-knowledge-card">
                  <span className="sci-tag">{card.tag}</span>
                  <h3 className="sci-h3">{card.title}</h3>
                  <p className="sci-body-text">{card.body[ageMode]}</p>
                  {advanced && (
                    <div className="sci-advanced-note">
                      <strong>12+ 进阶：</strong>
                      {card.advancedExtra}
                    </div>
                  )}
                  {card.misconception && (
                    <p className="sci-myth-note">
                      <strong>别被画面骗到：</strong>
                      {card.misconception}
                    </p>
                  )}
                  <div className="sci-card-actions-row">
                    <NarrationButton clip={bodyClip} queue={cardQueue} label={card.title} idleText="听这张卡" />
                    {advanced && (
                      <NarrationButton clip={advClip} queue={cardQueue} label={`${card.title}进阶`} idleText="听进阶补充" />
                    )}
                    <button type="button" className="sci-outline-btn sci-sm-btn" onClick={() => goToLabTime(card.jumpHour)}>
                      {card.jumpLabel} ↑
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="sci-glossary-bar">
            <span className="sci-control-label">点术语看大白话解释：</span>
            <div className="sci-chip-group">
              {DAY_NIGHT_GLOSSARY.map((g) => (
                <button
                  key={g.term}
                  type="button"
                  className={openTerm === g.term ? 'is-active' : ''}
                  aria-expanded={openTerm === g.term}
                  onClick={() => setOpenTerm(openTerm === g.term ? null : g.term)}
                >
                  {g.term}
                </button>
              ))}
            </div>
            {openTerm && (
              <div className="sci-glossary-detail" role="status">
                <p>
                  <strong>{openTerm}：</strong>
                  {DAY_NIGHT_GLOSSARY.find((g) => g.term === openTerm)?.plain}
                </p>
                {(() => {
                  const idx = DAY_NIGHT_GLOSSARY.findIndex((g) => g.term === openTerm)
                  const clip = glossaryQueue[idx]
                  return clip ? <NarrationButton clip={clip} queue={glossaryQueue} label={`术语 ${openTerm}`} idleText="听术语解释" /> : null
                })()}
              </div>
            )}
          </div>
        </section>

        <section id="sci-step-4" className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">04</span>
            <div>
              <span className="sci-step-kicker">在家做一做 · 离开屏幕接着学</span>
              <h2 className="sci-h2">把教室、楼下和厨房变成观测站</h2>
            </div>
          </div>

          <div className="sci-safety-banner" role="note">
            <strong>太阳安全提醒（家长必读）：</strong>
            观察影子时只看地面上的影子或背对太阳，任何时候都不要让孩子裸眼、戴普通墨镜或用未装专业前置太阳滤光膜的望远镜直视太阳！
          </div>

          <div className="sci-cards-grid sci-cards-grid--two">
            <article className="sci-panel-card sci-craft-card">
              <span className="sci-tag">活动 A · 适合 3–9 岁 · 约 10 分钟 × 3 次</span>
              <h3 className="sci-h3">粉笔描影子（晴天楼下）</h3>
              <p className="sci-body-text">
                <strong>材料：</strong>粉笔（或铅笔+纸）、小石头、防滑平底鞋。场地选平整、阳光直射的水泥地。
              </p>
              <ol className="sci-list">
                <li>早上选一块地砖，让孩子背对太阳站好不动，家长在脚下画个圈，沿影子外沿描线并写上时间。</li>
                <li>中午前后、下午各去一次（站在同一个圈里），用不同颜色粉笔描影子。</li>
                <li>问孩子：三次影子指的方向一样吗？哪次最长？</li>
              </ol>
              <p className="sci-mini-note">成人看护点：远离车道与马路边；夏天正午注意地面温度与防晒，每次站在原地 30 秒即可。阴天看不到清晰影子也很正常，改观察窗框透光的亮斑。</p>
            </article>

            <article className="sci-panel-card sci-craft-card">
              <span className="sci-tag">活动 B · 适合 6–12 岁 · 书桌日影仪</span>
              <h3 className="sci-h3">牙签橡皮泥立杆模型</h3>
              <p className="sci-body-text">
                <strong>材料：</strong>一块硬纸板、一小块橡皮泥、一根牙签（或吸管段）、直尺、铅笔、指南针（手机指北针 App 可选）。
              </p>
              <ol className="sci-list">
                <li>把橡皮泥固定在纸板中心，竖直插好牙签，旁边画一个十字方向线，标上「北」。</li>
                <li>放在窗边有阳光斜照的位置（或晴天室外桌面），每隔 30–60 分钟在纸板上描一次影子末端。</li>
                <li>量一量影子长度，记下几点影子最短。</li>
              </ol>
              <p className="sci-mini-note">成人看护点：低龄儿童由家长帮忙插牙签（尖端朝上或改粗吸管更安全）；隔窗阳光弱时影子可能变淡，最好在户外背阴处外 30 厘米桌面操作。可打印下方记录表配套使用。</p>
            </article>
          </div>

          <div className="sci-panel-card sci-print-actions">
            <div>
              <h3 className="sci-h3">可打印 A4 观测记录表</h3>
              <p className="sci-body-text">专为黑白打印机设计，包含三个画影子的方位框、测量栏与发现问题。点击按钮调用浏览器打印（也可另存为 PDF）。</p>
            </div>
            <div className="sci-chip-group">
              <button type="button" className="sci-btn-accent" onClick={() => window.print()}>
                打印观测记录表
              </button>
              <button type="button" className="sci-outline-btn" onClick={startShadowChallenge}>
                去线上做「影子最短挑战」
              </button>
            </div>
          </div>
        </section>

        <section id="sci-step-5" className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">05</span>
            <div>
              <span className="sci-step-kicker">情境闯关与任务报告 · 无惩罚重试</span>
              <h2 className="sci-h2">用证据解开沐星的疑惑</h2>
            </div>
          </div>

          <p className="sci-body-text">
            当前题目适配模式：<strong>{ageMode === 'family' ? '3–6 亲子共玩' : ageMode === 'explore' ? '6–9 探索' : '9–12 研究员'}</strong>
            {advanced ? '（含 12+ 进阶题）' : ''}。答错会给你线索和「回实验找证据」按钮；全部通过后自动盖「{lesson.badgeName}」。
          </p>

          <DayNightQuiz
            questions={questions}
            mode={ageMode}
            onJumpEvidence={goToLabTime}
            onProgressChange={handleQuizProgress}
          />

          {showReport && (
            <div className="sci-panel-card sci-report-card" role="region" aria-label="考察任务报告">
              <div className="sci-stamp-seal" aria-hidden="true">
                <span>{lesson.badgeName}</span>
                <small>{lesson.stampCode}</small>
              </div>
              <div className="sci-report-body">
                <span className="sci-eyebrow">星际见习考察员 · 任务报告</span>
                <h3 className="sci-h2">{prefs.codename || '追光小狐'}，恭喜你完成第 1 课！</h3>
                <dl className="sci-report-kv">
                  <div>
                    <dt>我一开始的猜想</dt>
                    <dd>{predictedLabel}</dd>
                  </div>
                  <div>
                    <dt>我现在掌握的解释</dt>
                    <dd>昼夜交替和天体东升西落主要来自地球绕自转轴自西向东自转；影子在太阳的对面，早晚长、正午前后短。</dd>
                  </div>
                  <div>
                    <dt>我的观测记录</dt>
                    <dd>本机已保存 {progress.dayNightRecords.length} 条影子观测记录（保存在这台设备浏览器里）。</dd>
                  </div>
                </dl>
                {predictedId && predictedId !== 'earth-rotates' && (
                  <p className="sci-predict-note">
                    悄悄话：你一开始猜了「{predictedLabel}」，很多人第一次都会这么想，因为肉眼看确实是太阳在走！现在你已经会用自转模型解释它了。
                  </p>
                )}
                <div className="sci-chip-group">
                  <Link to="/solar" className="sci-btn-accent sci-btn-link" onClick={goToSolarEarth}>
                    去 3D 太阳系看看地球 →
                  </Link>
                  <Link to="/science" className="sci-outline-btn sci-btn-link">
                    回专栏集章星图
                  </Link>
                  <Link to="/science/moon-phases" className="sci-outline-btn sci-btn-link">
                    第 2 课月相开发蓝图 →
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        <details className="sci-panel-card sci-parent-guide">
          <summary>家长 / 教师指南（学习目标、课标对应与 40 分钟课堂建议）</summary>
          <div className="sci-guide-content">
            <h4>1. 对应课标与学习目标</h4>
            <ul className="sci-list">
              <li>1–2 年级（课标 9.2）：观察并描述太阳每天在天空中东升西落的位置变化，初步学会根据太阳的位置辨认方向。</li>
              <li>3–4 年级（课标 9.2）：观察并描述太阳光照射下物体影长从早到晚的变化情况；在教师引导下测量并记录一天中不同时刻物体影长。</li>
              <li>5–6 年级（课标 9.2）：知道地球的自转轴、自转周期和自转方向，理解昼夜交替和天体东升西落与地球自转有关。</li>
              <li>NGSS 衔接：1-ESS1-1（太阳/月亮/星星运动的可预测模式）、5-ESS1-2（影子长度与方向日变化的数据图表）。</li>
            </ul>
            <h4>2. 最容易教错的三个地方</h4>
            <ul className="sci-list">
              <li>只说「太阳东升西落」却不切参考系，容易强化孩子「太阳绕地球跑」的前概念——请务必让 3D 自转视图和操场视图一起看。</li>
              <li>告诉孩子「影子早上朝西、中午朝北、傍晚朝东」当作全球通用公式：这只在我国北回归线以北地区正午附近成立；在热带某些日期正午太阳可能偏北或近头顶，用 12+ 纬度参数可自行验证。</li>
              <li>把北京时间 12:00 等同于太阳最高时刻：地球自转方向是自西向东，经度越偏西地方时越晚（乌鲁木齐北京时间约 14 点才到当地正午附近）。</li>
            </ul>
            <h4>3. 三个不直接给答案的亲子提问</h4>
            <ul className="sci-list">
              <li>「你觉得影子是怎么被造出来的？如果拿一盏台灯换个方向照小球，影子会怎么变？」</li>
              <li>「我们站在地面上看到太阳在走，有没有可能是我们自己脚下的地在转？用什么办法能证明？」</li>
              <li>「刚才你的猜想和现在看到的现象哪里一样、哪里不一样？你还想测哪个时刻？」</li>
            </ul>
            <h4>4. 40 分钟课堂参考流程</h4>
            <p className="sci-body-text">
              5 分钟猜一猜与预测投票 → 10 分钟操场/窗边实测影长（或阴天用台灯+立杆替代） → 10 分钟分组操作本页双视图实验记录 3 个时刻 → 10 分钟知识卡讨论与北回归线外反例 → 5 分钟情境闯关与任务报告分享。
            </p>
            <h4>5. 模型与参考资料说明</h4>
            <p className="sci-body-text">
              本实验为教学简化模型：采用地方太阳时，忽略均时差、经度与标准经线差及地形遮挡；3D 贴图使用项目内置行星纹理（太阳系探索原创程序化/处理素材），示意图为代码实时绘制的简化模型而非实拍照片。参考：《义务教育科学课程标准（2022 年版）》9.2；NASA Space Place 与 NASA Earth/Sun 科普资料；NGSS 1-ESS1 / 5-ESS1。
            </p>
          </div>
        </details>

        <div className="sci-bottom-nav">
          <Link to="/science" className="sci-outline-btn sci-btn-link">← 返回科普专栏</Link>
          <Link to="/science/moon-phases" className="sci-outline-btn sci-btn-link">下一站蓝图：月亮为什么变脸 →</Link>
        </div>
      </div>

      <section className="sci-print-sheet" aria-label="可打印观测记录表">
        <h2>第 1 课《白天黑夜从哪里来》影子观测记录表</h2>
        <p className="sci-print-meta">
          观测日期：__________ 天气：__________ 观测地点：__________ 星球代号（选填，勿写真名）：__________
        </p>
        <p className="sci-print-tip">
          使用方法：把一根小棍竖直固定在橡皮泥上（或固定站一个小朋友），在三个不同时刻观察地面上的影子。每次把影子画在对应方向的圆框里（粗线标长短），并记录时刻。
        </p>
        <div className="sci-print-grid">
          {[1, 2, 3].map((n) => (
            <div key={n} className="sci-print-box">
              <div className="sci-print-box-title">第 {n} 次观察</div>
              <svg viewBox="0 0 160 160" className="sci-print-compass">
                <circle cx="80" cy="80" r="62" fill="none" stroke="#333" strokeWidth="1.5" />
                <line x1="80" y1="14" x2="80" y2="146" stroke="#bbb" strokeDasharray="3 3" />
                <line x1="14" y1="80" x2="146" y2="80" stroke="#bbb" strokeDasharray="3 3" />
                <circle cx="80" cy="80" r="3" fill="#111" />
                <text x="80" y="10" textAnchor="middle" fontSize="12" fill="#111">北</text>
                <text x="80" y="158" textAnchor="middle" fontSize="12" fill="#111">南</text>
                <text x="8" y="84" textAnchor="middle" fontSize="12" fill="#111">西</text>
                <text x="152" y="84" textAnchor="middle" fontSize="12" fill="#111">东</text>
              </svg>
              <p>时刻：____ 时 ____ 分</p>
              <p>影长：□ 很短 □ 中等 □ 很长</p>
            </div>
          ))}
        </div>
        <div className="sci-print-questions">
          <p>1. 我发现影子方向总是在太阳的：________________（同一边 / 对面），大概朝 __________ 方。</p>
          <p>2. 今天三次观察中，影子最短的一次大约在：____ 时 ____ 分，那时候太阳看起来位置很（高 / 低）。</p>
          <p>3. 回家后我还想研究的问题：________________________________________________________</p>
        </div>
        <p className="sci-print-safety">
          安全提醒：只观察地面上的影子，任何时候都不要裸眼、戴普通墨镜或用无专业滤光膜的望远镜直视太阳。
        </p>
      </section>
    </>
  )
}
