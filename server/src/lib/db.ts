import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  APPLE_MESH,
  BODYCAM_MESH,
  BODYCAM_MESH_MIGRATION_META,
  BODYCAM_PHRASES_20261218_META,
  BODYCAM_PHRASES_CLEANUP_20261218_META,
  BODYCAM_PHRASES_LICENSE_20261218_META,
  BODYCAM_PHRASES_OVERDOSING_20261218_META,
  DARK_THEMES_MIGRATION_META,
  LEGACY_APPLE_MESH,
  LEGACY_APPLE_THEME,
  LEGACY_BODYCAM_ACCENT,
  LEGACY_NPI27_MESH,
  LEGACY_NPI27_THEME,
  LEGACY_WWDC27_MESH,
  LEGACY_WWDC27_THEME,
  NPI27_MESH,
  WWDC27_MESH,
  meshColorsToJson,
  parseStoredMeshColors,
  sameMeshColors,
} from "./mesh-themes.js";
import {
  APPLE_PHRASES,
  BODYCAM_PHRASES,
  NPI27_PHRASES,
  WWDC27_PHRASES,
} from "./seed-phrases.js";

/** Phrases added to live bodycam boards by bodycam_phrases_20261218. */
export const BODYCAM_PHRASES_20261218 = [
  "Call an amberlambs",
  "I AM NOT A MAN",
] as const;

/** Near-duplicates removed by bodycam_phrases_cleanup_20261218. */
export const BODYCAM_PHRASES_CLEANUP_REMOVE_20261218 = [
  "I swear, that's not mine",
  "I was going the speed limit",
  "I've had nothing to drink",
  "Can I see your badge?",
  "You have no reason to search me",
] as const;

/** Phrases added by bodycam_phrases_cleanup_20261218 (insert-if-missing). */
export const BODYCAM_PHRASES_CLEANUP_ADD_20261218 = [
  "Call an amberlambs",
  "I AM NOT A MAN",
  "What's your name and badge number?",
  "I only had two drinks",
  `"You're under arrest" - "No I'm not"`,
  "I'm not resisting!",
  "I'm traveling, not driving",
  "Am I being detained?",
  "These aren't my pants",
  "I'm not getting out of the car",
  "My handcuffs are too tight",
  "I'm claustrophobic",
  "I'm pregnant",
  "Do you know who I am?",
  "I didn't touch them",
] as const;

/** Phrase added by bodycam_phrases_overdosing_20261218 (insert-if-missing). */
export const BODYCAM_PHRASES_OVERDOSING_20261218 = [
  "I wasn't overdosing",
] as const;

/** Phrase added by bodycam_phrases_license_20261218 (insert-if-missing). */
export const BODYCAM_PHRASES_LICENSE_20261218 = [
  "Suspended / Doesn't have a license",
] as const;

/** Previous default still image. Cleared once so the mesh gradient can show. */
export const BODYCAM_BACKGROUND = "/backgrounds/bodycam-bg.jpg";
export const BODYCAM_FREE_ICON = "/icons/police-badge.svg";
export const WWDC27_FREE_ICON = "/icons/wwdc-glow.svg";
export const NPI27_FREE_ICON = "/icons/npi-shine.svg";

/** Police / bodycam theme tokens. The board sits on the animated mesh, not a still. */
export const BODYCAM_THEME = {
  bg: "#070b12",
  fg: "#e8eef5",
  accent: "#ef4444",
  style: "tactical",
  backgroundImage: "",
  freeIcon: BODYCAM_FREE_ICON,
} as const;

export const APPLE_THEME = {
  bg: "#05070c",
  fg: "#f5f5f7",
  accent: "#0071e3",
  style: "apple",
  backgroundImage: "",
  freeIcon: "",
} as const;

export const WWDC27_THEME = {
  bg: "#05070c",
  fg: "#f8fafc",
  accent: "#f5b942",
  style: "glow",
  backgroundImage: "",
  freeIcon: WWDC27_FREE_ICON,
} as const;

