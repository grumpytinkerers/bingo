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

/** Deep black anchors for darkCanvas mode (~75–80% of the field). */
export const DARK_CANVAS_INK = "#030408";
export const DARK_CANVAS_VOID = "#000000";

/**
 * Quadrant anchors for the four entry accents (turquoise / pink / purple / orange).
 * Gentle drift keeps each blob in its wide edge/corner; they never orbit through center.
 */
export const DARK_CANVAS_BLOB_ANCHORS: readonly [number, number][] = [
  [0.15, 0.2],
  [0.85, 0.22],
  [0.18, 0.82],
  [0.84, 0.78],
];

/** Compact Gaussian falloff so ~75–80% of the field stays pure black. */
export const DARK_CANVAS_FALLOFF = 40;
/** Bounded coverage intensity (~0.50–0.60 peak); prevents additive white blowout. */
export const DARK_CANVAS_MASK_SCALE = 0.55;
/** Drift amplitude (±0.10–0.14) — enough motion, not enough to meet in the middle. */
export const DARK_CANVAS_DRIFT = 0.12;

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

export type DarkCanvasLuminanceStats = {
  darkRatio: number;
  meanLuminance: number;
  maxLuminance: number;
  maxChannel: number;
  quadrantHuesPresent: boolean;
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

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** GLSL-compatible smoothstep. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Rec. 709 luminance. */
export function rgbLuminance(rgb: Rgb): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

/**
 * Soft blob weights for the four quadrant accents (matches darkCanvasColor in GLSL).
 * Weights are never summed into RGB — callers normalize then apply a bounded mask.
 */
export function darkCanvasBlobWeights(
  uvX: number,
  uvY: number,
  t: number,
  drift = 1,
  falloff = DARK_CANVAS_FALLOFF,
): [number, number, number, number] {
  // Amplitude is fixed (±0.12); drift only scales time frequency (matches GLSL).
  const d = DARK_CANVAS_DRIFT;
  const anchors: [number, number][] = [
    [
      DARK_CANVAS_BLOB_ANCHORS[0]![0] + Math.sin(t * 0.19 * drift) * d,
      DARK_CANVAS_BLOB_ANCHORS[0]![1] + Math.cos(t * 0.17 * drift) * (d * 0.92),
    ],
    [
      DARK_CANVAS_BLOB_ANCHORS[1]![0] + Math.sin(t * 0.21 * drift + 1.7) * (d * 0.92),
      DARK_CANVAS_BLOB_ANCHORS[1]![1] + Math.cos(t * 0.18 * drift + 2.1) * d,
    ],
    [
      DARK_CANVAS_BLOB_ANCHORS[2]![0] + Math.sin(t * 0.18 * drift + 3.4) * (d * 1.08),
      DARK_CANVAS_BLOB_ANCHORS[2]![1] + Math.cos(t * 0.2 * drift + 1.1) * (d * 0.83),
    ],
    [
      DARK_CANVAS_BLOB_ANCHORS[3]![0] + Math.sin(t * 0.22 * drift + 5.2) * (d * 0.83),
      DARK_CANVAS_BLOB_ANCHORS[3]![1] + Math.cos(t * 0.16 * drift + 4.0) * (d * 1.08),
    ],
  ];
  const weights: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const ax = anchors[i]![0];
    const ay = anchors[i]![1];
    const dx = uvX - ax;
    const dy = uvY - ay;
    weights[i] = Math.exp(-(dx * dx + dy * dy) * falloff);
  }
  return weights;
}

/**
 * Normalized hue mix + bounded coverage mask — overlapping blobs blend hues and
 * can never clip to white (peak channel ≈ mask scale × accent ≤ ~0.55).
 */
export function mixDarkCanvasBlobs(colors: readonly Rgb[], weights: readonly number[]): Rgb {
  const w0 = weights[0] ?? 0;
  const w1 = weights[1] ?? 0;
  const w2 = weights[2] ?? 0;
  const w3 = weights[3] ?? 0;
  const wSum = w0 + w1 + w2 + w3;
  const inv = 1 / Math.max(wSum, 0.001);
  const c0 = colors[0] ?? ([0, 0, 0] as Rgb);
  const c1 = colors[1] ?? ([0, 0, 0] as Rgb);
  const c2 = colors[2] ?? ([0, 0, 0] as Rgb);
  const c3 = colors[3] ?? ([0, 0, 0] as Rgb);
  const blob: Rgb = [
    (c0[0] * w0 + c1[0] * w1 + c2[0] * w2 + c3[0] * w3) * inv,
    (c0[1] * w0 + c1[1] * w1 + c2[1] * w2 + c3[1] * w3) * inv,
    (c0[2] * w0 + c1[2] * w1 + c2[2] * w2 + c3[2] * w3) * inv,
  ];
  const mask = smoothstep(0, 1, clamp01(wSum)) * DARK_CANVAS_MASK_SCALE;
  return [blob[0] * mask, blob[1] * mask, blob[2] * mask];
}

