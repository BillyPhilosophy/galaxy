import { Component, Suspense, useCallback, useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'

type CanvasProps = ComponentProps<typeof Canvas>

interface SceneCanvasProps {
  children: ReactNode
  camera?: CanvasProps['camera']
  dpr?: CanvasProps['dpr']
  gl?: CanvasProps['gl']
  onPointerMissed?: CanvasProps['onPointerMissed']
  onCreated?: CanvasProps['onCreated']
  fallbackTitle?: string
  fallbackVariant?: 'orbits' | 'galaxy' | 'starfield'
  onFallbackChange?: (failed: boolean) => void
}

function probeWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (!gl) return false
    const loseExt = gl.getExtension('WEBGL_lose_context')
    loseExt?.loseContext()
    return true
  } catch {
    return false
  }
}

function SceneLoading({ label }: { label: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 4000)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="scene-loading" role="status">
      <div className="scene-loading-text mono">{label}</div>
      <div className="scene-loading-track">
        <div className="scene-loading-bar" />
      </div>
      {slow && <div className="scene-loading-slow">首次加载正在生成程序化贴图，请稍候…</div>}
    </div>
  )
}

interface FallbackProps {
  reason: string
  title: string
  variant: 'orbits' | 'galaxy' | 'starfield'
  onRetry?: () => void
}

function SceneFallback({ reason, title, variant, onRetry }: FallbackProps) {
  return (
    <div className={`scene-fallback scene-fallback--${variant}`} role="status">
      <div className="scene-fallback-poster" aria-hidden="true">
        <svg viewBox="0 0 600 600" className="scene-fallback-art">
          <circle cx="300" cy="300" r="250" className="fallback-ring" />
          <circle cx="300" cy="300" r="185" className="fallback-ring fallback-ring--dash" />
          <circle cx="300" cy="300" r="120" className="fallback-ring" />
          {variant === 'orbits' && (
            <>
              <circle cx="300" cy="115" r="4" className="fallback-body" />
              <circle cx="485" cy="300" r="6" className="fallback-body fallback-body--gold" />
              <circle cx="185" cy="300" r="3" className="fallback-body" />
            </>
          )}
          <path d="M270 300h60M300 270v60" className="fallback-cross" />
        </svg>
        <div className="scene-fallback-label mono">{title}</div>
      </div>
      <div className="scene-fallback-banner panel">
        <span className="scene-fallback-banner-text">{reason}</span>
        {onRetry && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            重试加载
          </button>
        )}
      </div>
    </div>
  )
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onFail?: () => void },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch() {
    this.props.onFail?.()
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

const DEFAULT_REASON =
  '当前浏览器未开启 WebGL（硬件加速）或 3D 场景初始化失败，已切换为静态预览；页面中的文字与参数仍可正常浏览。'

export default function SceneCanvas({
  children,
  camera,
  dpr = [1, 2],
  gl,
  onPointerMissed,
  onCreated,
  fallbackTitle = 'DEEP SPACE OBSERVATION',
  fallbackVariant = 'orbits',
  onFallbackChange,
}: SceneCanvasProps) {
  const [retry, setRetry] = useState(0)
  const [supported, setSupported] = useState(probeWebGL)
  const [failed, setFailed] = useState(!supported)
  const [hidden, setHidden] = useState(() => document.hidden)
  const [lostReason, setLostReason] = useState<string | null>(null)

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    onFallbackChange?.(failed || !!lostReason)
  }, [failed, lostReason, onFallbackChange])

  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = String(e.reason?.message || e.reason || '')
      if (/WebGL|context|WebGLRenderer|graphics/i.test(msg)) {
        e.preventDefault()
        setFailed(true)
      }
    }
    window.addEventListener('unhandledrejection', onRejection)
    return () => window.removeEventListener('unhandledrejection', onRejection)
  }, [])

  const handleRetry = useCallback(() => {
    const ok = probeWebGL()
    setLostReason(null)
    setFailed(!ok)
    setSupported(ok)
    setRetry((n) => n + 1)
  }, [])

  const isFallback = failed || !!lostReason || !supported

  return (
    <div className="scene-stage">
      {isFallback ? (
        <SceneFallback
          reason={lostReason ?? DEFAULT_REASON}
          title={fallbackTitle}
          variant={fallbackVariant}
          onRetry={handleRetry}
        />
      ) : (
        <CanvasErrorBoundary
          key={retry}
          onFail={() => setFailed(true)}
          fallback={<SceneFallback reason={DEFAULT_REASON} title={fallbackTitle} variant={fallbackVariant} onRetry={handleRetry} />}
        >
          <Suspense fallback={<SceneLoading label={`${fallbackTitle} · INITIALIZING`} />}>
            <Canvas
              camera={camera}
              dpr={dpr}
              gl={{ antialias: true, alpha: false, powerPreference: 'high-performance', ...gl }}
              frameloop={hidden ? 'never' : 'always'}
              onPointerMissed={onPointerMissed}
              onCreated={(state) => {
                onCreated?.(state)
                const el = state.gl.domElement
                el.addEventListener('webglcontextlost', onContextLost, false)
              }}
            >
              {children}
            </Canvas>
          </Suspense>
        </CanvasErrorBoundary>
      )}
    </div>
  )

  function onContextLost(e: Event) {
    e.preventDefault()
    setLostReason('图形上下文已丢失（可能是显卡休眠或资源紧张），已暂时切换为静态预览。点击「重试加载」可重新初始化场景。')
  }
}

