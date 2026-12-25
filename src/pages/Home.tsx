import { Suspense, useEffect, useState } from 'react'
import Scene from '../components/solar/Scene'
import Header from '../components/hud/Header'
import PlanetNav from '../components/hud/PlanetNav'
import ControlBar from '../components/hud/ControlBar'
import InfoPanel from '../components/hud/InfoPanel'
import Hint from '../components/hud/Hint'
import SceneCanvas from '../components/SceneCanvas'
import Viewfinder from '../components/Viewfinder'
import { useStore } from '../store'
import { ALL_BODIES } from '../data/planets'

export default function Home() {
  const [webglFallback, setWebglFallback] = useState(false)
  const selectedId = useStore((s) => s.selectedId)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      const store = useStore.getState()

      if (e.key === 'Escape') {
        store.resetView()
        return
      }
      if (e.key === ' ') {
        if (target?.closest('button, a, [role="button"]')) return
        e.preventDefault()
        store.setPaused(!store.paused)
        return
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        const idx = ALL_BODIES.findIndex((b) => b.id === store.selectedId)
        const dir = e.key === 'ArrowRight' ? 1 : -1
        const nextIdx = idx === -1 ? (dir === 1 ? 0 : ALL_BODIES.length - 1) : (idx + dir + ALL_BODIES.length) % ALL_BODIES.length
        store.select(ALL_BODIES[nextIdx].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={`app${selectedId ? ' app--panel-open' : ''}`}>
      <SceneCanvas
        camera={{ position: [0, 42, 88], fov: 45, near: 0.1, far: 1200 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        onPointerMissed={() => useStore.getState().select(null)}
        fallbackTitle="SOLAR SYSTEM // STATIC PREVIEW"
        onFallbackChange={setWebglFallback}
      >
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </SceneCanvas>
      <Viewfinder />
      <Header />
      <PlanetNav />
      <ControlBar webglFallback={webglFallback} />
      <InfoPanel />
      {!webglFallback && <Hint />}
    </div>
  )
}
