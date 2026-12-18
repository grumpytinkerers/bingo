/** Animated mesh-gradient palettes and parsers. Stored per game in SQLite. */

export const BODYCAM_MESH = {
  colors: ["#040712", "#1d4ed8", "#dc2626", "#0b132b"],
  speed: 1.2,
  style: "pulse",
} as const;

/** Liquid Glass: obsidian, silver, frost, and a cool blue. Prism sheen is the glass style. */
export const WWDC27_MESH = {
  colors: ["#0b0f17", "#cbd5e1", "#e2e8f0", "#93c5fd"],
  speed: 0.55,
  style: "glass",
} as const;

/** NPI26 "Surprise and shine": Night Sky, baby blue, Glacier, Star White. */
export const NPI27_MESH = {
  colors: ["#091529", "#6596CE", "#9bc0e8", "#e8f2fc"],
  speed: 0.75,
  style: "shine",
} as const;

/** Light monochrome with a cool silver-blue wash. */
export const APPLE_MESH = {
  colors: ["#f5f5f7", "#e5e5ea", "#d2d2d7", "#b9cbe0"],
  speed: 0.35,
  style: "subtle",
} as const;

/** One-time bodycam theme/image migration. Empty mesh colors still backfill every boot. */
export const BODYCAM_MESH_MIGRATION_META = "bodycam_mesh_v1";

/** Pre-police accent. Only this value is rewritten, and only during the one-time migration. */
export const LEGACY_BODYCAM_ACCENT = "#c9a227";

const HEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHexColor(input: string): string | null {
  const s = input.trim();
  if (!HEX.test(s)) return null;
  if (s.length === 4) {
    const r = s[1]!;
    const g = s[2]!;
    const b = s[3]!;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return s;
}

/** Parse an admin payload into hex colors. `null` means invalid. `[]` means explicitly empty. */
export function parseMeshColorInput(input: unknown): string[] | null {
  let parts: string[] = [];
  if (Array.isArray(input)) {
    parts = input.map((v) => String(v));
  } else if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (!Array.isArray(parsed)) return null;
        parts = parsed.map((v) => String(v));
      } catch {
        return null;
      }
    } else {
      parts = trimmed.split(/[\s,]+/);
    }
  } else {
    return null;
  }

  const colors: string[] = [];
  for (const part of parts) {
    if (!part.trim()) continue;
    const hex = normalizeHexColor(part);
    if (!hex) return null;
    colors.push(hex);
  }
  if (colors.length > 8) return null;
  return colors;
}

export function meshColorsToJson(colors: readonly string[]): string {
  return colors.length ? JSON.stringify(colors) : "";
}

export function parseStoredMeshColors(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const colors: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const hex = normalizeHexColor(item);
      if (hex) colors.push(hex);
    }
    return colors;
  } catch {
    return [];
  }
}

export function parseMeshSpeed(input: unknown): number | null {
  const n = typeof input === "number" ? input : Number(String(input ?? "").trim());
  if (!Number.isFinite(n)) return null;
  return Math.min(4, Math.max(0, n));
}

export function parseMeshStyle(input: unknown): string | null {
  const s = String(input ?? "").trim().toLowerCase();
  if (s.length > 24) return null;
  if (s && !/^[a-z0-9-]+$/.test(s)) return null;
  return s;
}
