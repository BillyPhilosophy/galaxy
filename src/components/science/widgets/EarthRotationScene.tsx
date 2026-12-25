import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useLoader, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { AdditiveBlending, BackSide, Color, SRGBColorSpace, TextureLoader, Vector3 } from 'three'

interface EarthRotationSceneProps {
  hour: number
  latitudeDeg: number
  inView: boolean
  theme: 'observatory' | 'picturebook'
  compact?: boolean
}

const EARTH_RADIUS = 1.15

function CameraFitter() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = Math.max(0.3, size.width / Math.max(1, size.height))
    const halfFovTan = Math.tan(((38 * Math.PI) / 180) / 2)
    const distance = Math.max(6.6, 3.1 / (halfFovTan * aspect))
    const dir = new Vector3(3.6, 2.3, 4.4).normalize()
    camera.position.copy(dir.multiplyScalar(distance))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }, [camera, size.width, size.height])
  return null
}

function RotationRing() {
  const arrows = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]
  return (
    <group rotation={[0.18, 0, 0.12]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[EARTH_RADIUS + 0.24, 0.008, 8, 96]} />
        <meshBasicMaterial color="#6ec3f4" transparent opacity={0.65} />
      </mesh>
      {arrows.map((angle) => {
        const r = EARTH_RADIUS + 0.24
        const x = r * Math.cos(angle)
        const z = r * Math.sin(angle)
        return (
          <group key={angle} position={[x, 0, z]} rotation={[0, angle + Math.PI / 2, 0]}>
            <mesh rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.045, 0.13, 12]} />
              <meshBasicMaterial color="#6ec3f4" transparent opacity={0.85} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function EarthGlobe({ hour, latitudeDeg, compact }: Pick<EarthRotationSceneProps, 'hour' | 'latitudeDeg' | 'compact'>) {
  const texture = useLoader(TextureLoader, '/textures/earth.png')
  texture.colorSpace = SRGBColorSpace

  const latRad = (latitudeDeg * Math.PI) / 180
  const markerPosition = useMemo(
    () => [EARTH_RADIUS * Math.cos(latRad) * 1.012, EARTH_RADIUS * Math.sin(latRad) * 1.012, 0] as const,
    [latRad],
  )
  const rotationY = ((hour - 12) * Math.PI) / 180
  const raysZ = compact ? [0] : [-0.48, 0, 0.48]

  return (
    <group>
      <group rotation={[0, rotationY, 0]}>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS, 64, 48]} />
          <meshStandardMaterial map={texture} roughness={0.82} metalness={0.04} />
        </mesh>
        <mesh>
          <sphereGeometry args={[EARTH_RADIUS * 1.035, 48, 32]} />
          <meshBasicMaterial
            color="#5db6ff"
            transparent
            opacity={0.14}
            side={BackSide}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        <mesh position={markerPosition}>
          <sphereGeometry args={[0.055, 20, 20]} />
          <meshBasicMaterial color="#ff5d47" />
        </mesh>
        <group position={markerPosition} rotation={[0, 0, latRad - Math.PI / 2]}>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.3, 10]} />
            <meshBasicMaterial color="#ffd166" />
          </mesh>
          <mesh position={[0.05, 0.27, 0]}>
            <boxGeometry args={[0.1, 0.07, 0.012]} />
            <meshBasicMaterial color="#ff5d47" />
          </mesh>
        </group>
      </group>

      <mesh>
        <cylinderGeometry args={[0.009, 0.009, 3.05, 10]} />
        <meshBasicMaterial color="#f0c56e" />
      </mesh>
      <mesh position={[0, 1.6, 0]}>
        <coneGeometry args={[0.05, 0.13, 14]} />
        <meshBasicMaterial color="#f0c56e" />
      </mesh>
      <mesh position={[0, -1.6, 0]} rotation={[0, 0, Math.PI]}>
        <coneGeometry args={[0.05, 0.13, 14]} />
        <meshBasicMaterial color="#f0c56e" />
      </mesh>

      {raysZ.map((zPos) => (
        <group key={zPos} position={[0, 0, zPos]}>
          <mesh position={[2.35, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.011, 0.011, 1.45, 10]} />
            <meshBasicMaterial color="#ffd166" />
          </mesh>
          <mesh position={[1.58, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.05, 0.16, 14]} />
            <meshBasicMaterial color="#ffd166" />
          </mesh>
        </group>
      ))}

      <RotationRing />
    </group>
  )
}

export default function EarthRotationScene({
  hour,
  latitudeDeg,
  inView,
  theme,
  compact = false,
}: EarthRotationSceneProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const bgColor = useMemo(() => new Color(theme === 'observatory' ? '#091222' : '#cfe5fa'), [theme])

  return (
    <div className={`sci-earth-canvas-box ${compact ? 'is-compact' : ''}`} ref={wrapperRef}>
      <Canvas
        camera={{ position: [3.6, 2.3, 4.4], fov: 38 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, powerPreference: 'default' }}
        frameloop={inView ? 'demand' : 'never'}
      >
        <color attach="background" args={[bgColor]} />
        <CameraFitter />
        <ambientLight intensity={0.36} />
        <hemisphereLight args={['#9fd0ff', '#1c2b44', 0.35]} />
        <directionalLight position={[10, 1.6, 0]} intensity={2.5} />
        <EarthGlobe hour={hour} latitudeDeg={latitudeDeg} compact={compact} />
        <OrbitControls enableZoom={false} enablePan={false} minDistance={4} maxDistance={12} />
      </Canvas>
    </div>
  )
}

export function EarthRotationFallback({ hour }: { hour: string }) {
  return (
    <div className="sci-earth-fallback" role="status">
      <svg viewBox="0 0 360 240" aria-hidden="true">
        <circle cx="180" cy="120" r="76" fill="#2d7bb8" stroke="#e2b36a" strokeWidth="1.5" />
        <line x1="180" y1="24" x2="180" y2="216" stroke="#e2b36a" strokeWidth="2" />
        <text x="180" y="20" fill="#e2b36a" fontSize="12" textAnchor="middle">N 自转轴</text>
      </svg>
      <p>当前模型时刻：{hour}</p>
    </div>
  )
}
