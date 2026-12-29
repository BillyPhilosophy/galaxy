import * as THREE from 'three'

export function createRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(ix: number, iz: number, seed = 0): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function fade(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

export function valueNoise2(x: number, z: number, seed = 0): number {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = fade(x - ix)
  const fz = fade(z - iz)
  const a = hash2(ix, iz, seed)
  const b = hash2(ix + 1, iz, seed)
  const c = hash2(ix, iz + 1, seed)
  const d = hash2(ix + 1, iz + 1, seed)
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fz) * 2 - 1
}

export function fbm2(x: number, z: number, octaves = 5, seed = 0): number {
  let sum = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2(x * freq, z * freq, seed + i * 17)
    freq *= 2.03
    amp *= 0.5
  }
  return sum
}

export function ridged2(x: number, z: number, octaves = 4, seed = 0): number {
  let sum = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise2(x * freq, z * freq, seed + 101 + i * 23))
    sum += amp * n * n
    freq *= 2.11
    amp *= 0.5
  }
  return sum
}

const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
]

export interface NoiseTextures {
  tex3D: THREE.Data3DTexture
  dispose: () => void
}

/**
 * Builds a tileable 64^3 RGBA8 3D texture:
 *  R = Perlin gradient noise (period 8)
 *  G = Worley F1 / 1.2 (period 8)
 *  B = Perlin gradient noise (period 16)
 *  A = Worley F2 / 1.2 (period 8)
 */
export function createNoiseTextures(size = 64): NoiseTextures {
  const data = new Uint8Array(size * size * size * 4)
  const P = 8
  const P2 = 16
  const rng = createRng(90210)

  const buildGradients = (period: number) => {
    const arr = new Float32Array(period * period * period * 3)
    for (let i = 0; i < period * period * period; i++) {
      const g = GRAD3[Math.floor(rng() * GRAD3.length)]
      arr[i * 3] = g[0]
      arr[i * 3 + 1] = g[1]
      arr[i * 3 + 2] = g[2]
    }
    return arr
  }

  const g8 = buildGradients(P)
  const g16 = buildGradients(P2)

  const perlin = (u: number, v: number, w: number, period: number, grads: Float32Array) => {
    const x = u * period
    const y = v * period
    const z = w * period
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const iz = Math.floor(z)
    const fx = fade(x - ix)
    const fy = fade(y - iy)
    const fz = fade(z - iz)
    const dot = (cx: number, cy: number, cz: number, dx: number, dy: number, dz: number) => {
      const wx = ((cx % period) + period) % period
      const wy = ((cy % period) + period) % period
      const wz = ((cz % period) + period) % period
      const idx = ((wz * period + wy) * period + wx) * 3
      return grads[idx] * dx + grads[idx + 1] * dy + grads[idx + 2] * dz
    }
    const n000 = dot(ix, iy, iz, x - ix, y - iy, z - iz)
    const n100 = dot(ix + 1, iy, iz, x - ix - 1, y - iy, z - iz)
    const n010 = dot(ix, iy + 1, iz, x - ix, y - iy - 1, z - iz)
    const n110 = dot(ix + 1, iy + 1, iz, x - ix - 1, y - iy - 1, z - iz)
    const n001 = dot(ix, iy, iz + 1, x - ix, y - iy, z - iz - 1)
    const n101 = dot(ix + 1, iy, iz + 1, x - ix - 1, y - iy, z - iz - 1)
    const n011 = dot(ix, iy + 1, iz + 1, x - ix, y - iy - 1, z - iz - 1)
    const n111 = dot(ix + 1, iy + 1, iz + 1, x - ix - 1, y - iy - 1, z - iz - 1)
    const nx00 = lerp(n000, n100, fx)
    const nx10 = lerp(n010, n110, fx)
    const nx01 = lerp(n001, n101, fx)
    const nx11 = lerp(n011, n111, fx)
    return lerp(lerp(nx00, nx10, fy), lerp(nx01, nx11, fy), fz)
  }

  const jitter = new Float32Array(P * P * P * 3)
  for (let i = 0; i < P * P * P; i++) {
    jitter[i * 3] = 0.12 + 0.76 * rng()
    jitter[i * 3 + 1] = 0.12 + 0.76 * rng()
    jitter[i * 3 + 2] = 0.12 + 0.76 * rng()
  }

  const worley = (u: number, v: number, w: number) => {
    const x = u * P
    const y = v * P
    const z = w * P
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const iz = Math.floor(z)
    let d1 = 1e9
    let d2 = 1e9
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx
          const cy = iy + dy
          const cz = iz + dz
          const wx = ((cx % P) + P) % P
          const wy = ((cy % P) + P) % P
          const wz = ((cz % P) + P) % P
          const ji = ((wz * P + wy) * P + wx) * 3
          const px = cx + jitter[ji]
          const py = cy + jitter[ji + 1]
          const pz = cz + jitter[ji + 2]
          const ex = px - x
          const ey = py - y
          const ez = pz - z
          const d = Math.sqrt(ex * ex + ey * ey + ez * ez)
          if (d < d1) {
            d2 = d1
            d1 = d
          } else if (d < d2) {
            d2 = d
          }
        }
      }
    }
    return [Math.min(1, d1 / 1.2), Math.min(1, d2 / 1.2)]
  }

  let ptr = 0
  for (let z = 0; z < size; z++) {
    const w = (z + 0.5) / size
    for (let y = 0; y < size; y++) {
      const v = (y + 0.5) / size
      for (let x = 0; x < size; x++) {
        const u = (x + 0.5) / size
        const r = perlin(u, v, w, P, g8) * 1.35 * 0.5 + 0.5
        const b = perlin(u, v, w, P2, g16) * 1.35 * 0.5 + 0.5
        const [f1, f2] = worley(u, v, w)
        data[ptr++] = Math.max(0, Math.min(255, Math.round(r * 255)))
        data[ptr++] = Math.max(0, Math.min(255, Math.round(f1 * 255)))
        data[ptr++] = Math.max(0, Math.min(255, Math.round(b * 255)))
        data[ptr++] = Math.max(0, Math.min(255, Math.round(f2 * 255)))
      }
    }
  }

  const tex3D = new THREE.Data3DTexture(data, size, size, size)
  tex3D.format = THREE.RGBAFormat
  tex3D.type = THREE.UnsignedByteType
  tex3D.minFilter = THREE.LinearFilter
  tex3D.magFilter = THREE.LinearFilter
  tex3D.wrapS = THREE.RepeatWrapping
  tex3D.wrapT = THREE.RepeatWrapping
  tex3D.wrapR = THREE.RepeatWrapping
  tex3D.unpackAlignment = 1
  tex3D.needsUpdate = true

  return {
    tex3D,
    dispose: () => tex3D.dispose(),
  }
}