export const NPI27_THEME = {
  bg: "#050814",
  fg: "#f8fafc",
  accent: "#6596CE",
  style: "shine",
  backgroundImage: "",
  freeIcon: NPI27_FREE_ICON,
} as const;

type SeedGame = {
  name: string;
  slug: string;
  password: string;
  themeBg: string;
  themeFg: string;
  themeAccent: string;
  themeStyle: string;
  backgroundImage: string;
  freeIcon: string;
  freeLabel: string;
  phrases: readonly string[];
  meshColors: readonly string[];
  meshSpeed: number;
  meshStyle: string;
};

const SEED_GAMES: SeedGame[] = [
  {
    name: "Bodycam Bingo",
    slug: "bodycam",
    password: "bodycam",
    themeBg: BODYCAM_THEME.bg,
    themeFg: BODYCAM_THEME.fg,
    themeAccent: BODYCAM_THEME.accent,
    themeStyle: BODYCAM_THEME.style,
    backgroundImage: BODYCAM_THEME.backgroundImage,
    freeIcon: BODYCAM_THEME.freeIcon,
    freeLabel: "FREE",
    phrases: BODYCAM_PHRASES,
    meshColors: BODYCAM_MESH.colors,
    meshSpeed: BODYCAM_MESH.speed,
    meshStyle: BODYCAM_MESH.style,
  },
  {
    name: "Apple Keynote Bingo",
    slug: "apple",
    password: "apple",
    themeBg: APPLE_THEME.bg,
    themeFg: APPLE_THEME.fg,
    themeAccent: APPLE_THEME.accent,
    themeStyle: APPLE_THEME.style,
    backgroundImage: APPLE_THEME.backgroundImage,
    freeIcon: APPLE_THEME.freeIcon,
    freeLabel: "FREE",
    phrases: APPLE_PHRASES,
    meshColors: APPLE_MESH.colors,
    meshSpeed: APPLE_MESH.speed,
    meshStyle: APPLE_MESH.style,
  },
  {
    name: "WWDC27 Keynote Bingo",
    slug: "wwdc27",
    password: "wwdc27",
    themeBg: WWDC27_THEME.bg,
    themeFg: WWDC27_THEME.fg,
    themeAccent: WWDC27_THEME.accent,
    themeStyle: WWDC27_THEME.style,
    backgroundImage: WWDC27_THEME.backgroundImage,
    freeIcon: WWDC27_THEME.freeIcon,
    freeLabel: "FREE",
    phrases: WWDC27_PHRASES,
    meshColors: WWDC27_MESH.colors,
    meshSpeed: WWDC27_MESH.speed,
    meshStyle: WWDC27_MESH.style,
  },
  {
    name: "NPI27 Keynote Bingo",
    slug: "npi27",
    password: "npi27",
    themeBg: NPI27_THEME.bg,
    themeFg: NPI27_THEME.fg,
    themeAccent: NPI27_THEME.accent,
    themeStyle: NPI27_THEME.style,
    backgroundImage: NPI27_THEME.backgroundImage,
    freeIcon: NPI27_THEME.freeIcon,
    freeLabel: "FREE",
    phrases: NPI27_PHRASES,
    meshColors: NPI27_MESH.colors,
    meshSpeed: NPI27_MESH.speed,
    meshStyle: NPI27_MESH.style,
  },
];

export type GameRow = {
  id: number;
  name: string;
  slug: string;
  password_hash: string;
  theme_bg: string;
  theme_fg: string;
  theme_accent: string;
  theme_style: string;
  background_image: string;
  free_icon: string;
  mesh_colors: string;
  mesh_speed: number;
  mesh_style: string;
  free_label: string;
  active: number;
  created_at: string;
  updated_at: string;
};

export type PhraseRow = {
  id: number;
  game_id: number;
  text: string;
  sort_order: number;
};

let db: DatabaseSync;

export function getDb(): DatabaseSync {
  if (!db) throw new Error("Database not initialized");
  return db;
}

