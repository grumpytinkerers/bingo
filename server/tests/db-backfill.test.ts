import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BODYCAM_BACKGROUND,
  BODYCAM_FREE_ICON,
  BODYCAM_THEME,
  closeDb,
  getDb,
  initDb,
} from "../src/lib/db.js";

process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-session-secret-value";
process.env.COOKIE_SECURE = "false";

let tmp: string;
let dbPath: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "bingo-backfill-"));
  dbPath = join(tmp, "bingo.db");
});

afterEach(() => {
  closeDb();
  rmSync(tmp, { recursive: true, force: true });
});

describe("bodycam background_image startup backfill", () => {
  it("backfills empty background_image and police theme tokens on existing bodycam row", () => {
    initDb(dbPath);

    const seeded = getDb()
      .prepare(
        `SELECT id, background_image, theme_bg, theme_fg, theme_accent, theme_style
         FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      id: number;
      background_image: string;
      theme_bg: string;
      theme_fg: string;
      theme_accent: string;
      theme_style: string;
    };
    expect(seeded.background_image).toBe(BODYCAM_BACKGROUND);

    // Simulate a live odin DB that already has bodycam but no background yet.
    getDb()
      .prepare(
        `UPDATE games SET
           background_image = '',
           theme_bg = '#0b0f14',
           theme_fg = '#e8eef5',
           theme_accent = '#c9a227',
           theme_style = 'tactical'
         WHERE id = ?`,
      )
      .run(seeded.id);

    const cleared = getDb()
      .prepare(`SELECT background_image, theme_accent FROM games WHERE id = ?`)
      .get(seeded.id) as { background_image: string; theme_accent: string };
    expect(cleared.background_image).toBe("");
    expect(cleared.theme_accent).toBe("#c9a227");

    closeDb();
    initDb(dbPath);

    const backfilled = getDb()
      .prepare(
        `SELECT background_image, theme_bg, theme_fg, theme_accent, theme_style
         FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      background_image: string;
      theme_bg: string;
      theme_fg: string;
      theme_accent: string;
      theme_style: string;
    };

    expect(backfilled.background_image).toBe(BODYCAM_THEME.backgroundImage);
    expect(backfilled.theme_bg).toBe(BODYCAM_THEME.bg);
    expect(backfilled.theme_fg).toBe(BODYCAM_THEME.fg);
    expect(backfilled.theme_accent).toBe(BODYCAM_THEME.accent);
    expect(backfilled.theme_style).toBe(BODYCAM_THEME.style);
  });

  it("does not overwrite a custom background_image already set on bodycam", () => {
    initDb(dbPath);
    getDb()
      .prepare(`UPDATE games SET background_image = ? WHERE slug = 'bodycam'`)
      .run("/custom/bg.jpg");

    closeDb();
    initDb(dbPath);

    const row = getDb()
      .prepare(`SELECT background_image FROM games WHERE slug = 'bodycam'`)
      .get() as { background_image: string };
    expect(row.background_image).toBe("/custom/bg.jpg");
  });

  it("exposes backgroundImage on the enter API theme payload", async () => {
    initDb(dbPath);
    const { createApp } = await import("../src/app.js");
    const request = (await import("supertest")).default;
    const app = createApp();
    const res = await request(app).post("/api/enter").send({ password: "bodycam" });
    expect(res.status).toBe(200);
    expect(res.body.game.theme.backgroundImage).toBe(BODYCAM_BACKGROUND);
  });
});

describe("bodycam free_icon startup backfill", () => {
  it("backfills empty free_icon on existing bodycam row without wiping other data", () => {
    initDb(dbPath);

    const seeded = getDb()
      .prepare(
        `SELECT id, free_icon, background_image, theme_accent, name
         FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      id: number;
      free_icon: string;
      background_image: string;
      theme_accent: string;
      name: string;
    };
    expect(seeded.free_icon).toBe(BODYCAM_FREE_ICON);

    getDb()
      .prepare(`UPDATE games SET free_icon = '' WHERE id = ?`)
      .run(seeded.id);

    const cleared = getDb()
      .prepare(
        `SELECT free_icon, background_image, theme_accent, name FROM games WHERE id = ?`,
      )
      .get(seeded.id) as {
      free_icon: string;
      background_image: string;
      theme_accent: string;
      name: string;
    };
    expect(cleared.free_icon).toBe("");
    expect(cleared.background_image).toBe(seeded.background_image);
    expect(cleared.theme_accent).toBe(seeded.theme_accent);
    expect(cleared.name).toBe(seeded.name);

    closeDb();
    initDb(dbPath);

    const backfilled = getDb()
      .prepare(
        `SELECT free_icon, background_image, theme_accent, name
         FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      free_icon: string;
      background_image: string;
      theme_accent: string;
      name: string;
    };

    expect(backfilled.free_icon).toBe(BODYCAM_THEME.freeIcon);
    expect(backfilled.background_image).toBe(seeded.background_image);
    expect(backfilled.theme_accent).toBe(seeded.theme_accent);
    expect(backfilled.name).toBe(seeded.name);
  });

  it("does not overwrite a custom free_icon already set on bodycam", () => {
    initDb(dbPath);
    getDb()
      .prepare(`UPDATE games SET free_icon = ? WHERE slug = 'bodycam'`)
      .run("/icons/custom-badge.svg");

    closeDb();
    initDb(dbPath);

    const row = getDb()
      .prepare(`SELECT free_icon FROM games WHERE slug = 'bodycam'`)
      .get() as { free_icon: string };
    expect(row.free_icon).toBe("/icons/custom-badge.svg");
  });

  it("exposes freeIcon on the enter API theme payload", async () => {
    initDb(dbPath);
    const { createApp } = await import("../src/app.js");
    const request = (await import("supertest")).default;
    const app = createApp();
    const res = await request(app).post("/api/enter").send({ password: "bodycam" });
    expect(res.status).toBe(200);
    expect(res.body.game.theme.freeIcon).toBe(BODYCAM_FREE_ICON);
  });
});
