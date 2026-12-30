import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type GUI from 'lil-gui'
import { createNoiseTextures, createRng } from './noise'
import type { NoiseTextures } from './noise'
import { createTerrainGeometry, LAVA_Y, terrainHeight } from './terrain'
import { TERRAIN_FRAG, TERRAIN_VERT } from './shaders/terrainShaders'
import { SKY_FRAG, SKY_VERT } from './shaders/skyShaders'
import {
  ASH_FRAG,
  ASH_VERT,
  BOMB_FRAG,
  BOMB_VERT,
  EMBER_FRAG,
  EMBER_VERT,
  LAVA_GLOB_FRAG,
  LAVA_GLOB_VERT,
  TRAIL_FRAG,
  TRAIL_VERT,
} from './shaders/particleShaders'
import { FULLSCREEN_VERT, VOLUME_FRAG } from './shaders/volumeShaders'
import { HEAT_SHOCK_SHADER } from './shaders/postShaders'
import { createBoltVariants } from './lightning'
import type { BoltVariant } from './lightning'

export type PhaseKey = 'calm' | 'buildup' | 'pulse' | 'surge' | 'decay'
export type CameraPresetKey = 'wide' | 'crater' | 'flank' | 'skyward'

export interface EngineCallbacks {
  onPhaseChange?: (phase: PhaseKey, label: string) => void
  onStats?: (stats: { fps: number; drawCalls: number; triangles: number }) => void
  onCinematicChange?: (enabled: boolean) => void
  onContextLost?: () => void
}

export interface VolcanoParams {
  eruptionIntensity: number
  windSpeed: number
  fireIntensity: number
  lavaFountain: number
  exposure: number
  bloomThreshold: number
  bloomStrength: number
  lightningEnabled: boolean
}

const CYCLE = 44
const GRAVITY = 32
const MAX_H = 355
const VENT_Y = LAVA_Y + 1
const BOMB_COUNT = 150
const TRAIL_SEGS = 12
const EMBER_COUNT = 32000
const GLOB_COUNT = 760
const GLOB_PERIOD = 4.4

export const PHASE_LABELS: Record<PhaseKey, string> = {
  calm: '平静蒸汽',
  buildup: '蓄力震动',
  pulse: '主喷发脉冲',
  surge: '持续翻涌',
  decay: '回落冷却',
}

interface BombSeed {
  origin: THREE.Vector3
  vel: THREE.Vector3
  tLaunch: number
  tImpact: number
  size: number
  seed: number
  impactPos: THREE.Vector3
  impactCycleT: number
}

interface ActiveStrike {
  mesh: THREE.Mesh
  mat: THREE.MeshBasicMaterial
  tStart: number
  duration: number
  power: number
  lightPos: THREE.Vector3
}

interface Keyframe {
  t: number
  plume: number
  jet: number
  fire: number
  flow: number
  ember: number
  lRate: number
  steam: number
  bombFrac: number
}

const KEYFRAMES: Keyframe[] = [
  { t: 0, plume: 0.42, jet: 0.55, fire: 0.55, flow: 0.04, ember: 0.18, lRate: 0.06, steam: 0.85, bombFrac: 0.22 },
  { t: 7.5, plume: 0.5, jet: 0.62, fire: 0.68, flow: 0.05, ember: 0.22, lRate: 0.08, steam: 0.8, bombFrac: 0.26 },
  { t: 13, plume: 0.85, jet: 1.0, fire: 1.55, flow: 0.25, ember: 0.55, lRate: 0.35, steam: 0.38, bombFrac: 0.55 },
  { t: 16.6, plume: 1.18, jet: 1.28, fire: 2.35, flow: 0.5, ember: 0.9, lRate: 0.75, steam: 0.16, bombFrac: 0.85 },
  { t: 18.2, plume: 1.65, jet: 1.7, fire: 2.95, flow: 1.1, ember: 1.35, lRate: 2.7, steam: 0.04, bombFrac: 1.0 },
  { t: 22.5, plume: 1.55, jet: 1.55, fire: 2.5, flow: 1.25, ember: 1.2, lRate: 2.1, steam: 0.05, bombFrac: 0.95 },
  { t: 29, plume: 1.38, jet: 1.32, fire: 1.9, flow: 1.3, ember: 1.05, lRate: 0.95, steam: 0.1, bombFrac: 0.85 },
  { t: 35.5, plume: 1.0, jet: 1.02, fire: 1.3, flow: 0.65, ember: 0.62, lRate: 0.35, steam: 0.22, bombFrac: 0.58 },
  { t: 41, plume: 0.62, jet: 0.72, fire: 0.85, flow: 0.16, ember: 0.3, lRate: 0.12, steam: 0.58, bombFrac: 0.3 },
  { t: CYCLE, plume: 0.42, jet: 0.55, fire: 0.55, flow: 0.04, ember: 0.18, lRate: 0.06, steam: 0.85, bombFrac: 0.22 },
]

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function sampleKeyframes(cycleT: number): Omit<Keyframe, 't'> {
  const t = ((cycleT % CYCLE) + CYCLE) % CYCLE
  let i = 0
  while (i < KEYFRAMES.length - 2 && t >= KEYFRAMES[i + 1].t) i++
  const a = KEYFRAMES[i]
  const b = KEYFRAMES[i + 1]
  const u = smoothstep(a.t, b.t, t)
  const lerp = (x: number, y: number) => x + (y - x) * u
  return {
    plume: lerp(a.plume, b.plume),
    jet: lerp(a.jet, b.jet),
    fire: lerp(a.fire, b.fire),
    flow: lerp(a.flow, b.flow),
    ember: lerp(a.ember, b.ember),
    lRate: lerp(a.lRate, b.lRate),
    steam: lerp(a.steam, b.steam),
    bombFrac: lerp(a.bombFrac, b.bombFrac),
  }
}

export class VolcanoEngine {
  readonly params: VolcanoParams = {
    eruptionIntensity: 1.0,
    windSpeed: 18,
    fireIntensity: 1.0,
    lavaFountain: 1.0,
    exposure: 1.0,
    bloomThreshold: 1.45,
    bloomStrength: 0.38,
    lightningEnabled: true,
  }

  private container: HTMLElement
  private callbacks: EngineCallbacks
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private noise: NoiseTextures
  private composer: EffectComposer
  private opaqueTarget: THREE.WebGLRenderTarget
  private depthTexture: THREE.DepthTexture
  private bloomPass: UnrealBloomPass
  private heatPass: ShaderPass
  private volumeMaterial: THREE.ShaderMaterial

