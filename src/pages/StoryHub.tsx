import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EPILOGUE, MAIN_CHAPTERS, MASSIVE_BRANCH, SUN_BRANCH, STORY_CHAPTERS } from '../data/story'
import type { StoryChapter } from '../data/story'
import { readVisitedChapters, STORY_PROGRESS_EVENT } from '../utils/storyProgress'
import { CrosshairMark } from '../components/hud/HudPanel'

function TimelineNode({
  ch,
  branch,
  visited,
}: {
  ch: StoryChapter
  branch?: boolean
  visited?: boolean
}) {
  return (
    <Link to={`/story/${ch.id}`} className={`story-node${branch ? ' story-node--branch' : ''}${visited ? ' story-node--visited' : ''}`}>
      <span className="story-node-dot" style={{ background: ch.color, boxShadow: `0 0 8px 1px ${ch.color}55` }} />
      <span className="story-node-num mono">{ch.num}</span>
      <span className="story-node-body">
        <span className="story-node-title">
          {ch.title}
          <span className="story-node-en">{ch.titleEn}</span>
          {visited && <span className="story-node-read mono">已探索</span>}
        </span>
        <span className="story-node-teaser">{ch.teaser}</span>
      </span>
      <span className="story-node-arrow" aria-hidden="true">→</span>
    </Link>
  )
}

export default function StoryHub() {
  const [visited, setVisited] = useState<string[]>(readVisitedChapters)

  useEffect(() => {
    const sync = () => setVisited(readVisitedChapters())
    sync()
    window.addEventListener(STORY_PROGRESS_EVENT, sync)
    window.addEventListener('focus', sync)
    return () => {
      window.removeEventListener(STORY_PROGRESS_EVENT, sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  const visitedSet = new Set(visited)
  const lastMainIdx = MAIN_CHAPTERS.reduce((acc, ch, i) => (visitedSet.has(ch.id) ? i : acc), -1)
  const railProgress = lastMainIdx >= 0 ? ((lastMainIdx + 0.5) / MAIN_CHAPTERS.length) * 62 : 0

  return (
    <div className="story-page">
      <div className="story-container">
        <div className="story-topbar">
          <Link to="/" className="story-home">
            ← 返回首页
          </Link>
          <Link to="/solar" className="story-solar-link">
            进入太阳系模拟 ↗
          </Link>
        </div>
        <header className="story-head">
          <div className="hud-tag mono story-head-tag">
            <CrosshairMark />
            THE LIFE OF STARS
          </div>
          <h1 className="story-title">宇宙叙事</h1>
          <p className="story-desc">
            从一团冰冷的尘埃，到连光也无法逃脱的深渊——恒星的命运，在出生的那一刻就已被质量写定。
          </p>
          <div className="story-progress-summary mono">
            已探索 {STORY_CHAPTERS.filter((c) => visitedSet.has(c.id)).length} / {STORY_CHAPTERS.length} 章
          </div>
        </header>

        <div className="story-timeline">
          <div className="story-rail-track" aria-hidden="true">
            <div className="story-rail-fill" style={{ height: `${railProgress}%` }} />
          </div>
          {MAIN_CHAPTERS.map((ch) => (
            <TimelineNode key={ch.id} ch={ch} visited={visitedSet.has(ch.id)} />
          ))}

          <Link to="/story/scale" className="story-scale-card">
            <div className="story-scale-tag mono">可交互 · INTERACTIVE</div>
            <div className="story-scale-head">
              <span className="story-scale-title">插曲 · 尺度阶梯</span>
              <span className="story-node-arrow" aria-hidden="true">→</span>
            </div>
            <div className="story-scale-en">LADDER OF SCALE</div>
            <p className="story-scale-teaser">
              从地球出发，一路缩放到 50 亿倍太阳体积——数字会失去感觉，画面不会。
            </p>
          </Link>

          <div className="story-fork">
            <div className="story-fork-label">命运分岔 · 质量决定结局</div>
            <svg className="story-fork-svg" viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true">
              <path d="M300 0 C300 34, 150 26, 150 64" className="story-fork-path-a" />
              <path d="M300 0 C300 34, 450 26, 450 64" className="story-fork-path-b" />
            </svg>
            <div className="story-branches">
              <div className="story-branch">
                <div className="story-branch-label branch-label-a">支线 A · 类日恒星（≤ 8 <span className="unit-symbol">M☉</span>）</div>
                {SUN_BRANCH.map((ch) => (
                  <TimelineNode key={ch.id} ch={ch} branch visited={visitedSet.has(ch.id)} />
                ))}
              </div>
              <div className="story-branch">
                <div className="story-branch-label branch-label-b">支线 B · 大质量恒星（≥ 8 <span className="unit-symbol">M☉</span>）</div>
                {MASSIVE_BRANCH.map((ch) => (
                  <TimelineNode key={ch.id} ch={ch} branch visited={visitedSet.has(ch.id)} />
                ))}
              </div>
            </div>
          </div>

          <TimelineNode ch={EPILOGUE} visited={visitedSet.has(EPILOGUE.id)} />
        </div>
      </div>
    </div>
  )
}
