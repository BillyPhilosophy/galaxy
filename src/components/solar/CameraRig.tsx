import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { focusDistance, moonHostId } from '../../data/planets'
import { useStore } from '../../store'
import { bodyRegistry } from './registry'
import { usePrefersReducedMotion } from '../../utils/motion'

const DEFAULT_POS = new THREE.Vector3(0, 42, 88)
const ORIGIN = new THREE.Vector3(0, 0, 0)

export default function CameraRig() {
  const selectedId = useStore((s) => s.selectedId)
  const viewResetTick = useStore((s) => s.viewResetTick)
  const reducedMotion = usePrefersReducedMotion()
  const lastResetTick = useRef(viewResetTick)
  const prevSelected = useRef<string | null>(selectedId)
  const returning = useRef(false)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const desired = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const controls = state.controls as unknown as {
      target: THREE.Vector3
      update: () => void
    } | null
    if (!controls) return

    if (viewResetTick !== lastResetTick.current) {
      lastResetTick.current = viewResetTick
      returning.current = true
    }
    if (prevSelected.current && !selectedId) returning.current = true
    prevSelected.current = selectedId

    if (reducedMotion) {
      if (selectedId) {
        const focusId = moonHostId(selectedId) ?? selectedId
        const g = bodyRegistry.get(focusId)
        if (g) {
          g.getWorldPosition(tmp)
          const offset = state.camera.position.clone().sub(tmp)
          if (offset.lengthSq() < 1e-6) offset.set(0, 0.4, 1)
          offset.normalize().multiplyScalar(focusDistance(focusId))
          controls.target.copy(tmp)
          state.camera.position.copy(tmp).add(offset)
          controls.update()
        }
      } else {
        controls.target.copy(ORIGIN)
        state.camera.position.copy(DEFAULT_POS)
        controls.update()
      }
      returning.current = false
      return
    }

    const k = 1 - Math.exp(-3 * Math.min(delta, 0.1))

    if (selectedId) {
      returning.current = false
      const focusId = moonHostId(selectedId) ?? selectedId
      const g = bodyRegistry.get(focusId)
      if (!g) return
      g.getWorldPosition(tmp)
      controls.target.lerp(tmp, k)
      desired.copy(state.camera.position).sub(tmp)
      if (desired.lengthSq() < 1e-6) desired.set(0, 0.4, 1)
      desired.normalize().multiplyScalar(focusDistance(focusId)).add(tmp)
      state.camera.position.lerp(desired, k * 0.85)
      controls.update()
      return
    }

    if (returning.current) {
      controls.target.lerp(ORIGIN, k)
      state.camera.position.lerp(DEFAULT_POS, k)
      if (state.camera.position.distanceTo(DEFAULT_POS) < 0.6) returning.current = false
      controls.update()
      return
    }

    controls.target.lerp(ORIGIN, k * 0.5)
  })

  return null
}
