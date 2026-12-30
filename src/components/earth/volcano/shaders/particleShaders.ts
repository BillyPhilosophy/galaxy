import { MATRICES_GLSL, NOISE_GLSL } from './common'

export const BOMB_VERT = /* glsl */ `
${MATRICES_GLSL}

attribute vec3 aBOrigin;
attribute vec3 aBVel;
attribute vec4 aBData; // x: tLaunch, y: tImpact, z: size, w: seed

uniform float uCycleTime;
uniform float uBombFrac;
uniform float uGravity;

varying vec3 vLocalPos;
varying vec3 vNormalW;
varying float vLifeU;
varying float vSeed;

void main() {
  float age = mod(uCycleTime - aBData.x + 44.0, 44.0);
  float gate = fract(aBData.w * 7.137);
  if (age >= aBData.y || gate > uBombFrac) {
    gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
    vLifeU = 1.0;
    vLocalPos = position;
    vNormalW = vec3(0.0, 1.0, 0.0);
    vSeed = aBData.w;
    return;
  }
  float lifeU = clamp(age / max(aBData.y, 0.01), 0.0, 1.0);
  vec3 center = aBOrigin + aBVel * age + vec3(0.0, -0.5 * uGravity * age * age, 0.0);
  mat3 R = rotAxis(normalize(vec3(sin(aBData.w * 13.0), cos(aBData.w * 7.0), sin(aBData.w * 29.0))), age * (1.8 + aBData.w * 3.0));
  float sz = aBData.z * (1.0 - 0.2 * lifeU);
  vec3 local = R * (position * sz);
  vLocalPos = position * 1.7 + vec3(aBData.w * 31.7);
  vNormalW = normalize(mat3(modelMatrix) * (R * normal));
  vSeed = aBData.w;
  vLifeU = lifeU;
  gl_Position = projectionMatrix * viewMatrix * vec4(center + local, 1.0);
}
`

export const BOMB_FRAG = /* glsl */ `
${NOISE_GLSL}

uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform float uFireIntensity;

varying vec3 vLocalPos;
varying vec3 vNormalW;
varying float vLifeU;
varying float vSeed;

void main() {
  vec4 n = noise4(vLocalPos * 0.45);
  float edge = n.a - n.g;
  float crack = 1.0 - smoothstep(0.015, 0.075, edge);
  // Dark basalt crust with incandescent fissures; cools along flight
  float heat = clamp(crack * (1.15 - 0.55 * vLifeU) + (1.0 - vLifeU) * 0.07, 0.0, 1.0);
  float temp = mix(950.0, 2200.0, heat);
  vec3 emission = blackbody(temp) * mix(0.18, 4.2, pow(heat, 1.4)) * (0.8 + 0.3 * uFireIntensity);
  float ndl = max(dot(normalize(vNormalW), uMoonDir), 0.0);
  vec3 rock = vec3(0.04, 0.038, 0.042) * (uMoonColor * ndl * 1.4 + vec3(0.2, 0.3, 0.5));
  // Hot rim light from own incandescence
  rock += blackbody(1500.0) * 0.25 * (1.0 - vLifeU) * pow(1.0 - abs(dot(normalize(vNormalW), vec3(0.0, 1.0, 0.0))), 2.0);
  gl_FragColor = vec4(rock + emission, 1.0);
}
`

