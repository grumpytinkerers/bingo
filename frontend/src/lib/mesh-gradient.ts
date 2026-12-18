/** Pure helpers and GLSL for the animated mesh-gradient background. */

export const GLASS_PRISM = ["#a5f3fc", "#c4b5fd", "#f9a8d4"] as const;

/** Vibrant turquoise / pink / purple / orange ribbons over a deep-black canvas. */
export const ENTRY_MESH_COLORS = [
  "#14b8a6",
  "#ec4899",
  "#8b5cf6",
  "#f97316",
] as const;

/** Luminous ribbons on a mostly black field (entry/admin + dark games). */
export const ENTRY_MESH_STYLE = "darkCanvas";
export const ENTRY_MESH_SPEED = 0.55;

/** Deep black anchors for darkCanvas mode (~65–75% of the field). */
export const DARK_CANVAS_INK = "#030408";
export const DARK_CANVAS_VOID = "#000000";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Cap internal canvas width; CSS scales to full viewport (~1/4 area, ~1/16 GPU cost). */
export const MESH_MAX_INTERNAL_WIDTH = 640;
export const MESH_WIDTH_SCALE = 0.5;
/** Target ~30fps: skip draws until at least this many ms have elapsed. */
export const MESH_FRAME_MS = 33;

export type Rgb = [number, number, number];