export function initDb(dbPath: string): DatabaseSync {
  mkdirSync(dirname(dbPath), { recursive: true });
  db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      theme_bg TEXT NOT NULL DEFAULT '#0b0f14',
      theme_fg TEXT NOT NULL DEFAULT '#e8eef5',
      theme_accent TEXT NOT NULL DEFAULT '#c9a227',
      theme_style TEXT NOT NULL DEFAULT 'tactical',
      background_image TEXT NOT NULL DEFAULT '',
      free_icon TEXT NOT NULL DEFAULT '',
      mesh_colors TEXT NOT NULL DEFAULT '',
      mesh_speed REAL NOT NULL DEFAULT 1,
      mesh_style TEXT NOT NULL DEFAULT '',
      free_label TEXT NOT NULL DEFAULT 'FREE',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phrases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      text TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_phrases_game ON phrases(game_id);
  `);

  migrateSchema();
  ensureSeededGames();
  backfillBodycamTheme();
  backfillBodycamFreeIcon();
  migrateDarkSeededThemes();
  backfillMeshThemes();
  migrateBodycamPhrases20261218();
  migrateBodycamPhrasesCleanup20261218();
  migrateBodycamPhrasesOverdosing20261218();
  migrateBodycamPhrasesLicense20261218();
  return db;
}

function tableColumns(table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  return new Set(rows.map((r) => r.name));
}

/** Additive migrations for existing /data/bingo.db files. */
export function migrateSchema(): void {
  const cols = tableColumns("games");
  if (!cols.has("background_image")) {
    db.exec("ALTER TABLE games ADD COLUMN background_image TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has("free_icon")) {
    db.exec("ALTER TABLE games ADD COLUMN free_icon TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has("mesh_colors")) {
    db.exec("ALTER TABLE games ADD COLUMN mesh_colors TEXT NOT NULL DEFAULT ''");
  }
  if (!cols.has("mesh_speed")) {
    db.exec("ALTER TABLE games ADD COLUMN mesh_speed REAL NOT NULL DEFAULT 1");
  }
  if (!cols.has("mesh_style")) {
    db.exec("ALTER TABLE games ADD COLUMN mesh_style TEXT NOT NULL DEFAULT ''");
  }
}

/**
 * One-time bodycam migration onto the mesh gradient.
 * - Legacy gold accent with no custom still is refreshed to the police tokens.
 * - The old default still (`/backgrounds/bodycam-bg.jpg`) is cleared once.
 * - A custom background_image, name, phrases, or later accent edit is left alone.
 * Steady state keeps background_image empty, so this must not rerun every boot
 * or it would clobber admin theme edits.
 */
export function backfillBodycamTheme(): void {
  if (getMeta(BODYCAM_MESH_MIGRATION_META) === "1") return;

  const row = db
    .prepare(
      `SELECT id, background_image, theme_accent FROM games WHERE slug = 'bodycam'`,
    )
    .get() as
    | { id: number; background_image: string | null; theme_accent: string | null }
    | undefined;

  if (row) {
    const current = (row.background_image ?? "").trim();
    const legacyStill = current === BODYCAM_BACKGROUND;
    const unsetStill = current === "";
    if ((unsetStill || legacyStill) && row.theme_accent === LEGACY_BODYCAM_ACCENT) {
      db.prepare(
        `UPDATE games SET
           theme_bg = ?,
           theme_fg = ?,
           theme_accent = ?,
           theme_style = ?,
           updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        BODYCAM_THEME.bg,
        BODYCAM_THEME.fg,
        BODYCAM_THEME.accent,
        BODYCAM_THEME.style,
        row.id,
      );
    }
    if (legacyStill) {
      db.prepare(
        `UPDATE games SET background_image = '', updated_at = datetime('now') WHERE id = ?`,
      ).run(row.id);
    }
  }

  setMeta(BODYCAM_MESH_MIGRATION_META, "1");
}

/**
 * When an existing bodycam row has an empty free_icon, set the police badge
 * path without wiping or overwriting other columns.
 */
