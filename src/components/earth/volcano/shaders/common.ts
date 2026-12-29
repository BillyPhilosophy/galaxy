export const NOISE_GLSL = /* glsl */ `
uniform highp sampler3D uNoise;

vec4 noise4(vec3 p) {
  return texture(uNoise, p);
}

float fbm3(vec3 p) {
  float n = 0.0;
  n += 0.55 * texture(uNoise, p).r;
  n += 0.28 * texture(uNoise, p * 2.13 + vec3(0.31, 0.17, 0.53)).b;
  n += 0.17 * texture(uNoise, p * 4.37 + vec3(0.67, 0.41, 0.11)).r;
  return n;
}

// Returns x in ~[0.1, 0.9]; remap helper to expand contrast around 0.5
float nrm(float x) {
  return clamp((x - 0.2) / 0.6, 0.0, 1.0);
}

vec3 blackbody(float kelvin) {
  float x = clamp((kelvin - 1000.0) / 1300.0, 0.0, 1.0);
  vec3 c1 = vec3(1.0, 0.085, 0.006);
  vec3 c2 = vec3(1.0, 0.30, 0.025);
  vec3 c3 = vec3(1.0, 0.62, 0.17);
  vec3 c4 = vec3(1.0, 0.90, 0.62);
  vec3 col = mix(c1, c2, smoothstep(0.0, 0.34, x));
  col = mix(col, c3, smoothstep(0.3, 0.66, x));
  col = mix(col, c4, smoothstep(0.62, 1.0, x));
  return col;
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (12.56637 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 1e-4), 1.5));
}

float ign(vec2 pix) {
  return fract(52.9829189 * fract(dot(pix, vec2(0.06711056, 0.00583715))));
}

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
`

export const MATRICES_GLSL = /* glsl */ `
mat3 rotAxis(vec3 axis, float angle) {
  float s = sin(angle);
  float c = cos(angle);
  float oc = 1.0 - c;
  float x = axis.x, y = axis.y, z = axis.z;
  return mat3(
    oc * x * x + c, oc * x * y + z * s, oc * z * x - y * s,
    oc * x * y - z * s, oc * y * y + c, oc * y * z + x * s,
    oc * z * x + y * s, oc * y * z - x * s, oc * z * z + c
  );
}
`