  private simTime = 0
  private cycleTime = 16.2
  private frameCount = 0
  private paused = false
  private disposed = false
  private rafId = 0
  private lastFrameTime = 0
  private fpsAccum = 0
  private fpsFrames = 0
  private fpsTimer = 0
  private gui: GUI | null = null

  private u: Record<string, THREE.IUniform> = {}
  private bombs: BombSeed[] = []
  private bombMat!: THREE.ShaderMaterial
  private trailMat!: THREE.ShaderMaterial
  private emberMat!: THREE.ShaderMaterial
  private ashMats: THREE.ShaderMaterial[] = []

  private boltVariants: BoltVariant[] = []
  private strikePool: THREE.Mesh[] = []
  private activeStrikes: ActiveStrike[] = []
  private nextLightningIn = 0.8
  private chainQueue: number[] = []
  private rng = createRng(20261229)

  private shockAge = -1
  private shockStrength = 0
  private shakeEnergy = 0
  private currentPhase: PhaseKey = 'buildup'
  private impactFlashes: { pos: THREE.Vector3; intensity: number }[] = []

  private cinematic = true
  private cineCurvePos: THREE.CatmullRomCurve3
  private cineCurveTarget: THREE.CatmullRomCurve3
  private cineU = 0
  private flyTween: { active: boolean; t: number; dur: number; fromPos: THREE.Vector3; toPos: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3 } = {
    active: false,
    t: 0,
    dur: 1.5,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
  }
  private moonDir = new THREE.Vector3(-0.64, 0.46, -0.62).normalize()
  private windDir = new THREE.Vector2(-0.85, 0.52).normalize()
  private windVec = new THREE.Vector3()
  private tmpVec = new THREE.Vector3()
  private craterScreen = new THREE.Vector2(0.5, 0.35)