export function backfillBodycamFreeIcon(): void {
  const row = db
    .prepare(`SELECT id, free_icon FROM games WHERE slug = 'bodycam'`)
    .get() as { id: number; free_icon: string | null } | undefined;
  if (!row) return;

  const current = (row.free_icon ?? "").trim();
  if (current !== "") return;

  db.prepare(
    `UPDATE games SET free_icon = ?, updated_at = datetime('now') WHERE id = ?`,
  ).run(BODYCAM_THEME.freeIcon, row.id);
}

/**
 * Insert any starter game whose slug is missing.
 * Existing rows (including admin edits) are not updated here.
 */
function ensureSeededGames(): void {
  const insertGame = db.prepare(`
    INSERT INTO games (
      name, slug, password_hash, theme_bg, theme_fg, theme_accent, theme_style,
      background_image, free_icon, free_label, active, mesh_colors, mesh_speed, mesh_style
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);
  const insertPhrase = db.prepare(
    "INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)",
  );
  const findSlug = db.prepare("SELECT id FROM games WHERE slug = ?");

  db.exec("BEGIN IMMEDIATE");
  try {
    for (const game of SEED_GAMES) {
      const existing = findSlug.get(game.slug) as { id: number } | undefined;
      if (existing) continue;
      const row = insertGame.run(
        game.name,
        game.slug,
        bcrypt.hashSync(game.password, 10),
        game.themeBg,
        game.themeFg,
        game.themeAccent,
        game.themeStyle,
        game.backgroundImage,
        game.freeIcon,
        game.freeLabel,
        meshColorsToJson(game.meshColors),
        game.meshSpeed,
        game.meshStyle,
      );
      const id = Number(row.lastInsertRowid);
      game.phrases.forEach((text, i) => {
        insertPhrase.run(id, text, i);
      });
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

type ThemeMeshRow = {
  id: number;
  theme_bg: string;
  theme_fg: string;
  theme_accent: string;
  theme_style: string;
  mesh_colors: string | null;
  mesh_speed: number;
  mesh_style: string | null;
};

function meshMatchesLegacy(
  row: ThemeMeshRow,
  legacy: { colors: readonly string[]; style: string },
): boolean {
  const colors = parseStoredMeshColors(row.mesh_colors);
  if (colors.length === 0) return true;
  if (!sameMeshColors(colors, legacy.colors)) return false;
  const style = (row.mesh_style ?? "").trim().toLowerCase();
  if (style && style !== legacy.style) return false;
  return true;
}

function themeMatchesLegacy(
  row: ThemeMeshRow,
  legacy: { bg: string; fg: string; accent: string; style: string },
): boolean {
  return (
    row.theme_bg.toLowerCase() === legacy.bg.toLowerCase() &&
    row.theme_fg.toLowerCase() === legacy.fg.toLowerCase() &&
    row.theme_accent.toLowerCase() === legacy.accent.toLowerCase() &&
    row.theme_style.trim().toLowerCase() === legacy.style.toLowerCase()
  );
}

/**
 * One-time migration: apple / wwdc27 / npi27 still on previous seeded defaults
 * become dark. Admin-customized theme or mesh values are left alone.
 */
export function migrateDarkSeededThemes(): void {
  if (getMeta(DARK_THEMES_MIGRATION_META) === "1") return;

  const find = db.prepare(
    `SELECT id, theme_bg, theme_fg, theme_accent, theme_style,
            mesh_colors, mesh_speed, mesh_style
     FROM games WHERE slug = ?`,
  );
  const update = db.prepare(
    `UPDATE games SET
       theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
       mesh_colors = ?, mesh_speed = ?, mesh_style = ?,
       updated_at = datetime('now')
     WHERE id = ?`,
  );

  const specs = [
    {
      slug: "apple",
      legacyTheme: LEGACY_APPLE_THEME,
      legacyMesh: LEGACY_APPLE_MESH,
      theme: APPLE_THEME,
      mesh: APPLE_MESH,
    },
    {
      slug: "wwdc27",
      legacyTheme: LEGACY_WWDC27_THEME,
      legacyMesh: LEGACY_WWDC27_MESH,
      theme: WWDC27_THEME,
      mesh: WWDC27_MESH,
    },
    {
      slug: "npi27",
      legacyTheme: LEGACY_NPI27_THEME,
      legacyMesh: LEGACY_NPI27_MESH,
      theme: NPI27_THEME,
      mesh: NPI27_MESH,
    },
  ] as const;

  for (const spec of specs) {
    const row = find.get(spec.slug) as ThemeMeshRow | undefined;
    if (!row) continue;
    if (!themeMatchesLegacy(row, spec.legacyTheme)) continue;
    if (!meshMatchesLegacy(row, spec.legacyMesh)) continue;
    update.run(
      spec.theme.bg,
      spec.theme.fg,
      spec.theme.accent,
      spec.theme.style,
      meshColorsToJson(spec.mesh.colors),
      spec.mesh.speed,
      spec.mesh.style,
      row.id,
    );
  }

  setMeta(DARK_THEMES_MIGRATION_META, "1");
}

/**
 * One-time bodycam phrase additions for live odin boards that already exist.
 * Inserts each phrase only when missing (case-insensitive). Existing phrases
 * and admin edits are left alone.
 */
export function migrateBodycamPhrases20261218(): void {
  if (getMeta(BODYCAM_PHRASES_20261218_META) === "1") return;

  const row = db
    .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
    .get() as { id: number } | undefined;

  if (row) {
    const exists = db.prepare(
      `SELECT 1 AS ok FROM phrases WHERE game_id = ? AND lower(text) = lower(?) LIMIT 1`,
    );
    const maxOrder = db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) AS m FROM phrases WHERE game_id = ?`,
      )
      .get(row.id) as { m: number };
    let next = Number(maxOrder.m) + 1;
    const insert = db.prepare(
      `INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`,
    );

    for (const text of BODYCAM_PHRASES_20261218) {
      if (exists.get(row.id, text)) continue;
      insert.run(row.id, text, next);
      next += 1;
    }
  }

  setMeta(BODYCAM_PHRASES_20261218_META, "1");
}

