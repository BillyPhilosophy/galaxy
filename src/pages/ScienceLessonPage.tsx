import { Suspense, lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import ScienceShell from '../components/science/ScienceShell'
import { SCIENCE_LESSONS, findScienceLesson, type ScienceLessonMeta } from '../data/science'

const LESSON_COMPONENTS: Record<
  string,
  LazyExoticComponent<ComponentType<{ lesson: ScienceLessonMeta }>>
> = {
  'day-and-night': lazy(() => import('../components/science/lessons/DayNightLesson')),
}

export default function ScienceLessonPage() {
  const { id } = useParams()
  const lesson = findScienceLesson(id)

  if (!lesson) return <Navigate to="/science" replace />

  const Impl = LESSON_COMPONENTS[lesson.slug]
  if (Impl) {
    return (
      <ScienceShell backTo="/science" backLabel="← 科普专栏" eyebrow={lesson.code} pageTitle={lesson.title}>
        <Suspense
          fallback={
            <div className="sci-panel-card sci-loading-card" role="status">
              正在准备这节课的实验器材与观测模型…
            </div>
          }
        >
          <Impl lesson={lesson} />
        </Suspense>
      </ScienceShell>
    )
  }

  const index = SCIENCE_LESSONS.findIndex((l) => l.slug === lesson.slug)
  const prev = index > 0 ? SCIENCE_LESSONS[index - 1] : null
  const next = index < SCIENCE_LESSONS.length - 1 ? SCIENCE_LESSONS[index + 1] : null

  return (
    <ScienceShell backTo="/science" backLabel="← 科普专栏" eyebrow={lesson.code} pageTitle={`${lesson.shortTitle}（开发蓝图）`}>
      <section className="sci-hero sci-hero--lesson">
        <div className="sci-eyebrow">{lesson.code} · 课程开发蓝图</div>
        <h1 className="sci-title">{lesson.title}</h1>
        <p className="sci-subtitle">{lesson.subtitle}</p>
        <div className="sci-meta-chips">
          <span className="sci-status-pill">开发规划中 · 蓝图预览</span>
          <span className="sci-chip-strong">{lesson.audienceLabel}</span>
          <span className="sci-chip">{lesson.durationLabel}</span>
        </div>
      </section>

      <div className="sci-lesson-body">
        <section className="sci-step-section">
          <div className="sci-panel-card sci-blueprint-intro">
            <span className="sci-tag">核心驱动问题</span>
            <h2 className="sci-h2">「{lesson.coreQuestion}」</h2>
            <p className="sci-body-text">
              这一课目前处于课程研发排期阶段，下面列出已经确定的五步教学结构、每步开发内容与准备采用的技术路线，方便家长提前了解，也方便研发团队对照实现。
            </p>
          </div>
        </section>

        <section className="sci-step-section">
          <div className="sci-step-head">
            <span className="sci-step-num">5E</span>
            <div>
              <span className="sci-step-kicker">每步开发内容与交互形式</span>
              <h2 className="sci-h2">五步开发规划</h2>
            </div>
          </div>
          <div className="sci-blueprint-grid">
            {lesson.blueprint.map((b) => (
              <article key={b.stepLabel} className="sci-panel-card sci-blueprint-card">
                <span className="sci-mono sci-mini-note">{b.stepLabel}</span>
                <h3 className="sci-h3">{b.title}</h3>
                <p className="sci-body-text">{b.detail}</p>
                <span className="sci-tech-tag">拟用技术：{b.tech}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="sci-step-section">
          <div className="sci-cards-grid sci-cards-grid--two">
            <div className="sci-panel-card">
              <span className="sci-tag">重点纠正的迷思概念</span>
              <ul className="sci-list">
                {lesson.misconceptions.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
            <div className="sci-panel-card">
              <span className="sci-tag">拟用跨技术组合</span>
              <div className="sci-meta-chips">
                {lesson.plannedTech.map((t) => (
                  <span key={t} className="sci-chip">{t}</span>
                ))}
              </div>
              <p className="sci-mini-note" style={{ marginTop: 12 }}>
                完整科学红线、打印手工方案与验收标准见仓库根目录《科普专栏开发大纲.md》。
              </p>
            </div>
          </div>
        </section>

        <div className="sci-panel-card sci-blueprint-cta">
          <div>
            <h3 className="sci-h3">想现在就开始上课？</h3>
            <p className="sci-body-text">第 1 课「白天黑夜从哪里来」已经完整开放，可以先体验预测、双视图实验、观测打印和集章全流程。</p>
          </div>
          <Link to="/science/day-and-night" className="sci-btn-accent sci-btn-link">去体验第 1 课 →</Link>
        </div>

        <div className="sci-bottom-nav">
          {prev ? <Link to={`/science/${prev.slug}`} className="sci-outline-btn sci-btn-link">← 上一课：{prev.shortTitle}</Link> : <Link to="/science" className="sci-outline-btn sci-btn-link">← 回专栏目录</Link>}
          {next ? <Link to={`/science/${next.slug}`} className="sci-outline-btn sci-btn-link">下一课：{next.shortTitle} →</Link> : <Link to="/science/day-and-night" className="sci-outline-btn sci-btn-link">回第 1 课正式内容 →</Link>}
        </div>
      </div>
    </ScienceShell>
  )
}
