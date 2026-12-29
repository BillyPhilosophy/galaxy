import * as THREE from 'three'
import { fbm2, ridged2 } from './noise'

export const R_BASE = 300
export const R_RIM = 27
export const LAVA_Y = 146
export const CRATER_FIRE_Y = 154

interface ChannelDef {
  angle: number
  endR: number
  widthScale: number
  seed: number
}

const CHANNELS: ChannelDef[] = [
  { angle: -0.38, endR: 215, widthScale: 1.05, seed: 1.3 },
  { angle: 0.72, endR: 262, widthScale: 1.25, seed: 4.7 },
  { angle: 1.95, endR: 195, widthScale: 0.95, seed: 8.1 },
  { angle: 3.2, endR: 238, widthScale: 1.15, seed: 11.9 },
  { angle: 4.55, endR: 175, widthScale: 0.85, seed: 15.4 },
  { angle: 5.55, endR: 205, widthScale: 1.0, seed: 19.2 },
]

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

export function lavaChannelMask(x: number, z: number): number {
  const r = Math.hypot(x, z)
  if (r < 18 || r > 285) return 0
  const theta = Math.atan2(z, x)
  let mask = 0
  for (const ch of CHANNELS) {
    const ac =
      ch.angle +
      0.11 * Math.sin(r * 0.026 + ch.seed) +
      0.045 * Math.sin(r * 0.068 - ch.seed * 1.7)
    const dTheta = Math.atan2(Math.sin(theta - ac), Math.cos(theta - ac))
    const dist = Math.abs(dTheta) * r
    const halfW = (2.3 + 0.02 * r) * ch.widthScale
    const cross = Math.exp(-(dist * dist) / (halfW * halfW))
    const wobble = 16 * fbm2(x * 0.035 + ch.seed, z * 0.035, 2, 7)
    const radial =
      smoothstep(19, 32, r) *
      (1 - smoothstep(ch.endR * 0.62, ch.endR, r + wobble))
    mask = Math.max(mask, cross * radial)
  }
  return mask
}

export function terrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const t = Math.max(0, 1 - r / R_BASE)
  let h = 178 * Math.pow(t, 1.5)
  // Raised crater rim lip
  h += 8.0 * Math.exp(-Math.pow((r - R_RIM) / 7.5, 2))
  // Flatten molten lake pool inside the crater
  const lakeBlend = smoothstep(R_RIM + 4, R_RIM - 7, r)
  h = h * (1 - lakeBlend) + (LAVA_Y - 1.6) * lakeBlend

  // Radial erosion barrancos and lava channels carved into the cone
  const ch = lavaChannelMask(x, z)
  h -= 3.2 * ch

  // Ridged / FBM rock relief, quieter near the crater rim and inside lake
  const rockAmp = smoothstep(24, 55, r) * (1 - smoothstep(260, 360, r) * 0.65)
  const fbm = fbm2(x * 0.014, z * 0.014, 5, 11) * 13.5
  const ridge = (ridged2(x * 0.021, z * 0.021, 4, 31) - 0.55) * 14
  h += (fbm + ridge) * rockAmp * (0.45 + 0.55 * smoothstep(35, 120, r))

  // Foothills and distant mountain silhouettes
  const foothill = fbm2(x * 0.0045 + 3.1, z * 0.0045 - 1.7, 4, 53) * 26
  h += foothill * smoothstep(265, 560, r)
  const ring = smoothstep(620, 1080, r) * (1 - smoothstep(1350, 1650, r))
  h += (ridged2(x * 0.0038, z * 0.0038, 4, 91) * 95 + 12) * ring
  h += fbm2(x * 0.02, z * 0.02, 2, 71) * 2.2 * smoothstep(40, 150, r)
  return h
}

export function createTerrainGeometry(segments = 360): THREE.BufferGeometry {
  const geometry = new THREE.PlaneGeometry(2, 2, segments, segments)
  geometry.rotateX(-Math.PI / 2)
  const pos = geometry.attributes.position as THREE.BufferAttribute
  const ext = 1650
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i)
    const uz = pos.getZ(i)
    // Non-linear warp concentrates triangles on the cone and crater
    const x = Math.sign(ux) * (0.2 * Math.abs(ux) + 0.8 * Math.abs(ux) ** 2.2) * ext
    const z = Math.sign(uz) * (0.2 * Math.abs(uz) + 0.8 * Math.abs(uz) ** 2.2) * ext
    pos.setXYZ(i, x, terrainHeight(x, z), z)
  }
  geometry.computeVertexNormals()

  const normal = geometry.attributes.normal as THREE.BufferAttribute
  const aTerrain = new Float32Array(pos.count * 4)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const ch = lavaChannelMask(x, z)
    const lake = smoothstep(R_RIM + 3, R_RIM - 4, r)
    const lava = Math.max(lake, ch * smoothstep(0.35, 0.75, ch + 0.18))
    const craterZone = Math.exp(-Math.pow((r - R_RIM) / 15, 2)) + lake
    const slope = 1 - Math.max(0, Math.min(1, normal.getY(i)))
    aTerrain[i * 4] = lava
    aTerrain[i * 4 + 1] = Math.min(1.5, craterZone)
    aTerrain[i * 4 + 2] = slope
    aTerrain[i * 4 + 3] = y / 130
  }
  geometry.setAttribute('aTerrain', new THREE.BufferAttribute(aTerrain, 4))
  geometry.computeBoundingSphere()
  return geometry
}