/**
 * One-time bodycam phrase cleanup for live odin boards:
 * remove near-duplicates (case-insensitive), keep "I'm not drunk" and all other
 * existing/custom phrases, then insert the new set only when missing
 * (case-insensitive). Idempotent via meta flag.
 */
export function migrateBodycamPhrasesCleanup20261218(): void {
  if (getMeta(BODYCAM_PHRASES_CLEANUP_20261218_META) === "1") return;

  const row = db
    .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
    .get() as { id: number } | undefined;

  if (row) {
    const remove = db.prepare(
      `DELETE FROM phrases WHERE game_id = ? AND lower(text) = lower(?)`,
    );
    for (const text of BODYCAM_PHRASES_CLEANUP_REMOVE_20261218) {
      remove.run(row.id, text);
    }

    const exists = db.prepare(
      `SELECT 1 AS ok FROM phrases WHERE game_id = ? AND lower(text) = lower(?) LIMIT 1`,
    );
    const maxOrder = db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) AS m FROM phrases WHERE game_id = ?`,
      )
      .get(row.id) as { m: number };
    let next = Number(maxOrder.m) + 1;
    const insert = db.prepare(
      `INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`,
    );

    for (const text of BODYCAM_PHRASES_CLEANUP_ADD_20261218) {
      if (exists.get(row.id, text)) continue;
      insert.run(row.id, text, next);
      next += 1;
    }
  }

  setMeta(BODYCAM_PHRASES_CLEANUP_20261218_META, "1");
}

/**
 * One-time bodycam phrase addition for live odin boards that already ran
 * bodycam_phrases_cleanup_20261218. Inserts "I wasn't overdosing" only when
 * missing (case-insensitive). Existing phrases and admin edits are left alone.
 */
export function migrateBodycamPhrasesOverdosing20261218(): void {
  if (getMeta(BODYCAM_PHRASES_OVERDOSING_20261218_META) === "1") return;

  const row = db
    .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
    .get() as { id: number } | undefined;

  if (row) {
    const exists = db.prepare(
      `SELECT 1 AS ok FROM phrases WHERE game_id = ? AND lower(text) = lower(?) LIMIT 1`,
    );
    const maxOrder = db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) AS m FROM phrases WHERE game_id = ?`,
      )
      .get(row.id) as { m: number };
    let next = Number(maxOrder.m) + 1;
    const insert = db.prepare(
      `INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`,
    );

    for (const text of BODYCAM_PHRASES_OVERDOSING_20261218) {
      if (exists.get(row.id, text)) continue;
      insert.run(row.id, text, next);
      next += 1;
    }
  }

  setMeta(BODYCAM_PHRASES_OVERDOSING_20261218_META, "1");
}

