import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Link, useNavigate } from 'react-router'
import * as THREE from 'three'
import { SCALE_BODIES, SCALE_POSITIONS } from '../data/scale'
import type { ScaleBody } from '../data/scale'
import SceneCanvas from '../components/SceneCanvas'
import Viewfinder from '../components/Viewfinder'
import { CrosshairMark } from '../components/hud/HudPanel'
import { usePrefersReducedMotion } from '../utils/motion'

const MAX_T = SCALE_BODIES.length - 1
const FIT = 4.2

function Rig({ tRef, reducedMotion }: { tRef: RefObject<number>; reducedMotion: boolean }) {
  const smooth = useRef(0)
  const look = useMemo(() => new THREE.Vector3(), [])

  useFrame((state) => {
    const camera = state.camera as THREE.PerspectiveCamera
    if (reducedMotion) smooth.current = tRef.current
    else smooth.current += (tRef.current - smooth.current) * 0.08
    const t = THREE.MathUtils.clamp(smooth.current, 0, MAX_T)
    const i = Math.min(Math.floor(t), MAX_T - 1)
    const e = (t - i) ** 2 * (3 - 2 * (t - i))
    const x = THREE.MathUtils.lerp(SCALE_POSITIONS[i], SCALE_POSITIONS[i + 1], e)
    const d = Math.exp(
      THREE.MathUtils.lerp(
        Math.log(SCALE_BODIES[i].radius * FIT),
        Math.log(SCALE_BODIES[i + 1].radius * FIT),
        e,
      ),
    )
    const radiusNow = d / FIT
    look.set(x, -radiusNow * 0.32, 0)
    camera.position.set(x, d * 0.22 - radiusNow * 0.1, d)
    camera.lookAt(look)
    camera.near = Math.max(d / 500, 0.01)
    camera.far = d * 8 + SCALE_POSITIONS[MAX_T] + SCALE_BODIES[MAX_T].radius * 4
    camera.updateProjectionMatrix()
  })
  return null
}

function BodyMesh({ body, x }: { body: ScaleBody; x: number }) {
  const meshRef = useRef<THREE.Mesh>(null!)
  const raw = useTexture(body.texture ?? '/textures/glow.png')
  const glow = useTexture('/textures/glow.png')

  const tex = useMemo(() => {
    const t = raw.clone()
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [raw])

  useFrame((_, delta) => {
    meshRef.current.rotation.y += Math.min(delta, 0.1) * 0.05
  })

  return (
    <group position={[x, 0, 0]}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[body.radius, 64, 64]} />
        <meshBasicMaterial
          map={body.texture ? tex : undefined}
          color={body.texture ? '#ffffff' : body.color}
          toneMapped={false}
        />
      </mesh>
      {body.star && (
        <>
          <sprite scale={[body.radius * 4.6, body.radius * 4.6, 1]}>
            <spriteMaterial
              map={glow}
              color={body.color}
              transparent
              opacity={0.5}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
          <sprite scale={[body.radius * 8.5, body.radius * 8.5, 1]}>
            <spriteMaterial
              map={glow}
              color={body.color}
              transparent
              opacity={0.15}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </>
      )}
    </group>
  )
}

export default function StoryScale() {
  const [t, setT] = useState(0)
  const tRef = useRef(0)
  const trackRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const navigate = useNavigate()
  const reducedMotion = usePrefersReducedMotion()

  const apply = useCallback((v: number) => {
    const c = THREE.MathUtils.clamp(v, 0, MAX_T)
    tRef.current = c
    setT(c)
  }, [])

  const applyFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      // 节点圆心分布在轨道的 10% ~ 90% 处
      const ratio = (clientX - rect.left - rect.width * 0.1) / (rect.width * 0.8)
      apply(ratio * MAX_T)
    },
    [apply],
  )

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      apply(tRef.current + e.deltaY * 0.0014)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        apply(Math.round(tRef.current) + 1)
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        apply(Math.round(tRef.current) - 1)
      }
      if (e.key === 'Escape') navigate('/story')
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
    }
  }, [apply, navigate])

  const activeIndex = Math.round(t)
  const current = SCALE_BODIES[activeIndex]
  const progressRatio = t / MAX_T

  return (
    <div className="scale-page">
      <div className="scale-stars" />
      <SceneCanvas
        camera={{ position: [0, 1, FIT], fov: 45, near: 0.001, far: 2000000 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
        fallbackTitle="LADDER OF SCALE // STATIC PREVIEW"
      >
        <Suspense fallback={null}>
          <Rig tRef={tRef} reducedMotion={reducedMotion} />
          {SCALE_BODIES.map((b, i) => (
            <BodyMesh key={b.id} body={b} x={SCALE_POSITIONS[i]} />
          ))}
        </Suspense>
      </SceneCanvas>
      <Viewfinder />
      <div className="scale-hud scale-top">
        <Link to="/story" className="scale-back">
          ← 时间轴
        </Link>
        <div className="scale-title">
          尺度阶梯
          <small className="mono">LADDER OF SCALE</small>
        </div>
      </div>

      <div className="scale-hud scale-bottom panel">
        <div className="scale-info-row">
          <div className="scale-card">
            <div className="scale-name">
              {current.name}
              <span className="scale-en">{current.nameEn}</span>
            </div>
            <div className="scale-note">{current.note}</div>
          </div>
          <div className="scale-km">
            <span className="scale-km-label mono">RADIUS</span>
            <span className="scale-km-val mono">{current.radiusText}</span>
          </div>
        </div>

        <div
          ref={trackRef}
          className="scale-track"
          role="group"
          aria-label="尺度天体刻度"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button')) return
            draggingRef.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            applyFromClientX(e.clientX)
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) applyFromClientX(e.clientX)
          }}
          onPointerUp={(e) => {
            draggingRef.current = false
            e.currentTarget.releasePointerCapture(e.pointerId)
            apply(Math.round(tRef.current))
          }}
          onPointerCancel={() => {
            draggingRef.current = false
            apply(Math.round(tRef.current))
          }}
        >
          <div className="scale-track-rail" aria-hidden="true">
            <div className="scale-track-fill" style={{ transform: `scaleX(${progressRatio})` }} />
          </div>
          {SCALE_BODIES.map((b, i) => (
            <button
              key={b.id}
              type="button"
              className={`scale-step-node${i === activeIndex ? ' active' : ''}`}
              style={{ left: `${10 + i * 20}%` }}
              aria-pressed={i === activeIndex}
              aria-label={`${b.name}，${b.radiusText}`}
              onClick={() => apply(i)}
            >
              <span className="scale-node-dot" />
              <span className="scale-node-label">{b.name}</span>
            </button>
          ))}
        </div>

        <div className="scale-hint">
          <CrosshairMark />
          <span>滚轮 / ← → 键缩放 · 点击刻度直接跳转</span>
        </div>
      </div>
    </div>
  )
}