export const LAVA_GLOB_VERT = /* glsl */ `
attribute vec3 aBOrigin;
attribute vec3 aBVel;
attribute vec4 aBData; // x: launch offset in period, y: flight lifetime, z: size, w: seed

uniform float uCycleTime;
uniform float uGlobPeriod;
uniform float uGlobFrac;
uniform float uGravity;
uniform float uFountainPower;

varying vec3 vLocalPos;
varying vec3 vNormalW;
varying float vLifeU;
varying float vSeed;

void main() {
  float age = mod(uCycleTime - aBData.x + uGlobPeriod * 4.0, uGlobPeriod);
  float gate = fract(aBData.w * 7.137);
  if (age >= aBData.y || gate > uGlobFrac) {
    gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
    vLocalPos = position;
    vNormalW = vec3(0.0, 1.0, 0.0);
    vLifeU = 1.0;
    vSeed = aBData.w;
    return;
  }
  float lifeU = clamp(age / max(aBData.y, 0.01), 0.0, 1.0);
  vec3 center = aBOrigin + aBVel * age + vec3(0.0, -0.5 * uGravity * age * age, 0.0);
  vec3 vel = aBVel + vec3(0.0, -uGravity * age, 0.0);
  float spd = length(vel);
  vec3 f = vel / max(spd, 1e-4);
  vec3 upRef = abs(f.y) > 0.94 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 rgt = normalize(cross(f, upRef));
  vec3 up = cross(rgt, f);
  mat3 basis = mat3(rgt, f, up);

  float stretch = 1.15 + spd * 0.02 * (0.8 + 0.4 * aBData.w);
  float radialShrink = 1.0 / sqrt(stretch);
  float sz = aBData.z * (1.0 - 0.26 * lifeU);
  vec3 scaleVec = vec3(sz * radialShrink, sz * stretch, sz * radialShrink);
  vec3 local = basis * (position * scaleVec);

  vLocalPos = position * 2.1 + vec3(aBData.w * 23.1);
  vNormalW = normalize(mat3(modelMatrix) * (basis * (normal / scaleVec)));
  vLifeU = lifeU;
  vSeed = aBData.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(center + local, 1.0);
}
`

export const LAVA_GLOB_FRAG = /* glsl */ `
${NOISE_GLSL}

uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform float uFountainPower;

varying vec3 vLocalPos;
varying vec3 vNormalW;
varying float vLifeU;
varying float vSeed;

void main() {
  vec4 n = noise4(vLocalPos * 0.55);
  vec4 n2 = noise4(vLocalPos * 1.3 + 4.1);
  float crustPattern = n.r * 0.62 + n2.r * 0.38;
  float molten = smoothstep(0.48, 0.74, crustPattern + (1.0 - vLifeU) * 0.24 - vLifeU * 0.2);
  float crack = 1.0 - smoothstep(0.006, 0.03, abs(crustPattern - 0.43));
  float heat = clamp(max(molten, crack * 0.85) * (1.0 - 0.35 * vLifeU), 0.0, 1.0);
  float temp = mix(1000.0, 1920.0, heat);
  float power = mix(0.09, 3.4, pow(heat, 1.8)) * (0.85 + 0.25 * uFountainPower);
  vec3 emission = blackbody(temp) * power;
  float ndl = max(dot(normalize(vNormalW), uMoonDir), 0.0);
  vec3 rock = vec3(0.05, 0.032, 0.028) * (uMoonColor * ndl * 0.8 + vec3(0.2, 0.15, 0.2));
  gl_FragColor = vec4(rock + emission, 1.0);
}
`

