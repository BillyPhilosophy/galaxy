import * as THREE from 'three'
import { createRng } from './noise'

type Vec3 = [number, number, number]

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s]
}
function len(a: Vec3) {
  return Math.hypot(a[0], a[1], a[2])
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}
function norm(a: Vec3): Vec3 {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

function midpointDisplacement(a: Vec3, b: Vec3, depth: number, roughness: number, rng: () => number): Vec3[] {
  let pts: Vec3[] = [a, b]
  for (let d = 0; d < depth; d++) {
    const next: Vec3[] = [pts[0]]
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]
      const p1 = pts[i + 1]
      const seg = sub(p1, p0)
      const segLen = len(seg)
      const dir = scale(seg, 1 / Math.max(segLen, 1e-5))
      const helper: Vec3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      const u = norm(cross(dir, helper))
      const v = norm(cross(dir, u))
      const ou = (rng() + rng() - 1) * segLen * roughness
      const ov = (rng() + rng() - 1) * segLen * roughness
      const mid = add(scale(add(p0, p1), 0.5), add(scale(u, ou), scale(v, ov)))
      next.push(mid, p1)
    }
    pts = next
  }
  return pts
}

interface Polyline {
  pts: Vec3[]
  r0: number
  r1: number
}

function buildTubeGeometry(lines: Polyline[]): THREE.BufferGeometry {
  const radial = 5
  const positions: number[] = []
  const dirs: Vec3[] = []
  for (let i = 0; i < radial; i++) {
    const a = (i / radial) * Math.PI * 2
    dirs.push([Math.cos(a), Math.sin(a), 0])
  }

  for (const line of lines) {
    const pts = line.pts
    const rings: Vec3[][] = []
    const n = pts.length
    for (let i = 0; i < n; i++) {
      const pPrev = pts[Math.max(0, i - 1)]
      const pNext = pts[Math.min(n - 1, i + 1)]
      const tangent = norm(sub(pNext, pPrev))
      const helper: Vec3 = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      const b1 = norm(cross(tangent, helper))
      const b2 = norm(cross(tangent, b1))
      const u = i / (n - 1)
      const r = line.r0 * (1 - u) + line.r1 * u
      const ring: Vec3[] = []
      for (let k = 0; k < radial; k++) {
        const ang = (k / radial) * Math.PI * 2
        const radialDir = add(scale(b1, Math.cos(ang)), scale(b2, Math.sin(ang)))
        ring.push(add(pts[i], scale(radialDir, r)))
      }
      rings.push(ring)
    }
    for (let i = 0; i < n - 1; i++) {
      const rA = rings[i]
      const rB = rings[i + 1]
      for (let k = 0; k < radial; k++) {
        const k2 = (k + 1) % radial
        const a = rA[k]
        const b = rA[k2]
        const c = rB[k]
        const d = rB[k2]
        positions.push(...a, ...b, ...c, ...b, ...d, ...c)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.computeBoundingSphere()
  return geometry
}

export interface BoltVariant {
  geometry: THREE.BufferGeometry
  // Midpoint offset relative to bolt origin (0,0,0), used for smoke light placement
  centerOffset: Vec3
}

/**
 * Generates branching volcanic lightning in local space with start point at (0,0,0)
 * and extending roughly toward -Y (scaled/rotated when placed).
 */
export function createBoltVariants(count = 7, seed = 777): BoltVariant[] {
  const rng = createRng(seed)
  const variants: BoltVariant[] = []

  for (let v = 0; v < count; v++) {
    const length = 130 + rng() * 110
    const drift: Vec3 = [(rng() - 0.5) * 70, -length, (rng() - 0.5) * 70]
    const trunk = midpointDisplacement([0, 0, 0], drift, 6, 0.24, rng)
    const lines: Polyline[] = [{ pts: trunk, r0: 0.46, r1: 0.17 }]

    // Primary branches
    const branchCount = 13 + Math.floor(rng() * 8)
    for (let b = 0; b < branchCount; b++) {
      const t = 0.12 + 0.8 * rng()
      const idx = Math.min(trunk.length - 2, Math.floor(t * (trunk.length - 1)))
      const start = trunk[idx]
      const dir = norm(sub(trunk[idx + 1], trunk[idx]))
      const helper: Vec3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      const u = norm(cross(dir, helper))
      const w = norm(cross(dir, u))
      const az = rng() * Math.PI * 2
      const spread = 0.38 + rng() * 0.55
      const bDir = norm(
        add(add(dir, scale(u, Math.cos(az) * spread)), scale(w, Math.sin(az) * spread)),
      )
      const bLen = (1 - t) * length * (0.22 + rng() * 0.42) + 18
      const end = add(start, scale(bDir, bLen))
      const pts = midpointDisplacement(start, end, 5, 0.25, rng)
      const rBase = 0.22 * (1 - t * 0.5)
      lines.push({ pts, r0: rBase, r1: 0.045 })

      // Secondary twigs off each branch
      const twigCount = 2 + Math.floor(rng() * 3)
      for (let tw = 0; tw < twigCount; tw++) {
        const ti = Math.floor((0.2 + 0.65 * rng()) * (pts.length - 1))
        const tStart = pts[ti]
        const tDir = norm(sub(pts[ti + 1], pts[ti]))
        const az2 = rng() * Math.PI * 2
        const spread2 = 0.45 + rng() * 0.6
        const tHelper: Vec3 = Math.abs(tDir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
        const tu = norm(cross(tDir, tHelper))
        const twDir = norm(add(tDir, scale(add(scale(tu, Math.cos(az2)), scale(cross(tDir, tu), Math.sin(az2))), spread2)))
        const tEnd = add(tStart, scale(twDir, bLen * (0.25 + rng() * 0.3)))
        lines.push({ pts: midpointDisplacement(tStart, tEnd, 3, 0.28, rng), r0: 0.09, r1: 0.026 })
      }
    }

    const geometry = buildTubeGeometry(lines)
    // Local center of main trunk for placing the smoke point light inside the channel
    const midIdx = Math.floor(trunk.length * 0.45)
    variants.push({ geometry, centerOffset: trunk[midIdx] })
  }
  return variants
}
