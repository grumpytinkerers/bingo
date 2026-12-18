import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initWasm, Resvg } from "@resvg/resvg-wasm";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let wasmReady: Promise<void> | null = null;
let fontBold: Uint8Array | null = null;
let fontRegular: Uint8Array | null = null;
let fallbackPng: Buffer | null = null;

function assetsRoot(): string {
  // dist/lib -> ../assets ; also allow running from src via tsx
  const candidates = [
    path.resolve(__dirname, "../../assets"),
    path.resolve(__dirname, "../assets"),
    path.resolve(process.cwd(), "assets"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return candidates[0]!;
}

function staticRoot(): string {
  if (process.env.STATIC_DIR && existsSync(process.env.STATIC_DIR)) {
    return process.env.STATIC_DIR;
  }
  return path.resolve(__dirname, "../../../frontend/dist");
}

async function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = (async () => {
      const wasmPath = path.resolve(
        path.dirname(fileURLToPath(import.meta.url)),
        "../../node_modules/@resvg/resvg-wasm/index_bg.wasm",
      );
      const alt = path.resolve(
        process.cwd(),
        "node_modules/@resvg/resvg-wasm/index_bg.wasm",
      );
      const buf = readFileSync(existsSync(wasmPath) ? wasmPath : alt);
      await initWasm(buf);
      const root = assetsRoot();
      fontBold = new Uint8Array(readFileSync(path.join(root, "fonts/OpenSans-Bold.ttf")));
      fontRegular = new Uint8Array(readFileSync(path.join(root, "fonts/OpenSans-Regular.ttf")));
    })();
  }
  await wasmReady;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function truncate(value: string, max: number): string {
  const t = value.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trimEnd()}...`;
}

export function roomOgSvg(opts: {
  title?: string;
  code?: string;
  accent?: string;
}): string {
  const title = escapeXml(truncate(opts.title || "Bingo", 42));
  const code = escapeXml((opts.code || "----").toUpperCase().slice(0, 8));
  const accent = /^#[0-9a-fA-F]{6}$/.test(opts.accent || "")
    ? opts.accent!
    : "#14b8a6";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="g1" cx="8%" cy="12%" r="45%"><stop offset="0%" stop-color="#14b8a6" stop-opacity="0.5"/><stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="92%" cy="18%" r="42%"><stop offset="0%" stop-color="#ec4899" stop-opacity="0.45"/><stop offset="100%" stop-color="#ec4899" stop-opacity="0"/></radialGradient>
    <radialGradient id="g3" cx="78%" cy="88%" r="48%"><stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.42"/><stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/></radialGradient>
    <radialGradient id="g4" cx="12%" cy="85%" r="40%"><stop offset="0%" stop-color="#f97316" stop-opacity="0.4"/><stop offset="100%" stop-color="#f97316" stop-opacity="0"/></radialGradient>
    <radialGradient id="accent" cx="50%" cy="20%" r="55%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.35"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="card" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#161b28" stop-opacity="0.94"/>
      <stop offset="100%" stop-color="#080a10" stop-opacity="0.97"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.7"/>
      <stop offset="55%" stop-color="#a78bfa" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0.45"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="#000000"/>
  <rect width="1200" height="630" fill="#030408" fill-opacity="0.85"/>
  <rect width="1200" height="630" fill="url(#g1)"/>
  <rect width="1200" height="630" fill="url(#g2)"/>
  <rect width="1200" height="630" fill="url(#g3)"/>
  <rect width="1200" height="630" fill="url(#g4)"/>
  <rect width="1200" height="630" fill="url(#accent)"/>
  <rect x="140" y="110" width="920" height="410" rx="36" fill="url(#card)" stroke="url(#rim)" stroke-width="2"/>
  <rect x="156" y="126" width="888" height="378" rx="28" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>
  <text x="600" y="230" text-anchor="middle" font-family="Open Sans" font-weight="700" font-size="36" fill="#94a3b8">Join this Bingo game</text>
  <text x="600" y="310" text-anchor="middle" font-family="Open Sans" font-weight="700" font-size="52" fill="#f8fafc">${title}</text>
  <text x="600" y="390" text-anchor="middle" font-family="Open Sans" font-weight="700" font-size="40" fill="${accent}" letter-spacing="8">ROOM ${code}</text>
  <text x="600" y="455" text-anchor="middle" font-family="Open Sans" font-weight="400" font-size="22" fill="#64748b">GRMPY BINGO</text>
</svg>`;
}

function loadFallbackPng(): Buffer {
  if (fallbackPng) return fallbackPng;
  const candidates = [
    path.join(staticRoot(), "og-join.png"),
    path.resolve(__dirname, "../../../frontend/public/og-join.png"),
    path.resolve(process.cwd(), "../frontend/public/og-join.png"),
    path.resolve(process.cwd(), "../frontend/dist/og-join.png"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) {
      fallbackPng = readFileSync(c);
      return fallbackPng;
    }
  }
  // Minimal valid 1x1 PNG is wrong size — throw so caller can 500; tests always ship public assets.
  throw new Error("og-join.png fallback not found");
}

/** Render a 1200x630 room OG PNG; falls back to og-join.png on any failure. */
export async function renderRoomOgPng(opts: {
  title?: string;
  code?: string;
  accent?: string;
}): Promise<Buffer> {
  try {
    await ensureWasm();
    const svg = roomOgSvg(opts);
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: 1200 },
      font: {
        fontBuffers: [fontBold!, fontRegular!],
        defaultFontFamily: "Open Sans",
        sansSerifFamily: "Open Sans",
      },
    });
    const rendered = resvg.render();
    const png = Buffer.from(rendered.asPng());
    rendered.free();
    resvg.free();
    return png;
  } catch {
    return loadFallbackPng();
  }
}
