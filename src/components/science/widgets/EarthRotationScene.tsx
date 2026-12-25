import { useMemo, useRef } from 'react'
import { Canvas, useLoader } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Color, SRGBColorSpace, TextureLoader, Vector3 } from 'three'

interface EarthRotationSceneProps {
  hour: number
  latitudeDeg: number
  inView: boolean
  theme: 'observatory' | 'picturebook'
}

const EARTH_RADIUS = 1.2
const SUN_POSITION = new Vector3(10, 1.4, 0)

function EarthGlobe({ hour, latitudeDeg }: Pick<EarthRotationSceneProps, 'hour' | 'latitudeDeg'>) {
  const texture = useLoader(TextureLoader, '/textures/earth.png')
  texture.colorSpace = SRGBColorSpace

  const markerPosition = useMemo(() => {
    const latRad = (latitudeDeg * Math.PI) / 180
    return [
      (EARTH_RADIUS + 0.015) * Math.cos(latRad),
      (EARTH_RADIUS + 0.015) * Math.sin(latRad),
      0,
    ] as const
  }, [latitudeDeg])

  const rotationY = ((hour - 12) * Math.PI) / 180

  return (
    <group>
      <group rotation={[0, rotationY, 0]}>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS, 48, 32]} />
          <meshStandardMaterial map={texture} roughness={0.85} metalness={0.05} />
        </mesh>

        <mesh position={markerPosition}>
          <sphereGeometry args={[0.065, 16, 16]} />
          <meshBasicMaterial color="#ff5d47" />
        </mesh>

        <mesh
          position={[markerPosition[0] * 1.16, markerPosition[1] * 1.16, markerPosition[2]]}
          rotation={[0, 0, -latitudeDeg * (Math.PI / 180)]}
        >
          <cylinderGeometry args={[0.012, 0.012, 0.42, 8]} />
          <meshBasicMaterial color="#ffd166" />
        </mesh>

        <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[EARTH_RADIUS + 0.03, 0.005, 6, 96]} />
          <meshBasicMaterial color="#7cc4e4" transparent opacity={0.55} />
        </mesh>
      </group>

      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.009, 0.009, 3.2, 8]} />
        <meshBasicMaterial color="#e2b36a" />
      </mesh>
      <mesh position={[0, 1.75, 0]}>
        <coneGeometry args={[0.05, 0.14, 12]} />
        <meshBasicMaterial color="#e2b36a" />
      </mesh>
      <mesh position={[0, -1.75, 0]}>
        <coneGeometry args={[0.05, 0.14, 12]} />
        <meshBasicMaterial color="#e2b36a" />
      </mesh>

      {[-0.55, 0, 0.55].map((yOffset) => (
        <group key={yOffset} position={[0, yOffset, 0]}>
          <mesh position={[3.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.01, 0.01, 2.7, 8]} />
            <meshBasicMaterial color="#ffd166" transparent opacity={0.85} />
          </mesh>
          <mesh position={[1.78, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.045, 0.15, 12]} />
            <meshBasicMaterial color="#ffd166" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export default function EarthRotationScene({ hour, latitudeDeg, inView, theme }: EarthRotationSceneProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const bgColor = useMemo(() => new Color(theme === 'observatory' ? '#0b1220' : '#dcebfa'), [theme])

  return (
    <div className="sci-earth-canvas-box" ref={wrapperRef}>
      <Canvas
        camera={{ position: [3.5, 2.2, 4.5], fov: 38 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'default' }}
        frameloop={inView ? 'demand' : 'never'}
      >
        <color attach="background" args={[bgColor]} />
        <ambientLight intensity={0.28} />
        <directionalLight position={[SUN_POSITION.x, SUN_POSITION.y, SUN_POSITION.z]} intensity={2.4} />
        <EarthGlobe hour={hour} latitudeDeg={latitudeDeg} />
        <OrbitControls enableZoom={false} enablePan={false} minDistance={4} maxDistance={9} />
      </Canvas>
      <div className="sci-earth-overlay-label sci-earth-label-sun">← 平行太阳光（示意方向）</div>
      <div className="sci-earth-overlay-label sci-earth-label-flag">黄色立杆 + 红点是观测站</div>
      <div className="sci-earth-overlay-label sci-earth-label-axis">金色轴线 = 自转轴（上北）</div>
    </div>
  )
}

export function EarthRotationFallback({ hour }: { hour: string }) {
  return (
    <div className="sci-earth-fallback" role="status">
      <svg viewBox="0 0 360 240" aria-hidden="true">
        <defs>
          <linearGradient id="sci-fallback-daynight" x1="0" x2="1">
            <stop offset="45%" stopColor="#3f8fd2" />
            <stop offset="55%" stopColor="#162c48" />
          </linearGradient>
        </defs>
        <circle cx="180" cy="120" r="76" fill="url(#sci-fallback-daynight)" stroke="#e2b36a" strokeWidth="1.5" />
        <line x1="180" y1="24" x2="180" y2="216" stroke="#e2b36a" strokeWidth="2" />
        <line x1="310" y1="80" x2="245" y2="80" stroke="#ffd166" strokeWidth="3" />
        <line x1="310" y1="120" x2="258" y2="120" stroke="#ffd166" strokeWidth="3" />
        <line x1="310" y1="160" x2="245" y2="160" stroke="#ffd166" strokeWidth="3" />
        <text x="302" y="55" fill="currentColor" fontSize="13" textAnchor="end">太阳光</text>
        <text x="180" y="20" fill="#e2b36a" fontSize="12" textAnchor="middle">N 自转轴</text>
      </svg>
      <p>当前环境未开启 3D 图形加速，已切换为静态光照示意图。当前模型时刻：{hour}，下方文字与 2D 观测台仍可正常使用。</p>
    </div>
  )
}
