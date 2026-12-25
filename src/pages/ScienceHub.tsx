import { useState } from 'react'
import { Link } from 'react-router'
import ScienceShell from '../components/science/ScienceShell'
import { SCIENCE_AGE_MODES, SCIENCE_LESSONS } from '../data/science'
import {
  SCIENCE_CODENAMES,
  saveSciencePrefs,
  useSciencePrefs,
  useScienceProgress,
} from '../utils/scienceProgress'

type HubFilter = 'all' | 'recommended' | 'available'

export default function ScienceHub() {
  const prefs = useSciencePrefs()
  const progress = useScienceProgress()
  const [filter, setFilter] = useState<HubFilter>('all')

  const filteredLessons = SCIENCE_LESSONS.filter((lesson) => {
    if (filter === 'available') return lesson.status === 'available'
    if (filter === 'recommended') return lesson.recommendedModes.includes(prefs.ageMode)
    return true
  })

  const badgeCount = progress.badges.length
  const progressPercent = Math.round((badgeCount / SCIENCE_LESSONS.length) * 100)

  return (
    <ScienceShell backTo="/" backLabel="← 返回首页" eyebrow="COSMIC CLASSROOM · 科普专栏" pageTitle="宇宙科普专栏">
      <section className="sci-hero">
        <div className="sci-eyebrow">SPACE SCIENCE FOR CURIOUS MINDS</div>
        <h1 className="sci-title">宇宙科普专栏</h1>
        <p className="sci-subtitle">
          给孩子的宇宙课：从一个好问题出发，先猜一猜，再亲手做实验，最后回到夜空与生活里验证。不用背百科，也不考冷知识。
        </p>
        <div className="sci-hero-actions">
          <Link to="/science/day-and-night" className="sci-btn-accent sci-btn-link">
            开始第 1 课：白天黑夜从哪里来 →
          </Link>
          <a href="#sci-route-map" className="sci-outline-btn sci-btn-link" onClick={(e) => {
            e.preventDefault()
            document.getElementById('sci-route-map')?.scrollIntoView({ block: 'start' })
          }}>
            看十课航线与开发蓝图
          </a>
        </div>
      </section>

      <section className="sci-passport sci-panel-card" aria-label="星际见习考察员证">
        <div className="sci-passport-main">
          <div className="sci-passport-copy">
            <span className="sci-tag">轻任务壳 · 星际见习考察员证</span>
            <h2 className="sci-h2">学员代号：{prefs.codename}</h2>
            <p className="sci-body-text">
              跟外星见习领航员「沐星」一起跑完十条宇宙航线。每完成一课盖一枚章，集满 10 枚召唤星际毕业报告。
            </p>
            <div className="sci-codename-picker">
              <span className="sci-control-label">选一个喜欢的星球代号（只存在这台设备上，不用写真名）：</span>
              <div className="sci-chip-group">
                {SCIENCE_CODENAMES.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={prefs.codename === name ? 'is-active' : ''}
                    aria-pressed={prefs.codename === name}
                    onClick={() => saveSciencePrefs({ codename: name })}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="sci-passport-stats">
            <div className="sci-badge-count">
              <span className="sci-mono">{badgeCount} / {SCIENCE_LESSONS.length}</span>
              <small>已收集任务印章</small>
            </div>
            <div className="sci-progress-track" aria-label={`集章进度 ${progressPercent}%`} role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
              <div className="sci-progress-bar" style={{ width: `${Math.max(2, progressPercent)}%` }} />
            </div>
            <div className="sci-stamp-grid">
              {SCIENCE_LESSONS.map((l) => {
                const earned = progress.badges.includes(l.badgeName)
                return (
                  <div key={l.slug} className={`sci-stamp-slot ${earned ? 'is-earned' : ''}`} title={earned ? l.badgeName : `${l.shortTitle}（待解锁）`}>
                    <strong>{String(l.order).padStart(2, '0')}</strong>
                    <span>{earned ? '已盖章' : '待探索'}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="sci-mode-panel">
          <div className="sci-mode-panel-head">
            <h3 className="sci-h3">选择讲解与操作难度（不是年龄锁，随时可换）</h3>
          </div>
          <div className="sci-mode-grid">
            {SCIENCE_AGE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`sci-mode-card ${prefs.ageMode === m.id ? 'is-active' : ''}`}
                aria-pressed={prefs.ageMode === m.id}
                onClick={() => saveSciencePrefs({ ageMode: m.id })}
              >
                <span className="sci-mono sci-mode-ages">{m.ages}</span>
                <strong>{m.label}</strong>
                <span>{m.description}</span>
              </button>
            ))}
          </div>
          <div className={`sci-advanced-toggle-card ${prefs.advanced ? 'is-active' : ''}`}>
            <div>
              <strong>12+ 进阶标签（叠加开关）</strong>
              <p>
                {prefs.advanced
                  ? '已开启：课程里会出现地方太阳时与北京时间、纬度与太阳赤纬参数、额外进阶题等深挖内容。'
                  : '默认关闭：保持主线轻盈。打开后可在任一模式上叠加初中及以上拓展问题（光年、时区、变量控制等）。'}
              </p>
            </div>
            <button
              type="button"
              className={`sci-outline-btn ${prefs.advanced ? 'is-active' : ''}`}
              aria-pressed={prefs.advanced}
              onClick={() => saveSciencePrefs({ advanced: !prefs.advanced })}
            >
              {prefs.advanced ? '关闭 12+ 进阶' : '开启 12+ 进阶标签'}
            </button>
          </div>
        </div>
      </section>

      <section id="sci-route-map" className="sci-step-section">
        <div className="sci-step-head">
          <span className="sci-step-num">10</span>
          <div>
            <span className="sci-step-kicker">十课宇宙航线 · 按空间尺度递进</span>
            <h2 className="sci-h2">从脚下影子，一路走到宇宙边缘</h2>
          </div>
        </div>

        <div className="sci-toolbar-row sci-filter-row">
          <div className="sci-chip-group" role="group" aria-label="课程列表筛选">
            <button type="button" className={filter === 'all' ? 'is-active' : ''} onClick={() => setFilter('all')}>
              全部 10 课
            </button>
            <button type="button" className={filter === 'recommended' ? 'is-active' : ''} onClick={() => setFilter('recommended')}>
              当前模式推荐
            </button>
            <button type="button" className={filter === 'available' ? 'is-active' : ''} onClick={() => setFilter('available')}>
              已上线可学
            </button>
          </div>
          <span className="sci-mini-note">未上线课程可点开查看每一步的开发内容与技术蓝图</span>
        </div>

        <div className="sci-lessons-grid">
          {filteredLessons.map((lesson) => {
            const available = lesson.status === 'available'
            const recommended = lesson.recommendedModes.includes(prefs.ageMode)
            return (
              <Link key={lesson.slug} to={`/science/${lesson.slug}`} className={`sci-lesson-card ${available ? 'is-available' : ''}`}>
                <div className="sci-lesson-card-top">
                  <span className="sci-mono sci-lesson-order">{String(lesson.order).padStart(2, '0')}</span>
                  <div className="sci-card-badges">
                    <span className={`sci-status-pill ${available ? 'is-live' : ''}`}>
                      {available ? '已上线 · 可探索' : '开发蓝图 · 规划中'}
                    </span>
                    {recommended && <span className="sci-rec-tag">本模式推荐</span>}
                  </div>
                </div>
                <h3 className="sci-h3">{lesson.title}</h3>
                <p className="sci-lesson-sub">{lesson.subtitle}</p>
                <p className="sci-core-question">「{lesson.coreQuestion}」</p>
                <div className="sci-meta-chips">
                  {lesson.tags.slice(0, 2).map((t) => (
                    <span key={t} className="sci-chip">{t}</span>
                  ))}
                </div>
                <div className="sci-lesson-card-foot">
                  <span>{lesson.audienceLabel}</span>
                  <strong>{available ? '进入课程 →' : '查看蓝图 →'}</strong>
                </div>
              </Link>
            )
          })}
        </div>
      </section>
    </ScienceShell>
  )
}