/** Sample one darkCanvas pixel (shader-equivalent math, no warp/grain/glass). */
export function sampleDarkCanvasColor(
  uvX: number,
  uvY: number,
  t: number,
  colors: readonly Rgb[],
  drift = 1,
): Rgb {
  return mixDarkCanvasBlobs(colors, darkCanvasBlobWeights(uvX, uvY, t, drift));
}

/**
 * Deterministic viewport luminance / hue audit for darkCanvas frames across time.
 * Confirms mostly-black field, no white blowout, and four distinct quadrant accents.
 */
export function analyzeDarkCanvasLuminance(
  colors: readonly Rgb[],
  opts?: {
    width?: number;
    height?: number;
    times?: readonly number[];
    drift?: number;
    darkThreshold?: number;
  },
): DarkCanvasLuminanceStats {
  const width = opts?.width ?? 64;
  const height = opts?.height ?? 36;
  const times = opts?.times ?? [0, 2.5, 7, 14, 22];
  const drift = opts?.drift ?? 0.7;
  const darkThreshold = opts?.darkThreshold ?? 0.08;

  let darkCount = 0;
  let lumSum = 0;
  let maxLum = 0;
  let maxChannel = 0;
  let samples = 0;
  const quadrantHit = [false, false, false, false];

  for (const t of times) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const uvX = (x + 0.5) / width;
        const uvY = (y + 0.5) / height;
        const rgb = sampleDarkCanvasColor(uvX, uvY, t, colors, drift);
        const lum = rgbLuminance(rgb);
        lumSum += lum;
        samples += 1;
        if (lum < darkThreshold) darkCount += 1;
        if (lum > maxLum) maxLum = lum;
        maxChannel = Math.max(maxChannel, rgb[0], rgb[1], rgb[2]);
      }
    }

    // Probe near each quadrant anchor for a visible, saturated accent of the right family.
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = DARK_CANVAS_BLOB_ANCHORS[i]!;
      const rgb = sampleDarkCanvasColor(ax, ay, t, colors, drift);
      const target = colors[i]!;
      const lum = rgbLuminance(rgb);
      if (lum < 0.04) continue;
      // Dominant channel(s) should track the accent (not washed toward white).
      const peak = Math.max(rgb[0], rgb[1], rgb[2]);
      if (peak < 0.08) continue;
      let match = 0;
      for (let c = 0; c < 3; c++) {
        if (target[c]! >= Math.max(target[0]!, target[1]!, target[2]!) * 0.85) {
          if (rgb[c]! >= peak * 0.55) match += 1;
        }
      }
      if (match > 0 && peak <= DARK_CANVAS_MASK_SCALE + 0.02) quadrantHit[i] = true;
    }
  }

  return {
    darkRatio: darkCount / Math.max(samples, 1),
    meanLuminance: lumSum / Math.max(samples, 1),
    maxLuminance: maxLum,
    maxChannel,
    quadrantHuesPresent: quadrantHit.every(Boolean),
  };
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

/**
 * Four quadrant accents on deep black. Normalized hue mix + bounded coverage mask
 * so overlapping blobs blend smoothly and can never sum past white.
 */
vec3 darkCanvasColor(vec2 uv, float t) {
  float dAmp = 0.12;
  vec2 a0 = vec2(0.15, 0.20) + vec2(
    sin(t * 0.19 * u_drift) * dAmp,
    cos(t * 0.17 * u_drift) * (dAmp * 0.92)
  );
  vec2 a1 = vec2(0.85, 0.22) + vec2(
    sin(t * 0.21 * u_drift + 1.7) * (dAmp * 0.92),
    cos(t * 0.18 * u_drift + 2.1) * dAmp
  );
  vec2 a2 = vec2(0.18, 0.82) + vec2(
    sin(t * 0.18 * u_drift + 3.4) * (dAmp * 1.08),
    cos(t * 0.20 * u_drift + 1.1) * (dAmp * 0.83)
  );
  vec2 a3 = vec2(0.84, 0.78) + vec2(
    sin(t * 0.22 * u_drift + 5.2) * (dAmp * 0.83),
    cos(t * 0.16 * u_drift + 4.0) * (dAmp * 1.08)
  );

  float w0 = exp(-dot(uv - a0, uv - a0) * 40.0);
  float w1 = exp(-dot(uv - a1, uv - a1) * 40.0);
  float w2 = exp(-dot(uv - a2, uv - a2) * 40.0);
  float w3 = exp(-dot(uv - a3, uv - a3) * 40.0);
  float wSum = w0 + w1 + w2 + w3;
  vec3 blobColor = (u_c0 * w0 + u_c1 * w1 + u_c2 * w2 + u_c3 * w3) / max(wSum, 0.001);
  float mask = smoothstep(0.0, 1.0, clamp(wSum, 0.0, 1.0)) * 0.55;
  return mix(vec3(0.0), blobColor, mask);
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
    // Keep darkCanvas sheen subtle so glass never pushes channels toward white.
    float amt = u_darkCanvas > 0.5 ? 0.08 : 0.22;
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
