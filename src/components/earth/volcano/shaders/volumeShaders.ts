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
uniform float uFountainPower;
uniform float uFountainHeight;

uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uFirePos;
uniform vec3 uFireColor;
uniform float uFireIntensity;
uniform vec3 uJetLightPos;
uniform float uJetLightPower;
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
      // Gas-thrust lava fountain carves a clear low-ash conduit through the base of the ash plume
      float jetClear = exp(-pow(d / 27.0, 2.0)) * exp(-pow(max(h, 0.0) / (uFountainHeight * 0.85 + 10.0), 2.0)) * clamp(uFountainPower, 0.0, 1.6);
      plume *= 1.0 - clamp(jetClear * 0.78, 0.0, 0.9);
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
      float basal = exp(-max(hAbove, 0.0) * 0.14) * 0.25;
      flow = (vert * (0.35 + 1.05 * fbil) + basal) * lobeMask * smoothstep(24.0, 38.0, r) * (1.0 - smoothstep(200.0, 262.0, r) * 0.7);
    }
  }

  return vec2(plume, flow);
}

float densityOnly(vec3 p) {
  vec2 d = sampleField(p, true);
  return d.x + d.y * 2.1;
}

// Returns vec2(lavaDensity, heat01). Optically thick incandescent melt that cools and crusts upward.
vec2 sampleLava(vec3 p) {
  float h = p.y - ${(LAVA_Y - 0.5).toFixed(1)};
  float H = max(uFountainHeight, 4.0);
  if (uFountainPower < 0.02 || h < -2.0 || h > H * 1.15) return vec2(0.0);

  float hn = clamp(h / H, 0.0, 1.2);
  vec2 lean = uWindVec.xz * 0.13 * hn * hn;
  lean += vec2(sin(uTime * 1.7), cos(uTime * 1.3)) * (1.1 * hn * hn);
  vec2 xz = p.xz - lean;

  float riseV = 36.0 + 24.0 * uFountainPower;
  vec3 q = vec3(xz.x, p.y - uTime * riseV, xz.y);

  float nLow = nrm(texture(uNoise, q * vec3(0.03, 0.01, 0.03) + vec3(0.13, 0.0, 0.37)).r);
  float nMid = nrm(texture(uNoise, q * vec3(0.072, 0.026, 0.072) + vec3(0.51, 0.22, 0.09)).b);
  float bil = 1.0 - texture(uNoise, q * vec3(0.058, 0.021, 0.058) + vec3(0.71, 0.4, 0.2)).g;

  // Single coherent vent nozzle at base that splays into side branches only higher up
  vec2 o1 = vec2(0.6 + hn * 8.0, -0.5 - hn * 4.0);
  vec2 o2 = vec2(-0.7 - hn * 6.8, 0.6 + hn * 6.2);
  float r0 = length(xz);
  float r1 = length(xz - o1);
  float r2 = length(xz - o2);

  float baseR = (3.3 + 1.85 * uFountainPower);
  float fan = 1.0 + 0.8 * pow(hn, 1.4);
  float nozzle = smoothstep(-1.0, 8.0, h);
  float rMain = baseR * fan * mix(0.62, 1.0, nozzle);
  float bulge = 0.66 + 0.6 * nLow + 0.42 * (nMid - 0.5);

  float d0 = 1.0 - smoothstep(rMain * bulge * 0.42, rMain * bulge * 0.96, r0);
  float rSub = rMain * 0.58 * (0.8 + 0.4 * sin(uTime * 2.3 + r1));
  float branchIn = smoothstep(0.12, 0.42, hn);
  float d1 = (1.0 - smoothstep(rSub * bulge * 0.2, rSub * bulge, r1)) * 0.88 * branchIn;
  float d2 = (1.0 - smoothstep(rSub * bulge * 0.2, rSub * bulge, r2)) * 0.82 * branchIn;

  float col = max(d0, max(d1, d2));
  float topFade = 1.0 - smoothstep(0.68, 1.06, hn + (nMid - 0.5) * 0.28);
  float body = col * topFade;

  // Continuous molten stream at base, eroding into clots and filaments toward the breakup zone
  float breakup = smoothstep(0.25, 1.0, hn);
  float erosion = (1.0 - breakup * 0.7) * 0.14 + breakup * (1.0 - nMid) * 0.85 + (1.0 - bil) * 0.26;
  float dens = max(body - erosion * 0.62, 0.0) * 2.6 * uFountainPower;

  // Dark cooling skin plates vs narrow incandescent fissures and exposed melt pockets
  float crustField = nMid * 0.58 + bil * 0.42 + hn * 0.18;
  float openMelt = 1.0 - smoothstep(0.38, 0.62, crustField);
  float crack = 1.0 - smoothstep(0.01, 0.045, abs(nMid - 0.5));
  float coreGlow = (1.0 - smoothstep(0.0, rMain * 1.15, r0)) * (1.0 - 0.55 * hn);
  float rawHeat = openMelt * (0.66 - 0.24 * hn) + crack * 0.38;
  float heat = clamp(mix(rawHeat, 0.78, coreGlow * 0.42 * (1.0 - hn * 0.6)), 0.0, 1.0);

  return vec2(dens, heat);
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

  // Precompute ray overlap interval [tJ0, tJ1] with lava fountain bounding cylinder
  float tJ0 = 1e6;
  float tJ1 = -1e6;
  if (uFountainPower > 0.02) {
    float rj = 34.0 + 9.0 * min(uFountainPower, 2.2);
    float y0 = ${(LAVA_Y - 1.0).toFixed(1)};
    float y1 = VENT_Y + uFountainHeight * 1.15 + 4.0;
    float a = dot(rd.xz, rd.xz);
    float b = dot(uCamPos.xz, rd.xz);
    float c = dot(uCamPos.xz, uCamPos.xz) - rj * rj;
    float disc = b * b - a * c;
    if (disc >= 0.0 && a > 1e-6) {
      float sq = sqrt(disc);
      float tc0 = (-b - sq) / a;
      float tc1 = (-b + sq) / a;
      float ry = abs(rd.y) > 1e-5 ? rd.y : (rd.y >= 0.0 ? 1e-5 : -1e-5);
      float ty0 = (y0 - uCamPos.y) / ry;
      float ty1 = (y1 - uCamPos.y) / ry;
      tJ0 = max(max(min(tc0, tc1), min(ty0, ty1)), tStart);
      tJ1 = min(min(max(tc0, tc1), max(ty0, ty1)), tEnd);
    }
  }

  float span = tEnd - tStart;
  float dt = clamp(span / 90.0, 1.0, 5.6);
  float jitter = ign(gl_FragCoord.xy);
  float t = tStart + jitter * dt;

  vec3 accum = vec3(0.0);
  float trans = 1.0;

  for (int i = 0; i < 112; i++) {
    if (t > tEnd || trans < 0.012) break;
    vec3 p = uCamPos + rd * t;

    // 4-point quadrature of lava density & heat over [t, t+dt] without shrinking smoke step size
    float lavaD = 0.0;
    float lavaHeat = 0.0;
    if (tJ1 > tJ0 && t + dt > tJ0 && t < tJ1) {
      float lo = max(t, tJ0);
      float hi = min(t + dt, tJ1);
      float spanL = hi - lo;
      float accD = 0.0;
      float accDH = 0.0;
      for (int k = 0; k < 4; k++) {
        vec2 s = sampleLava(uCamPos + rd * (lo + spanL * ((float(k) + 0.5) * 0.25)));
        accD += s.x;
        accDH += s.x * s.y;
      }
      float frac = clamp(spanL / dt, 0.0, 1.0);
      lavaD = (accD * 0.25) * frac;
      lavaHeat = accD > 1e-4 ? accDH / accD : 0.0;
    }

    vec2 densPair = sampleField(p, false);
    float density = densPair.x + densPair.y;
    float sigmaT = densPair.x * sigmaScale + densPair.y * 0.075;
    float lavaSigma = lavaD * 0.36;
    float totalSigma = sigmaT + lavaSigma;

    if (totalSigma > 1e-5) {
      float flowFrac = densPair.y / max(density, 1e-5);
      vec3 albedoC = mix(vec3(ashAlbedo), vec3(0.042, 0.038, 0.036), flowFrac);

      // --- 4-sample weighted secondary raymarch toward moon (self-shadowing) ---
      float tauL = 0.0;
      tauL += densityOnly(p + moonDir * 7.0) * 7.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 20.0) * 13.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 39.0) * 18.0 * sigmaScale;
      tauL += densityOnly(p + moonDir * 66.0) * 30.0 * sigmaScale;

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
      float fDist = min(dFire, 95.0);
      float tauFire = (densityOnly(p + fireDir * (fDist * 0.28)) * 0.45 +
        densityOnly(p + fireDir * (fDist * 0.72)) * 0.55) * fDist * sigmaScale * 0.85;

      float attenFire = 6800.0 / max(dFire * dFire, 900.0);
      float firePhase = 0.5 + hgPhase(dot(rd, -fireDir), 0.32) * 3.2;
      vec3 fireIn = vec3(1.0, 0.19, 0.02) * (uFireIntensity * 0.96 * attenFire) * exp(-tauFire) * (albedoC * 0.85 + flowFrac * 0.005) * firePhase;

      // Elevated lava fountain light illuminating surrounding smoke column & pyroclastic flow from above
      vec3 toJetL = uJetLightPos - p;
      float dJ2 = dot(toJetL, toJetL);
      float dJ = sqrt(dJ2);
      vec3 jLDir = toJetL / max(dJ, 1.0);
      float tauJ = density * sigmaScale * min(dJ * 0.6, 38.0) * 1.3;
      float jAtt = 8200.0 / max(dJ2, 650.0);
      float jPhase = 0.55 + hgPhase(dot(rd, -jLDir), 0.3) * 3.0;
      vec3 jetIn = vec3(1.0, 0.2, 0.025) * (uJetLightPower * 0.24 * jAtt) * exp(-tauJ) * (albedoC * 0.8 + flowFrac * 0.002) * jPhase;

      // Incandescent under-glow at base of pyroclastic flow (dark ash above, ember-lit surge front below)
      float hAboveG = max(p.y - approxGroundY(length(p.xz)), 0.0);
      vec3 flowHeat = vec3(1.0, 0.16, 0.018) * exp(-hAboveG * 0.11) * flowFrac * uFireIntensity * 0.11;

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

      vec3 totalIn = moonIn + ambientIn + fireIn + jetIn + flowHeat + lightIn + impactIn * albedoC;

      // Emission + absorption exact integral for (smoke in-scatter) + (lava self-emission)
      float kelvin = mix(1000.0, 1920.0, lavaHeat);
      vec3 lavaRad = blackbody(kelvin) * mix(0.26, 2.6, pow(lavaHeat, 1.9));
      float stepTrans = exp(-totalSigma * dt);
      float integralW = (1.0 - stepTrans) / totalSigma;
      accum += trans * (totalIn * sigmaT + lavaRad * lavaSigma) * integralW;
      trans *= stepTrans;
    }

    t += dt;
  }

  vec3 outCol = sceneCol * trans + accum;
  gl_FragColor = vec4(outCol, 1.0);
}
`
