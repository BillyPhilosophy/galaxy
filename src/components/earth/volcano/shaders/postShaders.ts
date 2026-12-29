export const HEAT_SHOCK_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAspect: { value: 16 / 9 },
    uCraterUv: { value: [0.5, 0.35] as [number, number] },
    uHeatStrength: { value: 1 },
    uShockProgress: { value: -1 },
    uShockStrength: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uCraterUv;
    uniform float uHeatStrength;
    uniform float uShockProgress;
    uniform float uShockStrength;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec2 uv = vUv;

      // Heat shimmer rising above the volcanic vent (elliptical region above crater)
      vec2 rel = uv - uCraterUv;
      vec2 heatMaskCoord = vec2(rel.x * uAspect / 0.075, (rel.y - 0.065) / 0.15);
      float heatMask = exp(-dot(heatMaskCoord, heatMaskCoord) * 1.35);
      vec2 flowUv = vec2(uv.x * 52.0, uv.y * 34.0 - uTime * 3.4);
      float nx = vnoise(flowUv) - 0.5 + (vnoise(flowUv * 2.3 + 7.1) - 0.5) * 0.45;
      float ny = vnoise(flowUv + 19.3) - 0.5;
      uv += vec2(nx, ny) * 0.0042 * uHeatStrength * heatMask;

      // Expanding shockwave refraction ring (air-density lensing + faint leading edge)
      vec3 ringTint = vec3(0.0);
      if (uShockProgress >= 0.0 && uShockProgress <= 1.0) {
        vec2 dvec = (vUv - uCraterUv) * vec2(uAspect, 1.0);
        float d = length(dvec);
        float ringR = 0.04 + uShockProgress * 1.05;
        float width = 0.032 * (1.0 - 0.55 * uShockProgress);
        float x = (d - ringR) / width;
        float profile = x * exp(-x * x * 0.8);
        float fade = pow(1.0 - uShockProgress, 1.8) * uShockStrength;
        vec2 dir = dvec / max(d, 1e-4) / vec2(uAspect, 1.0);
        uv += dir * profile * 0.032 * fade;
        ringTint += vec3(0.45, 0.52, 0.7) * exp(-x * x * 1.6) * fade * 0.09;
      }

      // Sample linear HDR color before OutputPass tone mapping
      vec3 col = texture2D(tDiffuse, clamp(uv, vec2(0.001), vec2(0.999))).rgb;
      col += ringTint;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
}
