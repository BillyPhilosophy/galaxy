import { NOISE_GLSL } from './common'

export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

export const SKY_FRAG = /* glsl */ `
${NOISE_GLSL}

uniform vec3 uMoonDir;
uniform float uTime;

varying vec3 vDir;

void main() {
  vec3 dir = normalize(vDir);
  float y = dir.y;

  // Deep blue-black night sky gradient
  vec3 zenith = vec3(0.0025, 0.005, 0.016);
  vec3 mid = vec3(0.006, 0.014, 0.036);
  vec3 horizon = vec3(0.018, 0.032, 0.066);
  vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, y));
  col = mix(col, zenith, smoothstep(0.18, 0.75, y));
  col = mix(col, vec3(0.012, 0.018, 0.032), 1.0 - smoothstep(-0.2, 0.0, y));

  // Faint Milky Way band tilted across the sky
  float bandCoord = dot(dir, normalize(vec3(0.55, 0.62, -0.56)));
  float band = exp(-bandCoord * bandCoord * 28.0);
  float mwNoise = fbm3(dir * 2.2 + 4.0);
  col += vec3(0.012, 0.018, 0.034) * band * nrm(mwNoise) * smoothstep(0.05, 0.35, y);

  // Procedural stars on a 3D cell grid (two density layers)
  float starVis = smoothstep(0.03, 0.25, y);
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 230.0 : 410.0;
    vec3 sp = dir * scale;
    vec3 cell = floor(sp);
    vec3 f = fract(sp) - 0.5;
    float h = hash13(cell);
    if (h > 0.965) {
      vec3 jitter = vec3(hash13(cell + 1.7), hash13(cell + 3.1), hash13(cell + 7.3)) - 0.5;
      float d = length(f - jitter * 0.55);
      float mag = hash13(cell + 11.9);
      float radius = 0.055 + 0.07 * mag;
      float star = exp(-d * d / (radius * radius));
      float twinkle = 0.85 + 0.15 * sin(uTime * (1.5 + mag * 3.0) + h * 400.0);
      vec3 tint = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.68), hash13(cell + 5.5));
      float bright = (0.35 + 2.4 * pow(mag, 3.0)) * (layer == 0 ? 1.0 : 0.45);
      col += tint * star * bright * twinkle * starVis;
    }
  }

  // Moon disc and soft cold halo
  float cosM = dot(dir, normalize(uMoonDir));
  float halo = pow(max(cosM, 0.0), 140.0) * 0.12 + pow(max(cosM, 0.0), 1100.0) * 0.55;
  col += vec3(0.32, 0.44, 0.68) * halo;
  float moonDisc = smoothstep(0.99945, 0.99958, cosM);
  if (moonDisc > 0.0) {
    float moonTex = fbm3(dir * 60.0);
    float shade = 0.72 + 0.28 * nrm(moonTex);
    col += vec3(3.8, 4.3, 5.2) * shade * moonDisc;
  }

  // Subtle warm volcanic glow reflected in low sky haze above crater direction
  float plumeGlow = exp(-length(dir.xz) * 5.0) * smoothstep(0.0, 0.12, y) * exp(-y * 5.0);
  col += vec3(0.05, 0.016, 0.004) * plumeGlow;

  gl_FragColor = vec4(col, 1.0);
}
`