export type MeshMotion = {
  warp: number;
  drift: number;
  pulse: number;
  glass: number;
  shine: number;
  grain: number;
  darkCanvas: number;
};

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function hexToRgb(hex: string): Rgb | null {
  const match = HEX.exec(hex.trim());
  if (!match) return null;
  let h = match[1]!;
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = Number.parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** First four colors drive the mesh. Further colors can replace the glass prism. */
export function splitMeshPalette(colors: readonly string[]): { base: Rgb[]; prism: Rgb[] } {
  const parsed = colors
    .map((c) => hexToRgb(c))
    .filter((c): c is Rgb => c !== null)
    .slice(0, 8);
  if (parsed.length === 0) return { base: [], prism: [] };
  const base = parsed.slice(0, 4);
  while (base.length < 4) base.push(base[base.length - 1]!);
  const extra = parsed.slice(4);
  const prismSource = extra.length > 0 ? extra : GLASS_PRISM.map((c) => hexToRgb(c)!);
  const prism = prismSource.slice(0, 3);
  while (prism.length < 3) prism.push(prism[prism.length - 1]!);
  return { base, prism };
}

export function meshMotion(style: string | undefined): MeshMotion {
  const base: MeshMotion = {
    warp: 0.16,
    drift: 1,
    pulse: 0,
    glass: 0,
    shine: 0,
    grain: 1,
    darkCanvas: 0,
  };
  switch ((style || "").trim().toLowerCase()) {
    case "pulse":
      return { ...base, warp: 0.13, drift: 1.05, pulse: 1, grain: 0.85 };
    case "glass":
      return { ...base, warp: 0.18, drift: 0.8, glass: 1, darkCanvas: 1, grain: 1 };
    case "shine":
      return { ...base, warp: 0.15, drift: 0.9, shine: 1, darkCanvas: 1, grain: 0.9 };
    case "darkcanvas":
    case "dark-canvas":
    case "ribbons":
      return { ...base, warp: 0.14, drift: 0.7, glass: 1, darkCanvas: 1, grain: 0.85 };
    case "subtle":
      return { ...base, warp: 0.055, drift: 0.4, darkCanvas: 1, grain: 0.6 };
    default:
      return base;
  }
}

export function meshShouldAnimate(reducedMotion: boolean, speed: number): boolean {
  return !reducedMotion && Number.isFinite(speed) && speed > 0;
}

/**
 * Cap WebGL/2D buffer to half viewport width (max 640px) with proportional height.
 * Canvas is CSS-scaled to 100% so organic gradients stay silky at far lower GPU cost.
 */
export function meshInternalSize(
  cssWidth: number,
  cssHeight: number,
  maxWidth = MESH_MAX_INTERNAL_WIDTH,
  widthScale = MESH_WIDTH_SCALE,
): { width: number; height: number } {
  const safeCssW = Math.max(1, cssWidth);
  const safeCssH = Math.max(1, cssHeight);
  const width = Math.max(2, Math.min(Math.round(safeCssW * widthScale), maxWidth));
  const height = Math.max(2, Math.round(width * (safeCssH / safeCssW)));
  return { width, height };
}

/** True when the previous draw was recent enough that this frame should be skipped. */
export function meshShouldSkipFrame(elapsedMs: number, frameMs = MESH_FRAME_MS): boolean {
  return elapsedMs < frameMs;
}

/** Pause the RAF loop while the tab is hidden. */
export function meshShouldPauseForVisibility(hidden: boolean): boolean {
  return hidden;
}

export const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER = `
precision mediump float;

uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_p0;
uniform vec3 u_p1;
uniform vec3 u_p2;
uniform float u_warp;
uniform float u_drift;
uniform float u_pulse;
uniform float u_glass;
uniform float u_shine;
uniform float u_grain;
uniform float u_darkCanvas;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.02;
    a *= 0.5;
  }
  return v;
}

float ign(vec2 px) {
  return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
}

vec3 pick4(float i, vec3 a, vec3 b, vec3 c, vec3 d) {
  if (i < 0.5) return a;
  if (i < 1.5) return b;
  if (i < 2.5) return c;
  return d;
}

vec3 meshColor(vec2 uv, float t) {
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int y = 0; y < 3; y++) {
    for (int x = 0; x < 3; x++) {
      float fx = float(x);
      float fy = float(y);
      float phase = fx * 1.7 + fy * 2.3;
      vec2 p = vec2(fx / 2.0, fy / 2.0);
      p += vec2(
        sin(t * 0.23 * u_drift + phase) * 0.12,
        cos(t * 0.19 * u_drift + phase * 1.3) * 0.12
      );
      vec3 tint = pick4(mod(fx + fy * 2.0, 4.0), u_c0, u_c1, u_c2, u_c3);
      float d = length(uv - p);
      float w = 1.0 / pow(d * d + 0.018, 1.35);
      sum += tint * w;
      wsum += w;
    }
  }
  return sum / wsum;
}

/** Soft luminous pools/ribbons on a deep-black field (black dominates ~65–75%). */
vec3 darkCanvasColor(vec2 uv, float t) {
  vec3 ink = vec3(0.012, 0.016, 0.031);
  vec3 glow = vec3(0.0);
  float cover = 0.0;
  for (int y = 0; y < 3; y++) {
    for (int x = 0; x < 3; x++) {
      float fx = float(x);
      float fy = float(y);
      float phase = fx * 1.7 + fy * 2.3;
      vec2 p = vec2(0.18 + fx * 0.32, 0.22 + fy * 0.28);
      p += vec2(
        sin(t * 0.21 * u_drift + phase) * 0.16,
        cos(t * 0.17 * u_drift + phase * 1.25) * 0.14
      );
      vec3 tint = pick4(mod(fx + fy * 2.0, 4.0), u_c0, u_c1, u_c2, u_c3);
      float d = length((uv - p) * vec2(1.15, 1.0));
      float ribbon = fbm(uv * 2.4 + p * 1.8 + vec2(t * 0.03, -t * 0.025));
      float w = exp(-d * d * 11.0) * (0.55 + 0.45 * ribbon);
      glow += tint * w;
      cover += w;
    }
  }
  float mask = clamp(cover * 0.55, 0.0, 0.38);
  vec3 col = mix(ink, ink + glow * 1.35, mask / 0.38);
  float vig = smoothstep(0.35, 1.2, length((uv - 0.5) * vec2(1.2, 1.05)));
  col = mix(col, vec3(0.0), vig * 0.55);
  return col;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float t = u_time;
  vec2 n = vec2(
    fbm(uv * 1.8 + vec2(t * 0.05 * u_drift, 1.7)),
    fbm(uv * 1.8 + vec2(4.2, -t * 0.04 * u_drift))
  );
  vec2 warped = uv + (n - 0.5) * u_warp;
  vec3 col = u_darkCanvas > 0.5 ? darkCanvasColor(warped, t) : meshColor(warped, t);

  if (u_pulse > 0.5) {
    float wave = 0.5 + 0.5 * sin(uv.x * 2.2 + uv.y * 1.15 - t * 1.25);
    float wave2 = 0.5 + 0.5 * sin(uv.x * 1.5 - uv.y * 1.9 + t * 1.05 + 1.7);
    vec3 lights = mix(u_c1, u_c2, wave);
    float mask = smoothstep(0.2, 0.85, fbm(uv * 2.0 + vec2(t * 0.07, -t * 0.05)));
    float amt = u_darkCanvas > 0.5 ? 0.22 : 0.26;
    col = mix(col, lights, (amt + 0.28 * wave2) * mask);
  }

  if (u_glass > 0.5) {
    float ribbon = fbm(uv * 3.1 + vec2(t * 0.035, -t * 0.028));
    vec3 prism = mix(u_p0, mix(u_p1, u_p2, ribbon), smoothstep(0.15, 0.85, ribbon));
    float sheen = smoothstep(0.32, 0.82, fbm(uv * 1.55 - vec2(t * 0.02, t * 0.015)));
    float amt = u_darkCanvas > 0.5 ? 0.14 : 0.22;
    col = mix(col, prism, amt * sheen);
    if (u_darkCanvas < 0.5) col = mix(col, u_c2, 0.06);
  }

  if (u_shine > 0.5) {
    float sweep = 0.18 + 0.64 * (0.5 + 0.5 * sin(t * 0.32));
    float band = exp(-pow(uv.x * 0.82 + uv.y * 0.42 - sweep, 2.0) * 20.0);
    float amt = u_darkCanvas > 0.5 ? 0.32 : 0.5;
    col = mix(col, u_c3, band * amt);
    if (u_darkCanvas < 0.5) col = mix(col, u_c1, 0.1);
    else col = mix(col, u_c1, band * 0.12);
  }

  if (u_darkCanvas < 0.5) {
    float vig = smoothstep(0.42, 1.15, length((uv - 0.5) * vec2(1.12, 1.0)));
    col = mix(col, u_c0, vig * 0.42);
  }

  float grain = ign(gl_FragCoord.xy + vec2(u_time * 13.0, u_time * 7.0));
  col += (grain - 0.5) * (2.4 / 255.0) * u_grain;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
