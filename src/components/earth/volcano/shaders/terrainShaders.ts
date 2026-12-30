import { NOISE_GLSL } from './common'
import { LAVA_Y, R_RIM } from '../terrain'

export const TERRAIN_VERT = /* glsl */ `
attribute vec4 aTerrain;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec4 vTerrain;

void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vTerrain = aTerrain;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const TERRAIN_FRAG = /* glsl */ `
${NOISE_GLSL}

uniform float uTime;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uFirePos;
uniform vec3 uFireColor;
uniform float uFireIntensity;
uniform vec3 uJetLightPos;
uniform float uJetLightPower;
uniform float uFountainHeight;
uniform vec3 uLightningPos;
uniform vec3 uLightningColor;
uniform float uLightningPower;
uniform vec4 uImpacts[6];

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec4 vTerrain;

vec3 perturbNormal(vec3 N, vec3 p, float height) {
  vec3 dpdx = dFdx(p);
  vec3 dpdy = dFdy(p);
  float dhdx = dFdx(height);
  float dhdy = dFdy(height);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return normalize(abs(det) * N - grad * 0.4);
}

void main() {
  vec3 wp = vWorldPos;
  float r = length(wp.xz);
  vec3 N = normalize(vNormal);
  float lavaMask = clamp(vTerrain.x, 0.0, 1.0);
  float craterZone = vTerrain.y;
  float slope = vTerrain.z;

  float rockMacro = nrm(noise4(wp * 0.0065).r);
  float rockMid = nrm(fbm3(wp * 0.032));
  float rockFine = nrm(noise4(wp * 0.16).b);
  float bumpH = rockMid * 0.7 + rockFine * 0.3;
  vec3 Nb = perturbNormal(N, wp, bumpH * 2.6);

  // Material layers: dark basalt, oxidized red-brown, summit ash, sulfur crust
  vec3 basalt = vec3(0.032, 0.03, 0.034);
  vec3 oxide = vec3(0.105, 0.038, 0.02);
  vec3 ash = vec3(0.095, 0.092, 0.088);
  vec3 sulfur = vec3(0.34, 0.25, 0.06);

  float oxideMask = smoothstep(0.5, 0.78, rockMacro) * smoothstep(0.12, 0.38, slope) * (1.0 - clamp(craterZone, 0.0, 1.0));
  vec3 albedo = mix(basalt, oxide, oxideMask * 0.8);
  float ashMask = smoothstep(0.72, 1.05, vTerrain.w) * (1.0 - smoothstep(0.25, 0.55, slope)) * (0.5 + 0.5 * rockMid);
  albedo = mix(albedo, ash, clamp(ashMask * 0.65, 0.0, 1.0));

  float sulfBand = exp(-pow((r - ${R_RIM.toFixed(1)}) / 8.0, 2.0)) * smoothstep(0.45, 0.75, noise4(wp * 0.075 + 3.0).b);
  albedo = mix(albedo, sulfur, clamp(sulfBand * 1.1, 0.0, 0.8));

  float groundAsh = smoothstep(200.0, 460.0, r) * (1.0 - slope * 2.0);
  albedo = mix(albedo, vec3(0.042, 0.042, 0.047), groundAsh * 0.5);

  // Lava lake & channels: dark advected crust plates with narrow incandescent cracks
  vec3 lavaEmission = vec3(0.0);
  if (lavaMask > 0.01) {
    vec2 radial = wp.xz / max(r, 0.001);
    vec2 tang = vec2(-radial.y, radial.x);
    float flowVel = 2.0 + 1.2 * uFireIntensity;
    float along = dot(wp.xz, radial) - uTime * flowVel * smoothstep(24.0, 40.0, r);
    float across = dot(wp.xz, tang) + 3.5 * (noise4(vec3(wp.xz * 0.035, 0.2)).r - 0.5);

    float swirlAngle = uTime * 0.05;
    float cs = cos(swirlAngle), sn = sin(swirlAngle);
    vec2 swirlP = mat2(cs, -sn, sn, cs) * wp.xz;
    float lakeFrac = clamp(1.0 - r / 25.0, 0.0, 1.0);
    vec2 sampleP = mix(vec2(across, along) * vec2(0.06, 0.026), swirlP * 0.042, lakeFrac);

    vec4 cell = noise4(vec3(sampleP, 0.37));
    vec4 cell2 = noise4(vec3(sampleP * 2.4 + 0.41, 0.71));
    float edge = cell.a - cell.g;
    float edge2 = cell2.a - cell2.g;
    float warp = (cell.r - 0.5) * 0.03;

    // Narrow glowing fissures between dark cooled crust plates
    float crack = 1.0 - smoothstep(0.008, 0.038, edge + warp);
    float fineCrack = (1.0 - smoothstep(0.006, 0.024, edge2)) * 0.18;

    // Occasional open molten vents near the crater where crust has ruptured
    float nearVent = clamp(1.0 - r / 230.0, 0.0, 1.0);
    float pool = smoothstep(0.75, 0.88, noise4(vec3(sampleP * 0.85, 0.19)).r) * (0.2 + 0.65 * nearVent);
    pool = max(pool, lakeFrac * smoothstep(0.68, 0.84, noise4(vec3(sampleP * 1.4 + uTime * 0.02, 0.52)).r) * 0.62);

    float heat = clamp(crack * 0.92 + fineCrack * 0.55 + pool, 0.0, 1.0);
    float marginCool = mix(0.15, 1.0, smoothstep(0.2, 0.8, lavaMask));
    heat *= marginCool;

    float temp = mix(700.0, 1840.0, heat);
    // Dark plates barely glow; narrow cracks exceed HDR 2.0 for crisp bloom without white-out
    float maxPow = mix(3.4 + 0.55 * uFireIntensity, 2.1 + 0.38 * uFireIntensity, lakeFrac);
    float power = mix(0.025, maxPow, pow(heat, 1.5));
    vec3 lavaCol = blackbody(temp) * power + blackbody(980.0) * 0.035 * (1.0 - heat);
    lavaEmission = lavaCol * lavaMask;
  }

  // Cold moonlight on dark rock
  float ndl = max(dot(Nb, uMoonDir), 0.0);
  float ndlSoft = max(dot(N, uMoonDir), 0.0);
  vec3 moonLight = uMoonColor * (ndl * 0.52 + ndlSoft * 0.16);
  vec3 ambient = vec3(0.011, 0.016, 0.03) * (0.65 + 0.35 * Nb.y);
  vec3 color = albedo * (moonLight + ambient);

  // Warm crater fire point light: localized to inner crater walls & channel beds
  vec3 toFire = uFirePos - wp;
  float fd2 = dot(toFire, toFire);
  float fAtten = 1.0 / (1.0 + fd2 * 0.0014);
  float fNdl = max(dot(Nb, normalize(toFire)), 0.1);
  color += albedo * uFireColor * uFireIntensity * fAtten * 11.0 * fNdl;
  color += albedo * uFireColor * uFireIntensity * exp(-max(wp.y - ${LAVA_Y.toFixed(1)}, 0.0) * 0.12) * craterZone * 0.45;

  // Lava fountain segment light: line of molten liquid high above rim spills warm light onto outer slopes
  vec3 segA = vec3(0.0, ${(LAVA_Y + 3).toFixed(1)}, 0.0);
  vec3 segB = vec3(0.0, float(${LAVA_Y}) + uFountainHeight * 0.78, 0.0);
  vec3 segDir = segB - segA;
  float segT = clamp(dot(wp - segA, segDir) / max(dot(segDir, segDir), 1.0), 0.06, 1.0);
  vec3 jetP = segA + segDir * segT;
  vec3 toJet = jetP - wp;
  float jd2 = dot(toJet, toJet);
  vec3 jDir = toJet * inversesqrt(max(jd2, 1.0));
  float jNdl = max((dot(Nb, jDir) + 0.22) / 1.22, 0.0);
  float jAtten = 1.0 / (1.0 + jd2 * 0.00052);
  vec3 jetTint = vec3(1.0, 0.22, 0.034);
  color += albedo * jetTint * uJetLightPower * jAtten * jNdl * 11.0;
  color += albedo * vec3(1.0, 0.23, 0.035) * uJetLightPower * exp(-max(wp.y - ${LAVA_Y.toFixed(1)}, 0.0) * 0.045) * exp(-r * r / 5600.0) * 0.42;

  // Lightning blue-violet flash on rock
  vec3 toL = uLightningPos - wp;
  float ld2 = dot(toL, toL);
  color += albedo * uLightningColor * uLightningPower / (1.0 + ld2 * 0.0007) * 0.012 * (0.2 + 0.8 * max(dot(Nb, normalize(toL)), 0.0));

  // Bomb landing flashes on rock
  for (int i = 0; i < 6; i++) {
    vec4 imp = uImpacts[i];
    if (imp.w > 0.01) {
      vec3 di = imp.xyz - wp;
      float d2 = dot(di, di);
      color += albedo * vec3(1.0, 0.36, 0.08) * imp.w * 38.0 / (1.0 + d2 * 0.018) * (0.25 + 0.75 * max(dot(Nb, normalize(di)), 0.0));
    }
  }

  color += lavaEmission;

  // Aerial perspective: cold dark valley mist
  vec3 toCam = wp - cameraPosition;
  float dist = length(toCam);
  float heightFog = exp(-max(wp.y, 0.0) * 0.005);
  float mist = 1.0 - exp(-dist * 0.00042 * (0.35 + 0.65 * heightFog));
  mist += smoothstep(850.0, 1650.0, r) * 0.5;
  vec3 mistColor = vec3(0.006, 0.011, 0.024);
  color = mix(color, mistColor, clamp(mist, 0.0, 0.92));

  gl_FragColor = vec4(color, 1.0);
}
`
