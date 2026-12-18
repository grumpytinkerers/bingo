/** Animated mesh-gradient palettes and parsers. Stored per game in SQLite. */

export const BODYCAM_MESH = {
  colors: ["#040712", "#1d4ed8", "#dc2626", "#0b132b"],
  speed: 1.2,
  style: "pulse",
} as const;

/** Liquid Glass: deep obsidian with subtle silver and cool sheen (darkCanvas via glass). */
export const WWDC27_MESH = {
  colors: ["#05070c", "#0b0f17", "#64748b", "#93c5fd"],
  speed: 0.55,
  style: "glass",
} as const;

/** NPI27: deep Night Sky with luminous baby blue and a soft Star White glow. */
export const NPI27_MESH = {
  colors: ["#050814", "#091529", "#6596CE", "#a8c5e8"],
  speed: 0.75,
  style: "shine",
} as const;

/** Dark space-black with titanium silver-blue darkCanvas glow. */
export const APPLE_MESH = {
  colors: ["#05070c", "#94a3b8", "#64748b", "#cbd5e1"],
  speed: 0.35,
  style: "darkCanvas",
} as const;

/** One-time bodycam theme/image migration. Empty mesh colors still backfill every boot. */
export const BODYCAM_MESH_MIGRATION_META = "bodycam_mesh_v1";

/** One-time bodycam phrase additions (2026-12-18). */
export const BODYCAM_PHRASES_20261218_META = "bodycam_phrases_20261218";

/** One-time bodycam phrase cleanup + additions (2026-12-18 follow-up). */
export const BODYCAM_PHRASES_CLEANUP_20261218_META = "bodycam_phrases_cleanup_20261218";

/** One-time bodycam phrase addition: "I wasn't overdosing" (2026-12-18). */
export const BODYCAM_PHRASES_OVERDOSING_20261218_META =
  "bodycam_phrases_overdosing_20261218";

/** One-time bodycam phrase addition: "Suspended / Doesn't have a license" (2026-12-18). */
export const BODYCAM_PHRASES_LICENSE_20261218_META =
  "bodycam_phrases_license_20261218";

/** One-time dark seeded-theme migration for apple / wwdc27 / npi27. */
export const DARK_THEMES_MIGRATION_META = "dark_themes_v1";

/** Pre-police accent. Only this value is rewritten, and only during the one-time migration. */
export const LEGACY_BODYCAM_ACCENT = "#c9a227";

/** Previous light Apple defaults — migrated once if still untouched. */
export const LEGACY_APPLE_THEME = {
  bg: "#f5f5f7",
  fg: "#1d1d1f",
  accent: "#0071e3",
  style: "apple",
} as const;

export const LEGACY_APPLE_MESH = {
  colors: ["#f5f5f7", "#e5e5ea", "#d2d2d7", "#b9cbe0"],
  speed: 0.35,
  style: "subtle",
} as const;

/** Previous brighter WWDC / NPI mesh defaults — migrated once if still untouched. */
export const LEGACY_WWDC27_THEME = {
  bg: "#0b0f17",
  fg: "#f8fafc",
  accent: "#f5b942",
  style: "glow",
} as const;

export const LEGACY_WWDC27_MESH = {
  colors: ["#0b0f17", "#cbd5e1", "#e2e8f0", "#93c5fd"],
  speed: 0.55,
  style: "glass",
} as const;

export const LEGACY_NPI27_THEME = {
  bg: "#091529",
  fg: "#f8fafc",
  accent: "#6596CE",
  style: "shine",
} as const;

export const LEGACY_NPI27_MESH = {
  colors: ["#091529", "#6596CE", "#9bc0e8", "#e8f2fc"],
  speed: 0.75,
  style: "shine",
} as const;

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

export function sameMeshColors(
  actual: readonly string[],
  expected: readonly string[],
): boolean {
  if (actual.length !== expected.length) return false;
  return actual.every((c, i) => c.toLowerCase() === expected[i]!.toLowerCase());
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
