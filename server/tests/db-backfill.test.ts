import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  APPLE_THEME,
  BODYCAM_BACKGROUND,
  BODYCAM_FREE_ICON,
  BODYCAM_PHRASES_20261218,
  BODYCAM_PHRASES_CLEANUP_ADD_20261218,
  BODYCAM_PHRASES_CLEANUP_REMOVE_20261218,
  BODYCAM_PHRASES_LICENSE_20261218,
  BODYCAM_PHRASES_OVERDOSING_20261218,
  BODYCAM_THEME,
  NPI27_THEME,
  WWDC27_THEME,
  closeDb,
  getDb,
  initDb,
} from "../src/lib/db.js";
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
  LEGACY_NPI27_MESH,
  LEGACY_NPI27_THEME,
  LEGACY_WWDC27_MESH,
  LEGACY_WWDC27_THEME,
  NPI27_MESH,
  WWDC27_MESH,
  meshColorsToJson,
} from "../src/lib/mesh-themes.js";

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
  it("restores police theme tokens on a legacy row and leaves the still empty for the mesh", () => {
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
    expect(seeded.background_image).toBe("");

    // Simulate a pre-mesh odin row: no migration flag, empty still, legacy gold accent.
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_MESH_MIGRATION_META);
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
        `SELECT background_image, theme_bg, theme_fg, theme_accent, theme_style, mesh_colors
         FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      background_image: string;
      theme_bg: string;
      theme_fg: string;
      theme_accent: string;
      theme_style: string;
      mesh_colors: string;
    };

    expect(backfilled.background_image).toBe(BODYCAM_THEME.backgroundImage);
    expect(backfilled.theme_bg).toBe(BODYCAM_THEME.bg);
    expect(backfilled.theme_fg).toBe(BODYCAM_THEME.fg);
    expect(backfilled.theme_accent).toBe(BODYCAM_THEME.accent);
    expect(backfilled.theme_style).toBe(BODYCAM_THEME.style);
    expect(JSON.parse(backfilled.mesh_colors)).toEqual([...BODYCAM_MESH.colors]);
  });

  it("does not overwrite a custom background_image already set on bodycam", () => {
    initDb(dbPath);
    getDb()
      .prepare(
        `UPDATE games SET background_image = ?, theme_accent = ? WHERE slug = 'bodycam'`,
      )
      .run("/custom/bg.jpg", "#123456");
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_MESH_MIGRATION_META);

    closeDb();
    initDb(dbPath);

    const row = getDb()
      .prepare(
        `SELECT background_image, theme_accent FROM games WHERE slug = 'bodycam'`,
      )
      .get() as { background_image: string; theme_accent: string };
    expect(row.background_image).toBe("/custom/bg.jpg");
    expect(row.theme_accent).toBe("#123456");
  });

  it("clears the legacy bodycam still once, then leaves a later choice of that path alone", () => {
    initDb(dbPath);
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_MESH_MIGRATION_META);
    getDb()
      .prepare(`UPDATE games SET background_image = ? WHERE slug = 'bodycam'`)
      .run(BODYCAM_BACKGROUND);

    closeDb();
    initDb(dbPath);

    const cleared = getDb()
      .prepare(`SELECT background_image, mesh_style FROM games WHERE slug = 'bodycam'`)
      .get() as { background_image: string; mesh_style: string };
    expect(cleared.background_image).toBe("");
    expect(cleared.mesh_style).toBe("pulse");

    getDb()
      .prepare(`UPDATE games SET background_image = ? WHERE slug = 'bodycam'`)
      .run(BODYCAM_BACKGROUND);
    closeDb();
    initDb(dbPath);

    const kept = getDb()
      .prepare(`SELECT background_image FROM games WHERE slug = 'bodycam'`)
      .get() as { background_image: string };
    expect(kept.background_image).toBe(BODYCAM_BACKGROUND);
  });

  it("exposes meshColors on the enter API theme payload", async () => {
    initDb(dbPath);
    const { createApp } = await import("../src/app.js");
    const request = (await import("supertest")).default;
    const app = createApp();
    const res = await request(app).post("/api/enter").send({ password: "bodycam" });
    expect(res.status).toBe(200);
    expect(res.body.game.theme.backgroundImage).toBe("");
    expect(res.body.game.theme.meshColors).toEqual([...BODYCAM_MESH.colors]);
    expect(res.body.game.theme.meshSpeed).toBe(BODYCAM_MESH.speed);
    expect(res.body.game.theme.meshStyle).toBe(BODYCAM_MESH.style);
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

describe("per-game mesh seed on an existing database", () => {
  it("adds wwdc27 and npi27 without duplicating or altering bodycam and apple", () => {
    const raw = new DatabaseSync(dbPath);
    raw.exec(`
      CREATE TABLE meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE games (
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
        free_label TEXT NOT NULL DEFAULT 'FREE',
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE phrases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      );
    `);
    const insert = raw.prepare(
      `INSERT INTO games (
         name, slug, password_hash, theme_bg, theme_fg, theme_accent, theme_style,
         background_image, free_icon, free_label, active
       ) VALUES (?, ?, 'hash', ?, ?, ?, ?, ?, ?, 'FREE', 1)`,
    );
    const bodycam = insert.run(
      "Night Shift Bingo",
      "bodycam",
      "#070b12",
      "#e8eef5",
      "#ef4444",
      "tactical",
      BODYCAM_BACKGROUND,
      BODYCAM_FREE_ICON,
    );
    const apple = insert.run(
      "Apple Custom",
      "apple",
      "#f5f5f7",
      "#1d1d1f",
      "#0071e3",
      "apple",
      "",
      "",
    );
    const addPhrase = raw.prepare(
      "INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, 0)",
    );
    addPhrase.run(Number(bodycam.lastInsertRowid), "CUSTOM BODYCAM PHRASE");
    addPhrase.run(Number(apple.lastInsertRowid), "CUSTOM APPLE PHRASE");
    raw.close();

    initDb(dbPath);

    const games = getDb().prepare("SELECT slug, name FROM games ORDER BY slug").all() as {
      slug: string;
      name: string;
    }[];
    expect(games.map((g) => g.slug)).toEqual(["apple", "bodycam", "npi27", "wwdc27"]);
    expect(games.find((g) => g.slug === "bodycam")?.name).toBe("Night Shift Bingo");
    expect(games.find((g) => g.slug === "apple")?.name).toBe("Apple Custom");

    const bodycamRow = getDb()
      .prepare(
        `SELECT background_image, theme_accent, free_icon, mesh_colors, mesh_style FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      background_image: string;
      theme_accent: string;
      free_icon: string;
      mesh_colors: string;
      mesh_style: string;
    };
    expect(bodycamRow.background_image).toBe("");
    expect(bodycamRow.theme_accent).toBe("#ef4444");
    expect(bodycamRow.free_icon).toBe(BODYCAM_FREE_ICON);
    expect(JSON.parse(bodycamRow.mesh_colors)).toEqual([...BODYCAM_MESH.colors]);
    expect(bodycamRow.mesh_style).toBe(BODYCAM_MESH.style);

    const bodycamPhrases = getDb()
      .prepare(
        `SELECT text FROM phrases WHERE game_id = (SELECT id FROM games WHERE slug = 'bodycam') ORDER BY id`,
      )
      .all() as { text: string }[];
    expect(bodycamPhrases.map((p) => p.text)).toEqual([
      "CUSTOM BODYCAM PHRASE",
      ...BODYCAM_PHRASES_CLEANUP_ADD_20261218,
      ...BODYCAM_PHRASES_OVERDOSING_20261218,
      ...BODYCAM_PHRASES_LICENSE_20261218,
    ]);

    const appleRow = getDb()
      .prepare(
        `SELECT mesh_colors, mesh_style, theme_bg, theme_fg, theme_accent FROM games WHERE slug = 'apple'`,
      )
      .get() as {
      mesh_colors: string;
      mesh_style: string;
      theme_bg: string;
      theme_fg: string;
      theme_accent: string;
    };
    expect(JSON.parse(appleRow.mesh_colors)).toEqual([...APPLE_MESH.colors]);
    expect(appleRow.mesh_style).toBe(APPLE_MESH.style);
    expect(appleRow.theme_bg).toBe(APPLE_THEME.bg);
    expect(appleRow.theme_fg).toBe(APPLE_THEME.fg);
    expect(appleRow.theme_accent).toBe(APPLE_THEME.accent);
    const applePhrases = getDb()
      .prepare(
        `SELECT text FROM phrases WHERE game_id = (SELECT id FROM games WHERE slug = 'apple')`,
      )
      .all() as { text: string }[];
    expect(applePhrases.map((p) => p.text)).toEqual(["CUSTOM APPLE PHRASE"]);

    for (const spec of [
      { slug: "wwdc27", mesh: WWDC27_MESH, theme: WWDC27_THEME, phrase: "Liquid Glass" },
      { slug: "npi27", mesh: NPI27_MESH, theme: NPI27_THEME, phrase: "iPhone Duo" },
    ]) {
      const row = getDb()
        .prepare(
          `SELECT id, background_image, free_icon, theme_style, mesh_colors, mesh_style
           FROM games WHERE slug = ?`,
        )
        .get(spec.slug) as {
        id: number;
        background_image: string;
        free_icon: string;
        theme_style: string;
        mesh_colors: string;
        mesh_style: string;
      };
      expect(row.background_image).toBe("");
      expect(row.free_icon).toBe(spec.theme.freeIcon);
      expect(row.theme_style).toBe(spec.theme.style);
      expect(JSON.parse(row.mesh_colors)).toEqual([...spec.mesh.colors]);
      expect(row.mesh_style).toBe(spec.mesh.style);
      const count = getDb()
        .prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?")
        .get(row.id) as { c: number };
      expect(count.c).toBeGreaterThanOrEqual(40);
      const hit = getDb()
        .prepare("SELECT 1 AS ok FROM phrases WHERE game_id = ? AND text = ?")
        .get(row.id, spec.phrase) as { ok: number } | undefined;
      expect(hit?.ok).toBe(1);
    }

    getDb()
      .prepare(`UPDATE games SET name = ?, mesh_colors = ? WHERE slug = 'wwdc27'`)
      .run("WWDC Edited", JSON.stringify(["#111111", "#222222", "#333333", "#444444"]));
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = (SELECT id FROM games WHERE slug = 'npi27') AND sort_order = 0`,
      )
      .run("EDITED NPI PHRASE");

    closeDb();
    initDb(dbPath);

    const again = getDb().prepare("SELECT slug FROM games ORDER BY slug").all() as {
      slug: string;
    }[];
    expect(again.map((g) => g.slug)).toEqual(["apple", "bodycam", "npi27", "wwdc27"]);

    const wwdc = getDb()
      .prepare(`SELECT name, mesh_colors FROM games WHERE slug = 'wwdc27'`)
      .get() as { name: string; mesh_colors: string };
    expect(wwdc.name).toBe("WWDC Edited");
    expect(JSON.parse(wwdc.mesh_colors)).toEqual([
      "#111111",
      "#222222",
      "#333333",
      "#444444",
    ]);

    const npiFirst = getDb()
      .prepare(
        `SELECT text FROM phrases
         WHERE game_id = (SELECT id FROM games WHERE slug = 'npi27') AND sort_order = 0`,
      )
      .get() as { text: string };
    expect(npiFirst.text).toBe("EDITED NPI PHRASE");

    const bodycamCount = getDb()
      .prepare(
        `SELECT COUNT(*) AS c FROM phrases
         WHERE game_id = (SELECT id FROM games WHERE slug = 'bodycam')`,
      )
      .get() as { c: number };
    expect(bodycamCount.c).toBe(
      1 +
        BODYCAM_PHRASES_CLEANUP_ADD_20261218.length +
        BODYCAM_PHRASES_OVERDOSING_20261218.length +
        BODYCAM_PHRASES_LICENSE_20261218.length,
    );
  });

  it("backfills an empty mesh palette without touching a custom one", () => {
    initDb(dbPath);
    getDb()
      .prepare(`UPDATE games SET mesh_colors = '' WHERE slug = 'apple'`)
      .run();
    getDb()
      .prepare(`UPDATE games SET mesh_colors = ?, mesh_style = ? WHERE slug = 'bodycam'`)
      .run(JSON.stringify(["#abcdef", "#111111", "#222222", "#333333"]), "custom");

    closeDb();
    initDb(dbPath);

    const apple = getDb()
      .prepare(`SELECT mesh_colors, mesh_style FROM games WHERE slug = 'apple'`)
      .get() as { mesh_colors: string; mesh_style: string };
    expect(JSON.parse(apple.mesh_colors)).toEqual([...APPLE_MESH.colors]);
    expect(apple.mesh_style).toBe(APPLE_MESH.style);

    const bodycam = getDb()
      .prepare(`SELECT mesh_colors, mesh_style FROM games WHERE slug = 'bodycam'`)
      .get() as { mesh_colors: string; mesh_style: string };
    expect(JSON.parse(bodycam.mesh_colors)).toEqual([
      "#abcdef",
      "#111111",
      "#222222",
      "#333333",
    ]);
    expect(bodycam.mesh_style).toBe("custom");
  });
});

describe("bodycam_phrases_20261218 startup migration", () => {
  it("inserts both phrases when missing and does not duplicate when already present (including different casing)", () => {
    initDb(dbPath);

    const game = getDb()
      .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
      .get() as { id: number };
    const otherPhrase = "CUSTOM BODYCAM KEEP ME";
    getDb()
      .prepare(`INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`)
      .run(game.id, otherPhrase, 9999);

    for (const text of BODYCAM_PHRASES_20261218) {
      getDb()
        .prepare(
          `DELETE FROM phrases WHERE game_id = ? AND lower(text) = lower(?)`,
        )
        .run(game.id, text);
    }
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_PHRASES_20261218_META);
    // Keep cleanup flagged so this test isolates the earlier additive migration.
    getDb()
      .prepare(
        `INSERT INTO meta (key, value) VALUES (?, '1')
         ON CONFLICT(key) DO UPDATE SET value = '1'`,
      )
      .run(BODYCAM_PHRASES_CLEANUP_20261218_META);

    const before = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const afterInsert = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    const texts = afterInsert.map((p) => p.text);
    expect(texts).toContain("Call an amberlambs");
    expect(texts).toContain("I AM NOT A MAN");
    expect(texts).toContain(otherPhrase);
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: before.c + 2 });
    expect(
      getDb()
        .prepare("SELECT value FROM meta WHERE key = ?")
        .get(BODYCAM_PHRASES_20261218_META),
    ).toEqual({ value: "1" });

    // Already present with different casing: do not duplicate either phrase.
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND text = ?`,
      )
      .run("call an amberlambs", game.id, "Call an amberlambs");
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND text = ?`,
      )
      .run("i am not a man", game.id, "I AM NOT A MAN");
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_PHRASES_20261218_META);
    getDb()
      .prepare(
        `INSERT INTO meta (key, value) VALUES (?, '1')
         ON CONFLICT(key) DO UPDATE SET value = '1'`,
      )
      .run(BODYCAM_PHRASES_CLEANUP_20261218_META);

    const midCount = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const finalRows = getDb()
      .prepare(
        `SELECT text FROM phrases
         WHERE game_id = ?
           AND lower(text) IN (lower(?), lower(?))`,
      )
      .all(game.id, BODYCAM_PHRASES_20261218[0], BODYCAM_PHRASES_20261218[1]) as {
      text: string;
    }[];
    expect(finalRows).toHaveLength(2);
    expect(finalRows.map((r) => r.text).sort()).toEqual([
      "call an amberlambs",
      "i am not a man",
    ]);
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: midCount.c });
    expect(
      getDb()
        .prepare(`SELECT text FROM phrases WHERE game_id = ? AND text = ?`)
        .get(game.id, otherPhrase),
    ).toEqual({ text: otherPhrase });
  });
});

describe("bodycam_phrases_cleanup_20261218 startup migration", () => {
  it("removes near-duplicates, keeps I'm not drunk and customs, adds new phrases without duplicates, and is idempotent", () => {
    initDb(dbPath);

    const game = getDb()
      .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
      .get() as { id: number };
    const customPhrase = "CUSTOM BODYCAM KEEP ME";
    const keepDrunk = "I'm not drunk";

    // Simulate a pre-cleanup live board: near-duplicates present (mixed casing),
    // keep-phrase present, custom present, and most new phrases missing.
    getDb().prepare(`DELETE FROM phrases WHERE game_id = ?`).run(game.id);
    const insert = getDb().prepare(
      `INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`,
    );
    insert.run(game.id, customPhrase, 0);
    insert.run(game.id, keepDrunk, 1);
    insert.run(game.id, "i swear, that's not mine", 2);
    insert.run(game.id, "I WAS GOING THE SPEED LIMIT", 3);
    insert.run(game.id, "I've had nothing to drink", 4);
    insert.run(game.id, "can i see your badge?", 5);
    insert.run(game.id, "You have no reason to search me", 6);
    // Already-present new phrase with different casing — must not be duplicated.
    insert.run(game.id, "call an amberlambs", 7);
    insert.run(game.id, "I AM NOT A MAN", 8);

    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_PHRASES_CLEANUP_20261218_META);

    closeDb();
    initDb(dbPath);

    const after = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    const texts = after.map((p) => p.text);
    const lower = texts.map((t) => t.toLowerCase());

    for (const removed of BODYCAM_PHRASES_CLEANUP_REMOVE_20261218) {
      expect(lower).not.toContain(removed.toLowerCase());
    }
    expect(texts).toContain(keepDrunk);
    expect(texts).toContain(customPhrase);

    for (const added of BODYCAM_PHRASES_CLEANUP_ADD_20261218) {
      expect(lower).toContain(added.toLowerCase());
    }
    // Exact casing preserved for newly inserted phrases; existing casing kept.
    expect(texts).toContain("call an amberlambs");
    expect(texts).toContain("I AM NOT A MAN");
    expect(texts).toContain("What's your name and badge number?");
    expect(texts).toContain(`"You're under arrest" - "No I'm not"`);

    const amberCount = lower.filter((t) => t === "call an amberlambs").length;
    expect(amberCount).toBe(1);

    expect(
      getDb()
        .prepare("SELECT value FROM meta WHERE key = ?")
        .get(BODYCAM_PHRASES_CLEANUP_20261218_META),
    ).toEqual({ value: "1" });

    const midCount = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };
    expect(midCount.c).toBe(2 + BODYCAM_PHRASES_CLEANUP_ADD_20261218.length);

    // Idempotent re-run: clear meta, leave data as-is, expect no change.
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(BODYCAM_PHRASES_CLEANUP_20261218_META);
    closeDb();
    initDb(dbPath);

    const again = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    expect(again.map((p) => p.text)).toEqual(texts);
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: midCount.c });
    expect(
      getDb()
        .prepare(`SELECT text FROM phrases WHERE game_id = ? AND text = ?`)
        .get(game.id, customPhrase),
    ).toEqual({ text: customPhrase });
    expect(
      getDb()
        .prepare(`SELECT text FROM phrases WHERE game_id = ? AND text = ?`)
        .get(game.id, keepDrunk),
    ).toEqual({ text: keepDrunk });
  });
});

describe("bodycam_phrases_license_20261218 startup migration", () => {
  it("adds Suspended / Doesn't have a license when missing, does not duplicate case-insensitively, and is idempotent", () => {
    initDb(dbPath);

    const game = getDb()
      .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
      .get() as { id: number };
    const otherPhrase = "CUSTOM BODYCAM KEEP ME";
    const phrase = BODYCAM_PHRASES_LICENSE_20261218[0];

    getDb()
      .prepare(`INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`)
      .run(game.id, otherPhrase, 9999);
    getDb()
      .prepare(
        `DELETE FROM phrases WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .run(game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_LICENSE_20261218_META);

    const before = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const afterInsert = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    const texts = afterInsert.map((p) => p.text);
    expect(texts).toContain(phrase);
    expect(texts).toContain(otherPhrase);
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: before.c + 1 });
    expect(
      getDb()
        .prepare("SELECT value FROM meta WHERE key = ?")
        .get(BODYCAM_PHRASES_LICENSE_20261218_META),
    ).toEqual({ value: "1" });

    // Already present with different casing: do not duplicate.
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND text = ?`,
      )
      .run("suspended / doesn't have a license", game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_LICENSE_20261218_META);

    const midCount = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const caseRows = getDb()
      .prepare(
        `SELECT text FROM phrases
         WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .all(game.id, phrase) as { text: string }[];
    expect(caseRows).toHaveLength(1);
    expect(caseRows[0].text).toBe("suspended / doesn't have a license");
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: midCount.c });

    // Idempotent re-run with phrase already present (exact casing restored).
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .run(phrase, game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_LICENSE_20261218_META);

    const beforeIdempotent = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];

    closeDb();
    initDb(dbPath);

    const again = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    expect(again.map((p) => p.text)).toEqual(beforeIdempotent.map((p) => p.text));
    expect(
      again.filter((p) => p.text.toLowerCase() === phrase.toLowerCase()),
    ).toHaveLength(1);
    expect(
      getDb()
        .prepare(`SELECT text FROM phrases WHERE game_id = ? AND text = ?`)
        .get(game.id, otherPhrase),
    ).toEqual({ text: otherPhrase });
  });
});