/**
 * One-time bodycam phrase addition for live odin boards that already ran
 * earlier 2026-12-18 migrations. Inserts "Suspended / Doesn't have a license"
 * only when missing (case-insensitive). Existing phrases and admin edits are
 * left alone.
 */
export function migrateBodycamPhrasesLicense20261218(): void {
  if (getMeta(BODYCAM_PHRASES_LICENSE_20261218_META) === "1") return;

  const row = db
    .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
    .get() as { id: number } | undefined;

  if (row) {
    const exists = db.prepare(
      `SELECT 1 AS ok FROM phrases WHERE game_id = ? AND lower(text) = lower(?) LIMIT 1`,
    );
    const maxOrder = db
      .prepare(
        `SELECT COALESCE(MAX(sort_order), -1) AS m FROM phrases WHERE game_id = ?`,
      )
      .get(row.id) as { m: number };
    let next = Number(maxOrder.m) + 1;
    const insert = db.prepare(
      `INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`,
    );

    for (const text of BODYCAM_PHRASES_LICENSE_20261218) {
      if (exists.get(row.id, text)) continue;
      insert.run(row.id, text, next);
      next += 1;
    }
  }

  setMeta(BODYCAM_PHRASES_LICENSE_20261218_META, "1");
}

/**
 * Known games with an empty mesh_colors list pick up their palette.
 * A non-empty value is an admin edit and is left alone. Other columns stay put.
 */
export function backfillMeshThemes(): void {
  const find = db.prepare(
    "SELECT id, mesh_colors FROM games WHERE slug = ?",
  );
  const fill = db.prepare(
    `UPDATE games SET mesh_colors = ?, mesh_speed = ?, mesh_style = ?, updated_at = datetime('now')
     WHERE id = ?`,
  );

  for (const game of SEED_GAMES) {
    const row = find.get(game.slug) as
      | { id: number; mesh_colors: string | null }
      | undefined;
    if (!row) continue;
    if ((row.mesh_colors ?? "").trim() !== "") continue;
    fill.run(meshColorsToJson(game.meshColors), game.meshSpeed, game.meshStyle, row.id);
  }
}

export function getMeta(key: string): string | null {
  const row = getDb().prepare("SELECT value FROM meta WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setMeta(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    )
    .run(key, value);
}

export function publicGame(game: GameRow) {
  return {
    id: game.id,
    name: game.name,
    slug: game.slug,
    theme: {
      bg: game.theme_bg,
      fg: game.theme_fg,
      accent: game.theme_accent,
      style: game.theme_style,
      backgroundImage: game.background_image || "",
      freeIcon: game.free_icon || "",
      meshColors: parseStoredMeshColors(game.mesh_colors),
      meshSpeed: Number.isFinite(game.mesh_speed) ? game.mesh_speed : 1,
      meshStyle: game.mesh_style || "",
    },
    freeLabel: game.free_label,
  };
}

export function adminGame(game: GameRow) {
  return {
    ...publicGame(game),
    active: Boolean(game.active),
    createdAt: game.created_at,
    updatedAt: game.updated_at,
  };
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = undefined as unknown as DatabaseSync;
  }
}
