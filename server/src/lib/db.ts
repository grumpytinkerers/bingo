import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { APPLE_PHRASES, BODYCAM_PHRASES } from "./seed-phrases.js";

export type GameRow = {
  id: number;
  name: string;
  slug: string;
  password_hash: string;
  theme_bg: string;
  theme_fg: string;
  theme_accent: string;
  theme_style: string;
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

  seedIfEmpty();
  return db;
}

function seedIfEmpty(): void {
  const count = db.prepare("SELECT COUNT(*) AS c FROM games").get() as { c: number };
  if (count.c > 0) return;

  const insertGame = db.prepare(`
    INSERT INTO games (name, slug, password_hash, theme_bg, theme_fg, theme_accent, theme_style, free_label, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertPhrase = db.prepare(
    "INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)",
  );

  const bodycam = insertGame.run(
    "Bodycam Bingo",
    "bodycam",
    bcrypt.hashSync("bodycam", 10),
    "#0b0f14",
    "#e8eef5",
    "#c9a227",
    "tactical",
    "FREE",
  );
  BODYCAM_PHRASES.forEach((text, i) => {
    insertPhrase.run(Number(bodycam.lastInsertRowid), text, i);
  });

  const apple = insertGame.run(
    "Apple Keynote Bingo",
    "apple",
    bcrypt.hashSync("apple", 10),
    "#f5f5f7",
    "#1d1d1f",
    "#0071e3",
    "apple",
    "FREE",
  );
  APPLE_PHRASES.forEach((text, i) => {
    insertPhrase.run(Number(apple.lastInsertRowid), text, i);
  });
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