describe("bodycam_phrases_overdosing_20261218 startup migration", () => {
  it("adds I wasn't overdosing when missing, does not duplicate case-insensitively, and is idempotent", () => {
    initDb(dbPath);

    const game = getDb()
      .prepare(`SELECT id FROM games WHERE slug = 'bodycam'`)
      .get() as { id: number };
    const otherPhrase = "CUSTOM BODYCAM KEEP ME";
    const phrase = BODYCAM_PHRASES_OVERDOSING_20261218[0];

    getDb()
      .prepare(`INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)`)
      .run(game.id, otherPhrase, 9999);
    getDb()
      .prepare(
        `DELETE FROM phrases WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .run(game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_OVERDOSING_20261218_META);

    const before = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const afterInsert = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    const texts = afterInsert.map((p) => p.text);
    expect(texts).toContain(phrase);
    expect(texts).toContain(otherPhrase);
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: before.c + 1 });
    expect(
      getDb()
        .prepare("SELECT value FROM meta WHERE key = ?")
        .get(BODYCAM_PHRASES_OVERDOSING_20261218_META),
    ).toEqual({ value: "1" });

    // Already present with different casing: do not duplicate.
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND text = ?`,
      )
      .run("i wasn't overdosing", game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_OVERDOSING_20261218_META);

    const midCount = getDb()
      .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
      .get(game.id) as { c: number };

    closeDb();
    initDb(dbPath);

    const caseRows = getDb()
      .prepare(
        `SELECT text FROM phrases
         WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .all(game.id, phrase) as { text: string }[];
    expect(caseRows).toHaveLength(1);
    expect(caseRows[0].text).toBe("i wasn't overdosing");
    expect(
      getDb()
        .prepare(`SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?`)
        .get(game.id),
    ).toEqual({ c: midCount.c });

    // Idempotent re-run with phrase already present (exact casing restored).
    getDb()
      .prepare(
        `UPDATE phrases SET text = ? WHERE game_id = ? AND lower(text) = lower(?)`,
      )
      .run(phrase, game.id, phrase);
    getDb()
      .prepare("DELETE FROM meta WHERE key = ?")
      .run(BODYCAM_PHRASES_OVERDOSING_20261218_META);

    const beforeIdempotent = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];

    closeDb();
    initDb(dbPath);

    const again = getDb()
      .prepare(`SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id`)
      .all(game.id) as { text: string }[];
    expect(again.map((p) => p.text)).toEqual(beforeIdempotent.map((p) => p.text));
    expect(
      again.filter((p) => p.text.toLowerCase() === phrase.toLowerCase()),
    ).toHaveLength(1);
    expect(
      getDb()
        .prepare(`SELECT text FROM phrases WHERE game_id = ? AND text = ?`)
        .get(game.id, otherPhrase),
    ).toEqual({ text: otherPhrase });
  });
});

describe("dark seeded theme migration", () => {
  it("converts old apple / wwdc27 / npi27 seeded defaults to dark themes once", () => {
    initDb(dbPath);

    getDb().prepare("DELETE FROM meta WHERE key = ?").run(DARK_THEMES_MIGRATION_META);
    getDb()
      .prepare(
        `UPDATE games SET
           theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
           mesh_colors = ?, mesh_speed = ?, mesh_style = ?
         WHERE slug = 'apple'`,
      )
      .run(
        LEGACY_APPLE_THEME.bg,
        LEGACY_APPLE_THEME.fg,
        LEGACY_APPLE_THEME.accent,
        LEGACY_APPLE_THEME.style,
        meshColorsToJson(LEGACY_APPLE_MESH.colors),
        LEGACY_APPLE_MESH.speed,
        LEGACY_APPLE_MESH.style,
      );
    getDb()
      .prepare(
        `UPDATE games SET
           theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
           mesh_colors = ?, mesh_speed = ?, mesh_style = ?
         WHERE slug = 'wwdc27'`,
      )
      .run(
        LEGACY_WWDC27_THEME.bg,
        LEGACY_WWDC27_THEME.fg,
        LEGACY_WWDC27_THEME.accent,
        LEGACY_WWDC27_THEME.style,
        meshColorsToJson(LEGACY_WWDC27_MESH.colors),
        LEGACY_WWDC27_MESH.speed,
        LEGACY_WWDC27_MESH.style,
      );
    getDb()
      .prepare(
        `UPDATE games SET
           theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
           mesh_colors = ?, mesh_speed = ?, mesh_style = ?
         WHERE slug = 'npi27'`,
      )
      .run(
        LEGACY_NPI27_THEME.bg,
        LEGACY_NPI27_THEME.fg,
        LEGACY_NPI27_THEME.accent,
        LEGACY_NPI27_THEME.style,
        meshColorsToJson(LEGACY_NPI27_MESH.colors),
        LEGACY_NPI27_MESH.speed,
        LEGACY_NPI27_MESH.style,
      );

    closeDb();
    initDb(dbPath);

    const apple = getDb()
      .prepare(
        `SELECT theme_bg, theme_fg, theme_accent, theme_style, mesh_colors, mesh_style
         FROM games WHERE slug = 'apple'`,
      )
      .get() as {
      theme_bg: string;
      theme_fg: string;
      theme_accent: string;
      theme_style: string;
      mesh_colors: string;
      mesh_style: string;
    };
    expect(apple.theme_bg).toBe(APPLE_THEME.bg);
    expect(apple.theme_fg).toBe(APPLE_THEME.fg);
    expect(apple.theme_accent).toBe(APPLE_THEME.accent);
    expect(apple.theme_style).toBe(APPLE_THEME.style);
    expect(JSON.parse(apple.mesh_colors)).toEqual([...APPLE_MESH.colors]);
    expect(apple.mesh_style).toBe(APPLE_MESH.style);

    const wwdc = getDb()
      .prepare(
        `SELECT theme_bg, mesh_colors, mesh_style FROM games WHERE slug = 'wwdc27'`,
      )
      .get() as { theme_bg: string; mesh_colors: string; mesh_style: string };
    expect(wwdc.theme_bg).toBe(WWDC27_THEME.bg);
    expect(JSON.parse(wwdc.mesh_colors)).toEqual([...WWDC27_MESH.colors]);
    expect(wwdc.mesh_style).toBe(WWDC27_MESH.style);

    const npi = getDb()
      .prepare(
        `SELECT theme_bg, mesh_colors, mesh_style FROM games WHERE slug = 'npi27'`,
      )
      .get() as { theme_bg: string; mesh_colors: string; mesh_style: string };
    expect(npi.theme_bg).toBe(NPI27_THEME.bg);
    expect(JSON.parse(npi.mesh_colors)).toEqual([...NPI27_MESH.colors]);
    expect(npi.mesh_style).toBe(NPI27_MESH.style);

    expect(getDb().prepare("SELECT value FROM meta WHERE key = ?").get(DARK_THEMES_MIGRATION_META)).toEqual(
      { value: "1" },
    );
  });

  it("preserves admin-customized games and does not remigrate after the flag is set", () => {
    initDb(dbPath);

    getDb()
      .prepare(
        `UPDATE games SET
           name = ?, theme_bg = ?, theme_fg = ?, theme_accent = ?,
           mesh_colors = ?, mesh_style = ?
         WHERE slug = 'apple'`,
      )
      .run(
        "Custom Apple Night",
        "#112233",
        "#eeeeee",
        "#ff00aa",
        JSON.stringify(["#111111", "#222222", "#333333", "#444444"]),
        "custom",
      );
    getDb()
      .prepare(
        `UPDATE games SET
           theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
           mesh_colors = ?, mesh_speed = ?, mesh_style = ?
         WHERE slug = 'wwdc27'`,
      )
      .run(
        LEGACY_WWDC27_THEME.bg,
        LEGACY_WWDC27_THEME.fg,
        LEGACY_WWDC27_THEME.accent,
        LEGACY_WWDC27_THEME.style,
        meshColorsToJson(LEGACY_WWDC27_MESH.colors),
        LEGACY_WWDC27_MESH.speed,
        LEGACY_WWDC27_MESH.style,
      );
    // Migration already ran on first initDb; clear flag and keep apple customized.
    getDb().prepare("DELETE FROM meta WHERE key = ?").run(DARK_THEMES_MIGRATION_META);

    closeDb();
    initDb(dbPath);

    const apple = getDb()
      .prepare(
        `SELECT name, theme_bg, theme_accent, mesh_colors, mesh_style FROM games WHERE slug = 'apple'`,
      )
      .get() as {
      name: string;
      theme_bg: string;
      theme_accent: string;
      mesh_colors: string;
      mesh_style: string;
    };
    expect(apple.name).toBe("Custom Apple Night");
    expect(apple.theme_bg).toBe("#112233");
    expect(apple.theme_accent).toBe("#ff00aa");
    expect(JSON.parse(apple.mesh_colors)).toEqual([
      "#111111",
      "#222222",
      "#333333",
      "#444444",
    ]);
    expect(apple.mesh_style).toBe("custom");

    const wwdc = getDb()
      .prepare(`SELECT theme_bg, mesh_colors FROM games WHERE slug = 'wwdc27'`)
      .get() as { theme_bg: string; mesh_colors: string };
    expect(wwdc.theme_bg).toBe(WWDC27_THEME.bg);
    expect(JSON.parse(wwdc.mesh_colors)).toEqual([...WWDC27_MESH.colors]);

    // Re-apply legacy apple defaults after migration flag is set — must stay put.
    getDb()
      .prepare(
        `UPDATE games SET
           theme_bg = ?, theme_fg = ?, theme_accent = ?, theme_style = ?,
           mesh_colors = ?, mesh_speed = ?, mesh_style = ?
         WHERE slug = 'apple'`,
      )
      .run(
        LEGACY_APPLE_THEME.bg,
        LEGACY_APPLE_THEME.fg,
        LEGACY_APPLE_THEME.accent,
        LEGACY_APPLE_THEME.style,
        meshColorsToJson(LEGACY_APPLE_MESH.colors),
        LEGACY_APPLE_MESH.speed,
        LEGACY_APPLE_MESH.style,
      );
    closeDb();
    initDb(dbPath);

    const stuck = getDb()
      .prepare(`SELECT theme_bg, mesh_style FROM games WHERE slug = 'apple'`)
      .get() as { theme_bg: string; mesh_style: string };
    expect(stuck.theme_bg).toBe(LEGACY_APPLE_THEME.bg);
    expect(stuck.mesh_style).toBe(LEGACY_APPLE_MESH.style);
  });
});
