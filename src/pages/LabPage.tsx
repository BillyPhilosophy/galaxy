import { Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import SceneCanvas from '../components/SceneCanvas'
import Viewfinder from '../components/Viewfinder'
import { useIsMobile } from '../hooks/use-mobile'
import LabScene from '../components/lab/LabScene'
import type { EncounterInfo } from '../components/lab/LabScene'
import { LAB_CHAPTERS } from '../components/lab/data'

export default function LabPage() {
  const [encounter, setEncounter] = useState<EncounterInfo | null>(null)
  const isMobile = useIsMobile()
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <div className="lab-page">
      <SceneCanvas
        camera={{ position: [0, 0, 0], fov: 60, near: 0.1, far: 1600 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        fallbackTitle="COSMIC LAB // STATIC PREVIEW"
        fallbackVariant="galaxy"
      >
        <Suspense fallback={null}>
          <LabScene onEncounter={setEncounter} isMobile={isMobile} />
        </Suspense>
      </SceneCanvas>
      <Viewfinder />
      <div className="hud chapter-top">
        <Link to="/" className="scale-back">
          ← 返回首页
        </Link>
        <div className="scale-title">
          宇宙实验室
          <small className="mono">COSMIC LAB · 星系巡航</small>
        </div>
      </div>
      {encounter && (
        <div className="hud lab-nameplate panel on">
          <div className="lab-nameplate-name">{encounter.name}</div>
          <div className="lab-nameplate-en mono">{encounter.en}</div>
          <div className="lab-nameplate-fact">{encounter.fact}</div>
        </div>
      )}
      <div className="hud lab-cards">
        {LAB_CHAPTERS.map((c, i) => (
          <Link key={c.id} to={`/lab/${c.id}`} className={`lab-card panel lab-card--${c.status}`}>
            <span className="lab-card-tag mono">
              {c.status === 'available'
                ? `实验 ${String(i + 1).padStart(2, '0')}`
                : c.status === 'wip'
                  ? '建设中'
                  : '规划中 · 敬请期待'}
            </span>
            <span className="lab-card-name">{c.name}</span>
            <span className="lab-card-en mono">{c.nameEn}</span>
            <span className="lab-card-teaser">{c.teaser}</span>
            <span className="lab-card-cta">开始实验 →</span>
          </Link>
        ))}
        <div className="lab-card lab-card--ghost panel" aria-disabled="true">
          <span className="lab-card-tag mono">规划中 · 敬请期待</span>
          <span className="lab-card-name">更多宇宙实验筹备中</span>
          <span className="lab-card-en mono">UPCOMING SIMULATIONS</span>
          <span className="lab-card-teaser">新的引力与天体实验正在准备</span>
        </div>
      </div>
    </div>
  )
}
