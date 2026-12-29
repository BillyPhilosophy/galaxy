import { NOISE_GLSL } from './common'
import { LAVA_Y } from '../terrain'

export const FULLSCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const VOLUME_FRAG = /* glsl */ `
${NOISE_GLSL}

uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform vec3 uWindVec;
uniform float uPlumeDensity;
uniform float uJetPower;
uniform float uSteamMix;
uniform float uFlowIntensity;

uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uFirePos;
uniform vec3 uFireColor;
uniform float uFireIntensity;
uniform vec3 uLightningPos;
uniform vec3 uLightningColor;
uniform float uLightningPower;
uniform vec4 uImpacts[6];

uniform vec3 uVolMin;
uniform vec3 uVolMax;

varying vec2 vUv;

const float VENT_Y = float(${LAVA_Y + 1});
const float MAX_H = 355.0;

float approxGroundY(float r) {
  float t = clamp(1.0 - r / 300.0, 0.0, 1.0);
  float h = 178.0 * pow(t, 1.5) + 8.0 * exp(-pow((r - 27.0) / 7.5, 2.0));
  float lakeBlend = 1.0 - smoothstep(20.0, 31.0, r);
  h = mix(h, float(${LAVA_Y - 1}) - 1.6, lakeBlend);
  return h - 5.0;
}

// Returns vec2(plumeDensity, flowDensity)
vec2 sampleField(vec3 p, bool lightPass) {
  // ---------------- Plume ----------------
  float h = p.y - VENT_Y;
  float plume = 0.0;
  if (h > -35.0 && h < MAX_H * 1.28) {
    float hf = max(h, 0.0) / MAX_H;
    vec2 centerXZ = uWindVec.xz * (pow(hf, 1.55) * 9.5);
    centerXZ += vec2(sin(h * 0.012 + uTime * 0.22), cos(h * 0.011 - uTime * 0.19)) * (9.0 * hf);

    float rise = 34.0 * uJetPower;
    vec3 adv = vec3(uWindVec.x * 0.2, -rise, uWindVec.z * 0.2) * uTime;
    vec3 sp = p - adv;
    sp.y *= 0.68; // elongate turbulence along updraft

    // Large convective lobes deform plume radius so outline billows instead of a smooth pipe
    float lobeLow = nrm(texture(uNoise, sp * 0.0038 + vec3(0.21, 0.0, 0.47)).r);
    float radius = 14.0 + 84.0 * pow(max(hf, 0.001), 0.8);
    float umbrella = smoothstep(0.64, 1.08, hf) * 88.0;
    radius += umbrella + (lobeLow - 0.5) * (28.0 + 42.0 * hf);

    float d = length(p.xz - centerXZ);
    float q = d / max(radius, 6.0);
    float shape = (1.0 - smoothstep(0.25, 1.06, q)) * smoothstep(-22.0, 12.0, h) * (1.0 - smoothstep(0.85, 1.24, hf));
    // Focused gas jet core right above lava lake (keeps lava pool visible from above)
    shape += (1.0 - smoothstep(0.0, 0.6, q)) * exp(-max(h, 0.0) * 0.035) * 0.22 * step(0.0, h);

    if (shape > 0.003) {
      float low = texture(uNoise, sp * 0.0046 + vec3(0.0, 0.33, 0.0)).r;
      float mid = texture(uNoise, sp * 0.0105 + vec3(0.37, 0.11, 0.61)).r;
      float bil = 1.0 - texture(uNoise, sp * 0.0085 + vec3(0.13, 0.71, 0.29)).g;

      float shapeMod = nrm(low) * 0.5 + nrm(bil) * 0.34 + nrm(mid) * 0.16;
      float body = shape * (0.35 + 1.45 * shapeMod);
      float detail = 0.0;
      if (!lightPass) {
        detail = nrm(texture(uNoise, sp * 0.026).b);
      }
      // Erode boundary with higher frequency noise to form wispy turbulent fringes
      float erosion = (1.0 - clamp(shape, 0.0, 1.0)) * 0.34 + detail * (1.0 - clamp(shape * 1.5, 0.0, 1.0)) * 0.32;
      plume = max(body - erosion - 0.24, 0.0) * 2.05;
    }
    plume *= uPlumeDensity;
  }

  // ---------------- Pyroclastic density currents ----------------
  float flow = 0.0;
  float r = length(p.xz);
  if (uFlowIntensity > 0.01 && r > 22.0 && r < 268.0 && h > -180.0) {
    float hAbove = p.y - approxGroundY(r);
    if (hAbove > -45.0 && hAbove < 72.0) {
      float theta = atan(p.z, p.x);
      float chan = nrm(texture(uNoise, vec3(cos(theta) * 0.28 + 0.5, sin(theta) * 0.28 + 0.5, 0.63) * 1.4).r);
      float surgePhase = r * 0.026 - uTime * 0.42 + chan * 5.0;
      float surge = 0.5 + 0.5 * sin(surgePhase);

      vec3 flowP = p - normalize(vec3(p.x, 0.0, p.z)) * (uTime * 15.0);
      float fn = nrm(fbm3(flowP * 0.012));
      float fbil = 1.0 - texture(uNoise, flowP * 0.018).g;

      float flowH = (10.0 + 24.0 * fn + 10.0 * surge) * (1.0 - smoothstep(120.0, 250.0, r) * 0.55);
      float lobeMask = smoothstep(0.47, 0.73, chan * 0.8 + fn * 0.38) * uFlowIntensity;
      float vert = (1.0 - smoothstep(flowH * 0.26, flowH, hAbove));
      float basal = exp(-max(hAbove, 0.0) * 0.14) * 0.42;
      flow = (vert * (0.35 + 1.05 * fbil) + basal) * lobeMask * smoothstep(24.0, 38.0, r) * (1.0 - smoothstep(200.0, 262.0, r) * 0.7);
    }
  }

  return vec2(plume, flow);
}

float densityOnly(vec3 p) {
  vec2 d = sampleField(p, true);
  return d.x + d.y * 1.05;
}

void main() {
  vec3 sceneCol = texture2D(tColor, vUv).rgb;
  float depth = texture2D(tDepth, vUv).r;

  vec4 farNdc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 farWorld = uInvViewProj * farNdc;
  farWorld /= farWorld.w;
  vec3 rd = normalize(farWorld.xyz - uCamPos);

  float sceneDist = 1e6;
  if (depth < 0.99995) {
    vec4 ndc = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec4 wp = uInvViewProj * ndc;
    wp /= wp.w;
    sceneDist = distance(wp.xyz, uCamPos);
  }

  vec3 invDir = 1.0 / rd;
  vec3 t0 = (uVolMin - uCamPos) * invDir;
  vec3 t1 = (uVolMax - uCamPos) * invDir;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tEnter = max(max(tmin.x, tmin.y), tmin.z);
  float tExit = min(min(tmax.x, tmax.y), tmax.z);

  float tStart = max(tEnter, 0.0);
  float tEnd = min(min(tExit, sceneDist), 4200.0);

  if (tEnd <= tStart) {
    gl_FragColor = vec4(sceneCol, 1.0);
    return;
  }

  vec3 moonDir = normalize(uMoonDir);
  float cosM = dot(rd, moonDir);
  float phase0 = hgPhase(cosM, 0.62);
  float phase1 = hgPhase(cosM, 0.24);

  float sigmaScale = 0.036;
  float ashAlbedo = mix(0.10, 0.2, uSteamMix);

  float span = tEnd - tStart;
  float dt = clamp(span / 90.0, 1.0, 5.6);
  float jitter = ign(gl_FragCoord.xy);
  float t = tStart + jitter * dt;

  vec3 accum = vec3(0.0);
  float trans = 1.0;

  for (int i = 0; i < 112; i++) {
    if (t > tEnd || trans < 0.012) break;
    vec3 p = uCamPos + rd * t;
    vec2 densPair = sampleField(p, false);
    float density = densPair.x + densPair.y;
    float sigmaT = density * sigmaScale;

    if (sigmaT > 1e-5) {
      float flowFrac = densPair.y / max(density, 1e-5);
      vec3 albedoC = mix(vec3(ashAlbedo), vec3(0.1, 0.087, 0.076), flowFrac);

      // --- 5-step secondary raymarch toward moon (self-shadowing) ---
      float tauL = 0.0;
      tauL += densityOnly(p + moonDir * 6.0) * 6.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 14.0) * 8.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 25.0) * 12.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 42.0) * 20.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 68.0) * 32.0 * sigmaScale;

      // Multi-scattering octaves: direct + 2 lower-extinction octaves
      float mOct0 = exp(-tauL);
      float mOct1 = exp(-tauL * 0.26);
      vec3 moonTint = vec3(0.96, 1.0, 1.14);
      vec3 moonIn = moonTint * (
        albedoC * mOct0 * (0.24 + phase0 * 14.0) +
        albedoC * 1.8 * mOct1 * (0.03 + phase1 * 1.1) +
        albedoC * exp(-tauL * 0.08) * 0.02
      ) * 1.55;

      // Dim cool night-sky ambient: backlit side stays deep charcoal grey
      float heightFill = clamp((p.y - VENT_Y) / 330.0, 0.0, 1.0);
      vec3 ambientIn = mix(vec3(0.032, 0.04, 0.062), vec3(0.055, 0.068, 0.1), heightFill) * (albedoC * 1.8) * (0.4 + 0.6 * exp(-tauL * 0.12));

      // --- Crater fire point light (1/d^2 + 3-step shadow march toward crater) ---
      vec3 toFire = uFirePos - p;
      float dFire = length(toFire);
      vec3 fireDir = toFire / max(dFire, 1.0);
      float tauFire = 0.0;
      float fStep = min(dFire * 0.3, 34.0);
      tauFire += densityOnly(p + fireDir * fStep) * fStep * sigmaScale * 0.85;
      tauFire += densityOnly(p + fireDir * (fStep * 2.0)) * fStep * sigmaScale * 0.85;
      tauFire += densityOnly(p + fireDir * (fStep * 3.0)) * fStep * sigmaScale * 0.85;

      float attenFire = 6800.0 / max(dFire * dFire, 900.0);
      float firePhase = 0.5 + hgPhase(dot(rd, -fireDir), 0.32) * 3.2;
      vec3 fireIn = vec3(1.0, 0.19, 0.02) * (uFireIntensity * 0.96 * attenFire) * exp(-tauFire) * (albedoC * 0.85 + flowFrac * 0.005) * firePhase;

      // Incandescent under-glow at base of pyroclastic flow
      float hAboveG = max(p.y - approxGroundY(length(p.xz)), 0.0);
      vec3 flowHeat = vec3(1.0, 0.15, 0.015) * exp(-hAboveG * 0.2) * flowFrac * uFireIntensity * 0.055;

      // --- Volcanic lightning internal blue-violet illumination ---
      vec3 toL = uLightningPos - p;
      float dL2 = dot(toL, toL);
      float lAtten = 1.0 / (1.0 + dL2 * 0.00055);
      vec3 lightIn = uLightningColor * uLightningPower * lAtten * (0.05 + albedoC * 0.9) * exp(-density * 0.12);

      // Bomb impact flashes in nearby dust
      vec3 impactIn = vec3(0.0);
      for (int k = 0; k < 6; k++) {
        vec4 imp = uImpacts[k];
        if (imp.w > 0.05) {
          vec3 di = imp.xyz - p;
          float dd = dot(di, di);
          impactIn += vec3(1.0, 0.28, 0.04) * imp.w * 18.0 / (1.0 + dd * 0.02);
        }
      }

      vec3 totalIn = moonIn + ambientIn + fireIn + flowHeat + lightIn + impactIn * albedoC;

      float stepTrans = exp(-sigmaT * dt);
      accum += trans * totalIn * (1.0 - stepTrans);
      trans *= stepTrans;
    }

    t += dt;
  }

  vec3 outCol = sceneCol * trans + accum;
  gl_FragColor = vec4(outCol, 1.0);
}
`