  constructor(container: HTMLElement, callbacks: EngineCallbacks = {}) {
    this.container = container
    this.callbacks = callbacks

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      powerPreference: 'default',
      stencil: false,
      depth: true,
    })
    this.renderer.setClearColor(0x000000, 1)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = this.params.exposure
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.info.autoReset = false

    const canvas = this.renderer.domElement
    canvas.style.display = 'block'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.touchAction = 'none'
    container.appendChild(canvas)

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.6, 7000)
    this.camera.position.set(310, 205, 653)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.target.set(-70, 210, 43)
    this.controls.minDistance = 32
    this.controls.maxDistance = 1750
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.enabled = false
    this.controls.update()

    canvas.addEventListener('pointerdown', this.onCanvasPointerDown)
    window.addEventListener('keydown', this.onKeyDown)
    document.addEventListener('visibilitychange', this.onVisibilityChange)
    canvas.addEventListener('webglcontextlost', this.onWebGLContextLost, false)

    this.noise = createNoiseTextures(64)

    const sharedUniforms: Record<string, THREE.IUniform> = {
      uNoise: { value: this.noise.tex3D },
      uTime: { value: 0 },
      uCycleTime: { value: this.cycleTime },
      uMoonDir: { value: this.moonDir },
      uMoonColor: { value: new THREE.Vector3(1.2, 1.45, 2.2) },
      uFirePos: { value: new THREE.Vector3(0, LAVA_Y + 7, 0) },
      uFireColor: { value: new THREE.Vector3(1.0, 0.32, 0.075) },
      uFireIntensity: { value: 2.2 },
      uLightningPos: { value: new THREE.Vector3(0, 260, 0) },
      uLightningColor: { value: new THREE.Vector3(0.32, 0.35, 1.0) },
      uLightningPower: { value: 0 },
      uImpacts: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uWindVec: { value: new THREE.Vector3() },
      uPlumeDensity: { value: 1.2 },
      uJetPower: { value: 1.2 },
      uSteamMix: { value: 0.1 },
      uFlowIntensity: { value: 1.0 },
      uFountainPower: { value: 1.0 },
      uFountainHeight: { value: 55.0 },
      uJetLightPos: { value: new THREE.Vector3(0, LAVA_Y + 24, 0) },
      uJetLightPower: { value: 1.0 },
      uGlobPeriod: { value: GLOB_PERIOD },
      uGlobFrac: { value: 1.0 },
      uVolMin: { value: new THREE.Vector3(-340, 86, -340) },
      uVolMax: { value: new THREE.Vector3(340, 720, 340) },
      uGravity: { value: GRAVITY },
      uBombFrac: { value: 1.0 },
      uEmberAmount: { value: 1.0 },
      uEruption: { value: 1.0 },
      uSizeScale: { value: 1.0 },
    }
    this.u = sharedUniforms

    // Sky dome
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: this.u.uNoise,
        uMoonDir: this.u.uMoonDir,
        uTime: this.u.uTime,
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    })
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(3800, 48, 32), skyMat)
    skyMesh.renderOrder = -10
    skyMesh.frustumCulled = false
    this.scene.add(skyMesh)

    // Volcano terrain & lava
    const terrainGeo = createTerrainGeometry(360)
    const terrainMat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: this.u.uNoise,
        uTime: this.u.uTime,
        uMoonDir: this.u.uMoonDir,
        uMoonColor: this.u.uMoonColor,
        uFirePos: this.u.uFirePos,
        uFireColor: this.u.uFireColor,
        uFireIntensity: this.u.uFireIntensity,
        uJetLightPos: this.u.uJetLightPos,
        uJetLightPower: this.u.uJetLightPower,
        uFountainHeight: this.u.uFountainHeight,
        uLightningPos: this.u.uLightningPos,
        uLightningColor: this.u.uLightningColor,
        uLightningPower: this.u.uLightningPower,
        uImpacts: this.u.uImpacts,
      },
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
    })
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat)
    this.scene.add(terrainMesh)

    this.buildBombs()
    this.buildLavaGlobs()
    this.buildEmbers()
    this.buildAsh()

    // Lightning geometry variants and pooled meshes
    this.boltVariants = createBoltVariants(7, 1234)
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(24, 26, 44),
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      })
      const mesh = new THREE.Mesh(this.boltVariants[i % this.boltVariants.length].geometry, mat)
      mesh.visible = false
      mesh.frustumCulled = false
      mesh.renderOrder = 10
      this.scene.add(mesh)
      this.strikePool.push(mesh)
    }

    // Render targets and post-processing chain
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.renderer.setPixelRatio(dpr)
    const w = Math.max(1, container.clientWidth)
    const h = Math.max(1, container.clientHeight)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()

    this.depthTexture = new THREE.DepthTexture(w * dpr, h * dpr, THREE.UnsignedIntType)
    this.depthTexture.format = THREE.DepthFormat
    this.depthTexture.minFilter = THREE.NearestFilter
    this.depthTexture.magFilter = THREE.NearestFilter
    this.opaqueTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: this.depthTexture,
    })

    const composerTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      depthBuffer: false,
      stencilBuffer: false,
    })
    this.composer = new EffectComposer(this.renderer, composerTarget)
    this.composer.setPixelRatio(dpr)
    this.composer.setSize(w, h)

    this.volumeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        ...this.u,
        tColor: { value: this.opaqueTarget.texture },
        tDepth: { value: this.depthTexture },
        uInvViewProj: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: VOLUME_FRAG,
      depthWrite: false,
      depthTest: false,
    })
    const volumePass = new ShaderPass(this.volumeMaterial)
    this.composer.addPass(volumePass)

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), this.params.bloomStrength, 0.42, this.params.bloomThreshold)
    this.composer.addPass(this.bloomPass)

    this.heatPass = new ShaderPass(HEAT_SHOCK_SHADER)
    this.heatPass.uniforms.uAspect.value = w / h
    this.composer.addPass(this.heatPass)

    this.composer.addPass(new OutputPass())

    // Cinematic camera spline loops
    this.cineCurvePos = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(310, 205, 653),
        new THREE.Vector3(220, 225, 540),
        new THREE.Vector3(128, 252, 178),
        new THREE.Vector3(-115, 232, 205),
        new THREE.Vector3(-360, 210, 490),
        new THREE.Vector3(-140, 320, 780),
        new THREE.Vector3(380, 280, 760),
      ],
      true,
      'catmullrom',
      0.45,
    )
    this.cineCurveTarget = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-70, 210, 43),
        new THREE.Vector3(0, 200, 0),
        new THREE.Vector3(-4, 142, 0),
        new THREE.Vector3(0, 150, 0),
        new THREE.Vector3(-20, 255, 0),
        new THREE.Vector3(0, 285, 0),
        new THREE.Vector3(10, 230, 0),
      ],
      true,
      'catmullrom',
      0.5,
    )
    this.cineU = 0

    window.addEventListener('resize', this.onResize)
    this.resizeObserver = new ResizeObserver(() => this.onResize())
    this.resizeObserver.observe(container)

    this.lastFrameTime = performance.now()
    this.rafId = requestAnimationFrame(this.loop)
  }

  private resizeObserver: ResizeObserver

  private buildBombs() {
    const rng = createRng(4451)

    // Build cumulative distribution of launch times over 44s cycle so bursts match phases
    const samples = 2048
    const cdf = new Float64Array(samples)
    let acc = 0
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * CYCLE
      let w = 0.06
      if (t >= 7 && t < 17) w = 0.25 + ((t - 7) / 10) * 0.95
      else if (t >= 17 && t < 24) w = 4.6
      else if (t >= 24 && t < 35) w = 2.2
      else if (t >= 35 && t < 44) w = 0.5 * (1 - (t - 35) / 10) + 0.08
      acc += w
      cdf[i] = acc
    }
    for (let i = 0; i < samples; i++) cdf[i] /= acc
    const sampleLaunchT = (u: number) => {
      let lo = 0
      let hi = samples - 1
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (cdf[mid] < u) lo = mid + 1
        else hi = mid
      }
      return (lo / samples) * CYCLE
    }

    const seedRandoms = Array.from({ length: BOMB_COUNT }, (_, i) => ({
      i,
      u: (i + 0.15 + rng() * 0.7) / BOMB_COUNT,
    }))
    // Stratified shuffled assignments avoid clustering by array index
    for (let i = seedRandoms.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      const tmp = seedRandoms[i].u
      seedRandoms[i].u = seedRandoms[j].u
      seedRandoms[j].u = tmp
    }

    for (let i = 0; i < BOMB_COUNT; i++) {
      const az = rng() * Math.PI * 2
      const el = 0.58 + rng() * 0.82
      const speed = 58 + rng() * 68
      const vh = Math.cos(el) * speed
      const origin = new THREE.Vector3((rng() - 0.5) * 16, LAVA_Y + 2.5, (rng() - 0.5) * 16)
      const vel = new THREE.Vector3(Math.cos(az) * vh, Math.sin(el) * speed, Math.sin(az) * vh)
      const size = 0.95 + rng() * 1.45
      const tLaunch = (sampleLaunchT(seedRandoms[i].u) + rng() * 0.08) % CYCLE

      let tImpact = 12
      const impactPos = new THREE.Vector3()
      for (let t = 0.2; t < 16; t += 0.04) {
        const x = origin.x + vel.x * t
        const y = origin.y + vel.y * t - 0.5 * GRAVITY * t * t
        const z = origin.z + vel.z * t
        if (y <= terrainHeight(x, z) + size || Math.hypot(x, z) > 430 || t >= 12) {
          tImpact = t
          impactPos.set(x, Math.max(y, terrainHeight(x, z)), z)
          break
        }
        impactPos.set(x, y, z)
      }
      this.bombs.push({
        origin,
        vel,
        tLaunch,
        tImpact,
        size,
        seed: rng(),
        impactPos,
        impactCycleT: (tLaunch + tImpact) % CYCLE,
      })
    }

    const base = new THREE.IcosahedronGeometry(1, 1)
    const bPos = base.attributes.position as THREE.BufferAttribute
    const rockRng = createRng(88)
    for (let i = 0; i < bPos.count; i++) {
      const s = 0.78 + 0.38 * rockRng()
      bPos.setXYZ(i, bPos.getX(i) * s, bPos.getY(i) * (0.8 + 0.3 * rockRng()), bPos.getZ(i) * s)
    }
    base.computeVertexNormals()

    const instGeo = new THREE.InstancedBufferGeometry()
    instGeo.index = base.index
    instGeo.setAttribute('position', base.attributes.position)
    instGeo.setAttribute('normal', base.attributes.normal)
    instGeo.instanceCount = BOMB_COUNT

    const origins = new Float32Array(BOMB_COUNT * 3)
    const vels = new Float32Array(BOMB_COUNT * 3)
    const data = new Float32Array(BOMB_COUNT * 4)
    this.bombs.forEach((b, i) => {
      origins.set([b.origin.x, b.origin.y, b.origin.z], i * 3)
      vels.set([b.vel.x, b.vel.y, b.vel.z], i * 3)
      data.set([b.tLaunch, b.tImpact, b.size, b.seed], i * 4)
    })
    instGeo.setAttribute('aBOrigin', new THREE.InstancedBufferAttribute(origins, 3))
    instGeo.setAttribute('aBVel', new THREE.InstancedBufferAttribute(vels, 3))
    instGeo.setAttribute('aBData', new THREE.InstancedBufferAttribute(data, 4))

    this.bombMat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: this.u.uNoise,
        uCycleTime: this.u.uCycleTime,
        uBombFrac: this.u.uBombFrac,
        uGravity: this.u.uGravity,
        uMoonDir: this.u.uMoonDir,
        uMoonColor: this.u.uMoonColor,
        uFireIntensity: this.u.uFireIntensity,
      },
      vertexShader: BOMB_VERT,
      fragmentShader: BOMB_FRAG,
    })
    const bombMesh = new THREE.Mesh(instGeo, this.bombMat)
    bombMesh.frustumCulled = false
    this.scene.add(bombMesh)
    base.dispose()

    // Flight trail ribbons (all analytic in vertex shader)
    const trailGeo = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    trailGeo.index = quad.index
    trailGeo.setAttribute('position', quad.attributes.position)
    trailGeo.setAttribute('uv', quad.attributes.uv)

    const total = BOMB_COUNT * TRAIL_SEGS
    const tOrigins = new Float32Array(total * 3)
    const tVels = new Float32Array(total * 3)
    const tData = new Float32Array(total * 4)
    const tSeg = new Float32Array(total * 2)
    let p = 0
    for (let i = 0; i < BOMB_COUNT; i++) {
      const b = this.bombs[i]
      for (let k = 0; k < TRAIL_SEGS; k++) {
        tOrigins.set([b.origin.x, b.origin.y, b.origin.z], p * 3)
        tVels.set([b.vel.x, b.vel.y, b.vel.z], p * 3)
        tData.set([b.tLaunch, b.tImpact, b.size, b.seed], p * 4)
        tSeg.set([k / TRAIL_SEGS, 1 / TRAIL_SEGS], p * 2)
        p++
      }
    }
    trailGeo.setAttribute('aBOrigin', new THREE.InstancedBufferAttribute(tOrigins, 3))
    trailGeo.setAttribute('aBVel', new THREE.InstancedBufferAttribute(tVels, 3))
    trailGeo.setAttribute('aBData', new THREE.InstancedBufferAttribute(tData, 4))
    trailGeo.setAttribute('aSeg', new THREE.InstancedBufferAttribute(tSeg, 2))
    trailGeo.instanceCount = total

    this.trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uCycleTime: this.u.uCycleTime,
        uBombFrac: this.u.uBombFrac,
        uGravity: this.u.uGravity,
      },
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    })
    const trailMesh = new THREE.Mesh(trailGeo, this.trailMat)
    trailMesh.frustumCulled = false
    trailMesh.renderOrder = 4
    this.scene.add(trailMesh)
    quad.dispose()
  }

  private buildLavaGlobs() {
    const rng = createRng(7309)
    const base = new THREE.IcosahedronGeometry(1, 1)

    const instGeo = new THREE.InstancedBufferGeometry()
    instGeo.index = base.index
    instGeo.setAttribute('position', base.attributes.position)
    instGeo.setAttribute('normal', base.attributes.normal)
    instGeo.instanceCount = GLOB_COUNT

    const origins = new Float32Array(GLOB_COUNT * 3)
    const vels = new Float32Array(GLOB_COUNT * 3)
    const data = new Float32Array(GLOB_COUNT * 4)

    for (let i = 0; i < GLOB_COUNT; i++) {
      const az = rng() * Math.PI * 2
      const spawnR = Math.sqrt(rng()) * 9.0
      const origin = new THREE.Vector3(Math.cos(az) * spawnR, LAVA_Y + 1.5, Math.sin(az) * spawnR)
      // Mix low skirt sprays with tall fountain ligaments
      const tall = rng() < 0.58
      const apexH = tall ? 44 + rng() * 64 : 16 + rng() * 30
      const vy = Math.sqrt(2 * GRAVITY * apexH)
      const vh = tall ? 9 + rng() * 26 : 8 + rng() * 22
      const vel = new THREE.Vector3(Math.cos(az) * vh, vy, Math.sin(az) * vh)
      const size = tall ? 0.32 + rng() * 0.46 : 0.28 + rng() * 0.34
      const offset = rng() * GLOB_PERIOD

      let tImpact = GLOB_PERIOD * 0.98
      for (let t = 0.12; t < GLOB_PERIOD * 0.98; t += 0.04) {
        const x = origin.x + vel.x * t
        const y = origin.y + vel.y * t - 0.5 * GRAVITY * t * t
        const z = origin.z + vel.z * t
        if (y <= terrainHeight(x, z) + size * 0.6) {
          tImpact = t
          break
        }
      }

      origins.set([origin.x, origin.y, origin.z], i * 3)
      vels.set([vel.x, vel.y, vel.z], i * 3)
      data.set([offset, tImpact, size, rng()], i * 4)
    }

    instGeo.setAttribute('aBOrigin', new THREE.InstancedBufferAttribute(origins, 3))
    instGeo.setAttribute('aBVel', new THREE.InstancedBufferAttribute(vels, 3))
    instGeo.setAttribute('aBData', new THREE.InstancedBufferAttribute(data, 4))

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: this.u.uNoise,
        uCycleTime: this.u.uCycleTime,
        uGlobPeriod: this.u.uGlobPeriod,
        uGlobFrac: this.u.uGlobFrac,
        uGravity: this.u.uGravity,
        uFountainPower: this.u.uFountainPower,
        uMoonDir: this.u.uMoonDir,
        uMoonColor: this.u.uMoonColor,
      },
      vertexShader: LAVA_GLOB_VERT,
      fragmentShader: LAVA_GLOB_FRAG,
    })
    const mesh = new THREE.Mesh(instGeo, mat)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    base.dispose()
  }

  private buildEmbers() {
    const geo = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    geo.index = quad.index
    geo.setAttribute('position', quad.attributes.position)
    geo.setAttribute('uv', quad.attributes.uv)

    const rng = createRng(9981)
    const s1 = new Float32Array(EMBER_COUNT * 4)
    const s2 = new Float32Array(EMBER_COUNT * 4)
    for (let i = 0; i < EMBER_COUNT; i++) {
      for (let k = 0; k < 4; k++) {
        s1[i * 4 + k] = rng()
        s2[i * 4 + k] = rng()
      }
    }
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s1, 4))
    geo.setAttribute('aSeed2', new THREE.InstancedBufferAttribute(s2, 4))
    geo.instanceCount = EMBER_COUNT

    this.emberMat = new THREE.ShaderMaterial({
      uniforms: {
        uNoise: this.u.uNoise,
        uTime: this.u.uTime,
        uEruption: this.u.uEruption,
        uEmberAmount: this.u.uEmberAmount,
        uWindVec: this.u.uWindVec,
        uSizeScale: this.u.uSizeScale,
      },
      vertexShader: EMBER_VERT,
      fragmentShader: EMBER_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
    })
    const mesh = new THREE.Mesh(geo, this.emberMat)
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    this.scene.add(mesh)
    quad.dispose()
  }

  private buildAsh() {
    const configs = [
      { count: 4500, box: new THREE.Vector3(260, 170, 260), followCam: true, fall: 3.2, scale: 5.5 },
      { count: 12000, box: new THREE.Vector3(950, 420, 950), followCam: false, fall: 5.5, scale: 8.0 },
    ]
    const rng = createRng(5150)
    for (const cfg of configs) {
      const geo = new THREE.BufferGeometry()
      const pos = new Float32Array(cfg.count * 3)
      const seed = new Float32Array(cfg.count * 3)
      for (let i = 0; i < cfg.count; i++) {
        pos[i * 3] = (rng() - 0.5) * cfg.box.x
        pos[i * 3 + 1] = (rng() - 0.5) * cfg.box.y
        pos[i * 3 + 2] = (rng() - 0.5) * cfg.box.z
        seed[i * 3] = rng()
        seed[i * 3 + 1] = rng()
        seed[i * 3 + 2] = rng()
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3))
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: this.u.uTime,
          uFireIntensity: this.u.uFireIntensity,
          uBoxSize: { value: cfg.box },
          uCenter: { value: new THREE.Vector3() },
          uWindSpeed: { value: this.params.windSpeed },
          uFallSpeed: { value: cfg.fall },
          uPointScale: { value: cfg.scale },
        },
        vertexShader: ASH_VERT,
        fragmentShader: ASH_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: true,
      })
      mat.userData.followCam = cfg.followCam
      mat.userData.baseCenterY = cfg.followCam ? 0 : 190
      this.ashMats.push(mat)
      const pts = new THREE.Points(geo, mat)
      pts.frustumCulled = false
      pts.renderOrder = 6
      this.scene.add(pts)
    }
  }

  private spawnStrike(forceGround = false) {
    const mesh = this.strikePool.find((m) => !m.visible)
    if (!mesh) return
    const variantIdx = Math.floor(this.rng() * this.boltVariants.length)
    const variant = this.boltVariants[variantIdx]
    mesh.geometry = variant.geometry

    const toGround = forceGround || this.rng() < 0.38
    const theta = this.rng() * Math.PI * 2
    const radial = this.rng() * 32
    // Position inside plume axis offset by wind shear at spawn height
    let startY: number
    let startX: number
    let startZ: number
    if (toGround) {
      startY = 285 + this.rng() * 95
      startX = Math.cos(theta) * (48 + radial * 1.8)
      startZ = Math.sin(theta) * (48 + radial * 1.8)
    } else {
      startY = 300 + this.rng() * 120
      const outer = this.rng() < 0.55
      const rr = outer ? 38 + this.rng() * 48 : radial * 0.5
      startX = Math.cos(theta) * rr
      startZ = Math.sin(theta) * rr
    }
    const hFrac = Math.max(0, (startY - VENT_Y) / MAX_H)
    const shear = Math.pow(hFrac, 1.55) * 9.5
    mesh.position.set(startX + this.windVec.x * shear * 0.85, startY, startZ + this.windVec.z * shear * 0.85)
    mesh.rotation.set((this.rng() - 0.5) * 0.32, this.rng() * Math.PI * 2, (this.rng() - 0.5) * 0.32)

    const bboxMinY = -180
    const targetGround = terrainHeight(mesh.position.x, mesh.position.z)
    const sy = toGround ? Math.min(2.4, Math.max(0.6, (startY - targetGround) / Math.abs(bboxMinY))) : 0.85 + this.rng() * 0.5
    mesh.scale.set(sy * 0.9, sy, sy * 0.9)
    mesh.visible = true
    mesh.updateMatrixWorld(true)

    const mat = mesh.material as THREE.MeshBasicMaterial
    const lightPos = new THREE.Vector3(...variant.centerOffset).multiply(mesh.scale).applyEuler(mesh.rotation).add(mesh.position)
    const duration = 0.085 + this.rng() * 0.06
    this.activeStrikes.push({
      mesh,
      mat,
      tStart: this.simTime,
      duration,
      power: 0.85 + this.rng() * 0.45,
      lightPos,
    })
  }

  triggerLightning(count = 3) {
    this.spawnStrike()
    for (let i = 1; i < count; i++) {
      this.chainQueue.push(this.simTime + i * (0.05 + this.rng() * 0.11))
    }
  }

  triggerPulse() {
    // Jump to the main eruption pulse start and fire shockwave + lightning volley
    this.cycleTime = 17.05
    this.triggerShockwave(1.25)
    this.triggerLightning(4)
  }

  triggerShockwave(strength = 1.0) {
    this.shockAge = 0
    this.shockStrength = strength
    this.shakeEnergy = Math.min(2.0, this.shakeEnergy + 0.95 * strength)
  }

  seekPhase(key: PhaseKey) {
    const targets: Record<PhaseKey, number> = {
      calm: 3.5,
      buildup: 15.2,
      pulse: 18.3,
      surge: 28.5,
      decay: 39.0,
    }
    this.cycleTime = targets[key]
    this.currentPhase = this.phaseForTime(this.cycleTime)
    if (key === 'pulse') {
      this.triggerShockwave(1.2)
      this.triggerLightning(4)
    } else if (key === 'buildup') {
      this.shockAge = -1
      this.shakeEnergy = 0
    }
    this.advance(0)
    this.callbacks.onPhaseChange?.(this.currentPhase, PHASE_LABELS[this.currentPhase])
  }

  setCameraPreset(key: CameraPresetKey, instant = false) {
    const presets: Record<CameraPresetKey, { pos: [number, number, number]; target: [number, number, number] }> = {
      wide: { pos: [310, 205, 653], target: [-70, 210, 43] },
      crater: { pos: [108, 262, 146], target: [-8, 168, 4] },
      flank: { pos: [242, 126, 318], target: [-14, 96, 10] },
      skyward: { pos: [-245, 118, 410], target: [-10, 280, 0] },
    }
    const p = presets[key]
    this.setCinematic(false)
    const toPos = new THREE.Vector3(...p.pos)
    const toTarget = new THREE.Vector3(...p.target)
    if (instant) {
      this.flyTween.active = false
      this.camera.position.copy(toPos)
      this.controls.target.copy(toTarget)
      this.controls.update()
    } else {
      this.flyTween.fromPos.copy(this.camera.position)
      this.flyTween.toPos.copy(toPos)
      this.flyTween.fromTarget.copy(this.controls.target)
      this.flyTween.toTarget.copy(toTarget)
      this.flyTween.t = 0
      this.flyTween.dur = 1.35
      this.flyTween.active = true
    }
  }

  setCinematic(enabled: boolean) {
    this.cinematic = enabled
    this.controls.enabled = !enabled
    if (enabled) {
      this.flyTween.active = false
      // Pick closest-ish position on curve to avoid jump: search 64 samples
      let bestU = this.cineU
      let bestD = Infinity
      for (let i = 0; i < 64; i++) {
        const u = i / 64
        const p = this.cineCurvePos.getPointAt(u)
        const d = p.distanceToSquared(this.camera.position)
        if (d < bestD) {
          bestD = d
          bestU = u
        }
      }
      this.cineU = bestU
      this.controls.enabled = false
    } else {
      this.controls.target.copy(this.cineCurveTarget.getPointAt(this.cineU))
      this.controls.enabled = true
      this.controls.update()
    }
    this.callbacks.onCinematicChange?.(enabled)
  }

  isCinematic() {
    return this.cinematic
  }

  setPaused(p: boolean) {
    this.paused = p
  }

  /** Deterministically advance simulation & render one frame (for testing / capture). */
  step(dt: number) {
    this.advance(dt)
    this.renderFrame(dt)
  }

  setParams(partial: Partial<VolcanoParams>) {
    Object.assign(this.params, partial)
    if (partial.exposure !== undefined) this.renderer.toneMappingExposure = partial.exposure
    if (partial.bloomThreshold !== undefined) this.bloomPass.threshold = partial.bloomThreshold
    if (partial.bloomStrength !== undefined) this.bloomPass.strength = partial.bloomStrength
  }

  async attachGui(container: HTMLElement) {
    const { default: GUIClass } = await import('lil-gui')
    if (this.disposed || !container.isConnected) return
    this.detachGui()
    const gui = new GUIClass({ container, width: 292, title: '火山实时参数' })
    const params = this.params
    gui.add(params, 'eruptionIntensity', 0.2, 2.2, 0.01).name('喷发强度')
    gui.add(params, 'windSpeed', 0, 45, 0.5).name('风速 (m/s)')
    gui.add(params, 'fireIntensity', 0, 3.5, 0.05).name('火光强度')
    gui.add(params, 'lavaFountain', 0, 2.0, 0.05).name('熔岩喷泉强度')
    gui
      .add(params, 'exposure', 0.3, 2.4, 0.01)
      .name('曝光')
      .onChange((v: number) => this.setParams({ exposure: v }))
    gui
      .add(params, 'bloomThreshold', 0.2, 4.0, 0.01)
      .name('Bloom 阈值')
      .onChange((v: number) => this.setParams({ bloomThreshold: v }))
    gui
      .add(params, 'bloomStrength', 0, 2.0, 0.02)
      .name('Bloom 强度')
      .onChange((v: number) => this.setParams({ bloomStrength: v }))
    gui.add(params, 'lightningEnabled').name('闪电开关')
    const actions = {
      mainPulse: () => this.triggerPulse(),
      lightning: () => this.triggerLightning(3),
      shockwave: () => this.triggerShockwave(1.0),
    }
    gui.add(actions, 'mainPulse').name('立即触发主喷发')
    gui.add(actions, 'lightning').name('立即触发连环闪电')
    gui.add(actions, 'shockwave').name('触发冲击波')
    this.gui = gui
  }

  detachGui() {
    if (this.gui) {
      this.gui.destroy()
      this.gui = null
    }
  }

  getDrawCalls() {
    return this.renderer.info.render.calls
  }

  private advance(dt: number) {
    this.simTime += dt
    const prevCycleT = this.cycleTime
    this.cycleTime = (this.cycleTime + dt) % CYCLE

    const env = sampleKeyframes(this.cycleTime)
    const intensity = this.params.eruptionIntensity

    // Wind vector in world space
    const wSpeed = this.params.windSpeed
    this.windVec.set(this.windDir.x * wSpeed, 0, this.windDir.y * wSpeed)

    const cyclePhase = this.phaseForTime(this.cycleTime)
    if (cyclePhase !== this.currentPhase) {
      this.currentPhase = cyclePhase
      this.callbacks.onPhaseChange?.(cyclePhase, PHASE_LABELS[cyclePhase])
    }

    // Crossing into pulse triggers shockwave automatically (also on wrap-around)
    const crossedPulse = (prevCycleT < 17.0 && this.cycleTime >= 17.0) || (prevCycleT > this.cycleTime && this.cycleTime >= 17.0)
    if (crossedPulse) this.triggerShockwave(1.15)
    // Secondary shockwaves during sustained pulse
    if (this.cycleTime > 18.2 && this.cycleTime < 23.5) {
      if (Math.floor(prevCycleT / 3.6) !== Math.floor(this.cycleTime / 3.6)) {
        this.triggerShockwave(0.65)
      }
    }

    // Lightning scheduling: Poisson-ish with chain strikes during pulse
    const lRate = env.lRate * (this.params.lightningEnabled ? Math.max(0.3, intensity) : 0)
    this.nextLightningIn -= dt * lRate
    if (this.params.lightningEnabled && this.nextLightningIn <= 0) {
      this.spawnStrike()
      if (env.lRate > 1.2) {
        const extra = 1 + Math.floor(this.rng() * 2)
        for (let i = 1; i <= extra; i++) this.chainQueue.push(this.simTime + i * (0.075 + this.rng() * 0.13))
      }
      this.nextLightningIn = (0.5 + this.rng() * 1.5) / Math.max(0.35, lRate)
    }
    for (let i = this.chainQueue.length - 1; i >= 0; i--) {
      if (this.simTime >= this.chainQueue[i]) {
        this.chainQueue.splice(i, 1)
        this.spawnStrike(this.rng() < 0.4)
      }
    }

    // Update active lightning strikes: 80-150ms flicker decay
    let lPower = 0
    const lPos = this.tmpVec.set(0, 0, 0)
    let lWeightSum = 0
    for (let i = this.activeStrikes.length - 1; i >= 0; i--) {
      const s = this.activeStrikes[i]
      const age = this.simTime - s.tStart
      if (age >= s.duration || age < 0) {
        s.mesh.visible = false
        this.activeStrikes.splice(i, 1)
        continue
      }
      const u = age / s.duration
      // Sharp attack + multi-stroke flicker decay
      const attack = smoothstep(0.0, 0.07, u)
      const flicker = Math.exp(-3.4 * u) * (0.58 + 0.42 * Math.sin(u * 82.0 + s.power * 10.0))
      const restrike = Math.exp(-Math.pow((u - 0.58) / 0.08, 2)) * 0.85
      const envI = Math.max(0, (attack * flicker + restrike * Math.exp(-2 * u))) * s.power
      s.mat.color.setRGB(36 * envI, 44 * envI, 135 * envI)
      lPower += envI * 8.5
      lPos.addScaledVector(s.lightPos, envI)
      lWeightSum += envI
    }
    if (lWeightSum > 0.001) {
      lPos.divideScalar(lWeightSum)
      ;(this.u.uLightningPos.value as THREE.Vector3).copy(lPos)
    }
    this.u.uLightningPower.value = lPower

    // Bomb landing impact flashes (top 6 active impacts)
    const flashes: { pos: THREE.Vector3; intensity: number }[] = []
    for (let i = 0; i < this.bombs.length; i++) {
      const b = this.bombs[i]
      const gate = ((b.seed * 7.137) % 1 + 1) % 1
      if (gate > this.u.uBombFrac.value) continue
      const ageSince = ((this.cycleTime - b.impactCycleT) % CYCLE + CYCLE) % CYCLE
      if (ageSince < 1.5) {
        const k = 1 - ageSince / 1.5
        flashes.push({ pos: b.impactPos, intensity: k * k * (b.size * 0.65) })
      }
    }
    flashes.sort((a, b) => b.intensity - a.intensity)
    this.impactFlashes = flashes.slice(0, 6)
    const impUniforms = this.u.uImpacts.value as THREE.Vector4[]
    for (let i = 0; i < 6; i++) {
      if (i < this.impactFlashes.length) {
        const f = this.impactFlashes[i]
        impUniforms[i].set(f.pos.x, f.pos.y, f.pos.z, f.intensity)
      } else {
        impUniforms[i].set(0, 0, 0, 0)
      }
    }

    // Uniform envelopes
    this.u.uTime.value = this.simTime
    this.u.uCycleTime.value = this.cycleTime
    ;(this.u.uWindVec.value as THREE.Vector3).copy(this.windVec)
    this.u.uPlumeDensity.value = env.plume * (0.35 + 0.65 * intensity)
    this.u.uJetPower.value = env.jet * (0.7 + 0.3 * intensity)
    this.u.uSteamMix.value = env.steam
    this.u.uFlowIntensity.value = env.flow * Math.max(0, intensity)
    const fireI = env.fire * this.params.fireIntensity
    this.u.uFireIntensity.value = fireI

    // Lava fountain height, volumetric power, elevated segment lighting and ballistic droplet density
    const fountainScale = this.params.lavaFountain
    const fH = (14 + 50 * env.jet) * fountainScale * (0.5 + 0.5 * intensity)
    this.u.uFountainHeight.value = fH
    this.u.uFountainPower.value = Math.pow(env.jet * 0.72, 1.35) * Math.min(1.6, fountainScale) * (0.55 + 0.45 * intensity)
    ;(this.u.uJetLightPos.value as THREE.Vector3).set(0, LAVA_Y + 4 + fH * 0.34, 0)
    const flicker = 1 + 0.07 * Math.sin(this.simTime * 7.1) + 0.05 * Math.sin(this.simTime * 11.3 + 0.8)
    this.u.uJetLightPower.value =
      Math.min(3.4, env.fire * 0.88) * this.params.fireIntensity * flicker * Math.min(1.3, 0.4 + 0.6 * fountainScale)
    this.u.uGlobFrac.value = Math.min(1, Math.max(0, (env.jet - 0.45) * 0.95 * intensity * fountainScale))

    this.u.uEmberAmount.value = Math.min(1.4, env.ember * intensity)
    this.u.uEruption.value = Math.min(1.8, env.plume * intensity * 0.75)
    this.u.uBombFrac.value = Math.min(1.0, env.bombFrac * (0.5 + 0.5 * intensity))

    // Ash drift uniforms
    for (const m of this.ashMats) {
      m.uniforms.uWindSpeed.value = wSpeed
      const c = m.uniforms.uCenter.value as THREE.Vector3
      if (m.userData.followCam) {
        c.copy(this.camera.position)
      } else {
        c.set(0, m.userData.baseCenterY as number, 0)
      }
    }

    // Camera: cinematic spline or smooth fly-to or OrbitControls
    if (this.cinematic) {
      this.cineU = (this.cineU + dt / 68) % 1
      this.cineCurvePos.getPointAt(this.cineU, this.camera.position)
      this.cineCurveTarget.getPointAt(this.cineU, this.controls.target)
      this.camera.lookAt(this.controls.target)
    } else if (this.flyTween.active) {
      this.flyTween.t += dt
      const u = Math.min(1, this.flyTween.t / this.flyTween.dur)
      const s = u * u * (3 - 2 * u)
      this.camera.position.lerpVectors(this.flyTween.fromPos, this.flyTween.toPos, s)
      this.controls.target.lerpVectors(this.flyTween.fromTarget, this.flyTween.toTarget, s)
      this.camera.lookAt(this.controls.target)
      if (u >= 1) {
        this.flyTween.active = false
        this.controls.update()
      }
    } else {
      this.controls.update()
    }

    // Shockwave & camera shake decay
    if (this.shockAge >= 0) {
      this.shockAge += dt
      if (this.shockAge > 2.3) this.shockAge = -1
    }
    this.shakeEnergy *= Math.exp(-dt * 2.0)
    // Keep camera above terrain
    const groundAtCam = terrainHeight(this.camera.position.x, this.camera.position.z)
    if (this.camera.position.y < groundAtCam + 4) this.camera.position.y = groundAtCam + 4
  }

  private renderFrame(dt: number) {
    // Compute tight volume bounding box from current wind shear & flow spread
    const flow = this.u.uFlowIntensity.value as number
    const flowR = flow > 0.03 ? 305 : 165
    const tipOffsetX = this.windVec.x * 13.5
    const tipOffsetZ = this.windVec.z * 13.5
    const volMin = this.u.uVolMin.value as THREE.Vector3
    const volMax = this.u.uVolMax.value as THREE.Vector3
    volMin.set(Math.min(-flowR, tipOffsetX - 255), 2, Math.min(-flowR, tipOffsetZ - 255))
    volMax.set(Math.max(flowR, tipOffsetX + 255), VENT_Y + MAX_H * 1.24, Math.max(flowR, tipOffsetZ + 255))

    // Camera shake: buildup tremor + decaying impulse (low-frequency sine + multi-sine noise)
    const t = this.simTime
    const tremor = this.cycleTime >= 8 && this.cycleTime < 17 ? 0.14 + ((this.cycleTime - 8) / 9) * 0.45 : 0
    const shakeAmp = (this.shakeEnergy * 1.15 + tremor * 0.55) * (0.6 + 0.4 * this.params.eruptionIntensity)
    const sx = (Math.sin(t * 23.7) * 0.6 + Math.sin(t * 41.3 + 1.7) * 0.4) * shakeAmp
    const sy = (Math.sin(t * 19.1 + 2.3) * 0.6 + Math.sin(t * 37.9) * 0.4) * shakeAmp
    const sz = (Math.sin(t * 27.3 + 4.1) * 0.7) * shakeAmp

    const savedPos = this.tmpVec.copy(this.camera.position)
    this.camera.position.x += sx
    this.camera.position.y += sy
    this.camera.position.z += sz
    this.camera.updateMatrixWorld(true)

    // Project crater position for heat shimmer & shockwave screen center
    const craterProj = new THREE.Vector3(0, LAVA_Y + 8, 0).project(this.camera)
    this.craterScreen.set(craterProj.x * 0.5 + 0.5, craterProj.y * 0.5 + 0.5)
    this.heatPass.uniforms.uCraterUv.value[0] = this.craterScreen.x
    this.heatPass.uniforms.uCraterUv.value[1] = this.craterScreen.y
    this.heatPass.uniforms.uTime.value = this.simTime
    this.heatPass.uniforms.uHeatStrength.value = Math.min(2.2, (this.u.uFireIntensity.value as number) * 0.55)
    if (this.shockAge >= 0) {
      this.heatPass.uniforms.uShockProgress.value = this.shockAge / 2.3
      this.heatPass.uniforms.uShockStrength.value = this.shockStrength
    } else {
      this.heatPass.uniforms.uShockProgress.value = -1
      this.heatPass.uniforms.uShockStrength.value = 0
    }

    const volU = this.volumeMaterial.uniforms
    ;(volU.uInvViewProj.value as THREE.Matrix4).multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).invert()
    ;(volU.uCamPos.value as THREE.Vector3).copy(this.camera.position)

    this.renderer.info.reset()
    this.renderer.setRenderTarget(this.opaqueTarget)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.renderer.setRenderTarget(null)

    // Restore unshaken camera transform for controls / next frame
    this.camera.position.copy(savedPos)
    this.camera.updateMatrixWorld()

    this.composer.render(dt)

    this.frameCount++
    const now = performance.now()
    const frameDelta = now - this.lastFrameTime
    this.lastFrameTime = now
    this.fpsAccum += frameDelta
    this.fpsFrames++
    this.fpsTimer += dt
    if (this.fpsAccum >= 350 || this.fpsFrames >= 30) {
      const fps = (this.fpsFrames * 1000) / Math.max(1, this.fpsAccum)
      this.callbacks.onStats?.({
        fps: fps >= 10 ? Math.round(fps) : Number(fps.toFixed(1)),
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
      })
      this.fpsAccum = 0
      this.fpsFrames = 0
      this.fpsTimer = 0
    }
  }

  private phaseForTime(t: number): PhaseKey {
    if (t < 8) return 'calm'
    if (t < 17) return 'buildup'
    if (t < 24) return 'pulse'
    if (t < 36) return 'surge'
    return 'decay'
  }

  private loop = () => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.loop)
    if (this.paused || document.hidden) {
      this.lastFrameTime = performance.now()
      return
    }
    const now = performance.now()
    const rawDt = (now - this.lastFrameTime) / 1000
    this.lastFrameTime = now
    const dt = Math.min(0.08, Math.max(0.001, rawDt))
    this.advance(dt)
    this.renderFrame(dt)
  }

  private onResize = () => {
    if (this.disposed) return
    const w = Math.max(1, this.container.clientWidth)
    const h = Math.max(1, this.container.clientHeight)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.opaqueTarget.setSize(Math.round(w * dpr), Math.round(h * dpr))
    this.composer.setPixelRatio(dpr)
    this.composer.setSize(w, h)
    this.heatPass.uniforms.uAspect.value = w / h
  }

  private onCanvasPointerDown = () => {
    if (this.cinematic) this.setCinematic(false)
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
    if (e.code === 'Space') {
      e.preventDefault()
      this.triggerPulse()
    } else if (e.key === 'l' || e.key === 'L') {
      this.triggerLightning(3)
    } else if (e.key === 'c' || e.key === 'C') {
      this.setCinematic(!this.cinematic)
    }
  }

  private onVisibilityChange = () => {
    this.lastFrameTime = performance.now()
  }

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault()
    this.callbacks.onContextLost?.()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    this.detachGui()
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('keydown', this.onKeyDown)
    document.removeEventListener('visibilitychange', this.onVisibilityChange)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.onCanvasPointerDown)
    canvas.removeEventListener('webglcontextlost', this.onWebGLContextLost)
    this.resizeObserver.disconnect()
    this.controls.dispose()

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose()
        const m = obj.material
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose())
        else m.dispose()
      }
    })
    for (const v of this.boltVariants) v.geometry.dispose()
    this.noise.dispose()
    this.opaqueTarget.dispose()
    this.depthTexture.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    if (canvas.parentElement === this.container) this.container.removeChild(canvas)
  }
}