export const TRAIL_VERT = /* glsl */ `
attribute vec3 aBOrigin;
attribute vec3 aBVel;
attribute vec4 aBData;
attribute vec2 aSeg; // x: k/K start fraction, y: 1/K span

uniform float uCycleTime;
uniform float uBombFrac;
uniform float uGravity;

varying vec2 vUv;
varying float vAlpha;
varying float vHeat;
varying float vSegSeed;

void main() {
  float age = mod(uCycleTime - aBData.x + 44.0, 44.0);
  float gate = fract(aBData.w * 7.137);
  float dtSeg = 0.13;
  float aHead = age - aSeg.x * 12.0 * dtSeg;
  float aTail = aHead - aSeg.y * 12.0 * dtSeg;

  if (gate > uBombFrac || aHead < 0.0 || aHead >= aBData.y) {
    gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
    vUv = uv;
    vAlpha = 0.0;
    vHeat = 0.0;
    vSegSeed = 0.0;
    return;
  }
  aTail = max(aTail, 0.0);
  vec3 pHead = aBOrigin + aBVel * aHead + vec3(0.0, -0.5 * uGravity * aHead * aHead, 0.0);
  vec3 pTail = aBOrigin + aBVel * aTail + vec3(0.0, -0.5 * uGravity * aTail * aTail, 0.0);

  vec3 dir = normalize(pHead - pTail + vec3(0.0, 1e-4, 0.0));
  vec3 toCam = normalize(cameraPosition - pHead);
  vec3 side = normalize(cross(dir, toCam));

  float s = position.y + 0.5; // 0 tail, 1 head of segment
  float frac = aSeg.x + s * aSeg.y; // 0 oldest .. 1 youngest overall
  float width = aBData.z * 0.22 * pow(frac, 0.85);
  vec3 center = mix(pTail, pHead, s);
  vec3 wp = center + side * position.x * width * 2.0;

  vUv = uv;
  vAlpha = pow(frac, 1.6) * smoothstep(0.0, 0.06, aTail + (aHead - aTail) * s);
  vHeat = frac;
  vSegSeed = frac;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`

export const TRAIL_FRAG = /* glsl */ `
varying vec2 vUv;
varying float vAlpha;
varying float vHeat;
varying float vSegSeed;

void main() {
  float across = (vUv.x - 0.5) * 2.0;
  float profile = exp(-across * across * 4.0);
  float sparkTex = 0.6 + 0.4 * sin(vSegSeed * 95.0) * sin(vSegSeed * 31.0 + 1.2);
  sparkTex = clamp(sparkTex, 0.15, 1.0);
  vec3 col = mix(vec3(1.2, 0.13, 0.012), vec3(3.8, 1.55, 0.32), vHeat);
  gl_FragColor = vec4(col * profile * vAlpha * sparkTex, 0.0);
}
`

export const EMBER_VERT = /* glsl */ `
${NOISE_GLSL}

attribute vec4 aSeed;
attribute vec4 aSeed2;

uniform float uTime;
uniform float uEruption; // 0..1+ overall activity
uniform float uEmberAmount; // 0..1.5 spawn fraction
uniform vec3 uWindVec;
uniform float uSizeScale;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float period = mix(5.0, 12.5, aSeed.x);
  float speedT = uTime * mix(0.8, 1.2, aSeed.y) + aSeed.z * 113.0;
  float cycleIdx = floor(speedT / period);
  float age = mod(speedT, period);
  float u = age / period;

  float r1 = hash11(aSeed.x * 91.7 + cycleIdx * 13.37);
  float r2 = hash11(aSeed.y * 47.3 + cycleIdx * 29.11);
  float r3 = hash11(aSeed.z * 63.9 + cycleIdx * 7.71);

  float spawnR = sqrt(r1) * (10.0 + 14.0 * uEruption);
  float spawnA = r2 * 6.2831853;
  vec3 spawn = vec3(cos(spawnA) * spawnR, 147.0 + r3 * 8.0, sin(spawnA) * spawnR);

  float riseV = (28.0 + 54.0 * aSeed.w) * (0.5 + 0.75 * uEruption);
  float y = spawn.y + riseV * (1.0 - exp(-age * 0.38)) / 0.38;

  // Initial radial burst slows down; wind and turbulence take over
  float burstV = (14.0 + 36.0 * r3) * uEruption;
  vec2 radial = vec2(cos(spawnA), sin(spawnA));
  vec2 burstXZ = radial * burstV * (1.0 - exp(-age * 0.9)) / 0.9;
  vec3 swirl = vec3(
    sin(y * 0.055 + uTime * 1.3 + r1 * 30.0),
    sin(uTime * 0.9 + r2 * 20.0) * 0.5,
    cos(y * 0.048 + uTime * 1.1 + r2 * 25.0)
  ) * (3.0 + 7.5 * u) * (0.6 + 0.6 * uEruption);

  vec3 center = spawn;
  center.xz += burstXZ + uWindVec.xz * age * (0.32 + 0.25 * u);
  center.y = y + swirl.y;
  center += swirl;

  float gate = fract(aSeed.w * 17.31 + aSeed2.w * 3.71);
  float alive = clamp((uEmberAmount - gate) * 5.0, 0.0, 1.0);

  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

  float dist = length(center - cameraPosition);
  float baseSize = mix(0.22, 0.64, aSeed2.y) * (1.0 - 0.5 * u) * uSizeScale * (0.8 + 0.4 * uEruption);
  float minSize = dist * 0.00125;
  float maxSize = dist * 0.0135; // cap angular size (~18px at 1080p) for close sparks
  float size = clamp(baseSize, minSize, maxSize);
  float sizeComp = (baseSize * baseSize) / (size * size);

  vec3 wp = center + (camRight * position.x + camUp * position.y) * size;

  // Blackbody-like lifecycle: yellow-white -> orange -> dark red
  vec3 cHot = vec3(6.8, 4.3, 1.6);
  vec3 cMid = vec3(4.2, 1.15, 0.16);
  vec3 cCold = vec3(1.15, 0.12, 0.015);
  vec3 col = mix(cHot, cMid, smoothstep(0.0, 0.32, u));
  col = mix(col, cCold, smoothstep(0.25, 0.85, u));

  vColor = col;
  vAlpha = smoothstep(0.0, 0.035, u) * pow(1.0 - u, 1.35) * alive * clamp(sizeComp * 1.4, 0.08, 1.0);
  vUv = uv;

  if (alive <= 0.001) {
    gl_Position = vec4(4.0, 4.0, 4.0, 1.0);
    return;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`

export const EMBER_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 4.5) + 0.25 * exp(-r2 * 1.6);
  gl_FragColor = vec4(vColor * core * vAlpha, 0.0);
}
`

export const ASH_VERT = /* glsl */ `
uniform float uTime;
uniform vec3 uBoxSize;
uniform vec3 uCenter;
uniform float uWindSpeed;
uniform float uFallSpeed;
uniform float uPointScale;

attribute vec3 aSeed;

varying float vAlpha;
varying float vWarm;

void main() {
  vec3 p = position;
  // Drift downward and with wind, wrapped inside a moving box
  p.y -= uTime * (uFallSpeed * (0.6 + 0.8 * aSeed.x));
  p.x += uTime * uWindSpeed * 0.55 + sin(uTime * 0.8 + aSeed.y * 20.0) * 3.5;
  p.z += uTime * uWindSpeed * 0.22 + cos(uTime * 0.7 + aSeed.z * 20.0) * 3.5;

  vec3 rel = mod(p - uCenter + uBoxSize * 0.5, uBoxSize) - uBoxSize * 0.5;
  vec3 wp = uCenter + rel;

  vec4 mv = viewMatrix * vec4(wp, 1.0);
  float dist = -mv.z;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPointScale * (0.7 + 0.8 * aSeed.z) / max(dist, 2.0), 1.0, 9.0);

  // Soft fade near wrap edges and near camera
  vec3 edge = abs(rel) / (uBoxSize * 0.5);
  float edgeFade = 1.0 - smoothstep(0.72, 1.0, max(edge.x, max(edge.y, edge.z)));
  vAlpha = edgeFade * smoothstep(2.0, 14.0, dist) * (0.2 + 0.35 * aSeed.y);
  vWarm = exp(-length(wp - vec3(0.0, 115.0, 0.0)) * 0.018);
}
`

export const ASH_FRAG = /* glsl */ `
uniform float uFireIntensity;
varying float vAlpha;
varying float vWarm;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float r2 = dot(p, p) * 4.0;
  if (r2 > 1.0) discard;
  float shape = exp(-r2 * 2.5);
  vec3 col = mix(vec3(0.085, 0.09, 0.105), vec3(0.9, 0.3, 0.06), vWarm * 0.7 * uFireIntensity);
  gl_FragColor = vec4(col, shape * vAlpha);
}
`
