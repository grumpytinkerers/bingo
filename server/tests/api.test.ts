import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.js";
import { closeDb, getDb, initDb } from "../src/lib/db.js";
import { _resetRooms } from "../src/lib/rooms.js";
import { BODYCAM_PHRASES, APPLE_PHRASES } from "../src/lib/seed-phrases.js";

process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-session-secret-value";
process.env.COOKIE_SECURE = "false";
process.env.ADMIN_PASSWORD = "admin-test-password";

let tmp: string;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "bingo-"));
  initDb(join(tmp, "test.db"));
  _resetRooms();
  app = createApp();
});

afterEach(() => {
  closeDb();
  rmSync(tmp, { recursive: true, force: true });
});

describe("health", () => {
  it("returns 200 JSON", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe("password gate", () => {
  it("enters bodycam without leaking other games", async () => {
    const res = await request(app).post("/api/enter").send({ password: "bodycam" });
    expect(res.status).toBe(200);
    expect(res.body.game.slug).toBe("bodycam");
    expect(res.body.phrases.length).toBeGreaterThanOrEqual(49);
    expect(res.body.game.theme.backgroundImage).toBe("/backgrounds/bodycam-bg.jpg");
    expect(res.body.game.theme.freeIcon).toBe("/icons/police-badge.svg");
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/apple/i);
    expect(raw).not.toContain("Apple Keynote");
  });

  it("rejects bad password with no game list", async () => {
    const res = await request(app).post("/api/enter").send({ password: "wrong" });
    expect(res.status).toBe(401);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/bodycam|apple/i);
    expect(res.body).not.toHaveProperty("games");
  });

  it("session returns only the entered game", async () => {
    const agent = request.agent(app);
    await agent.post("/api/enter").send({ password: "apple" });
    const res = await agent.get("/api/session");
    expect(res.status).toBe(200);
    expect(res.body.game.slug).toBe("apple");
    expect(JSON.stringify(res.body)).not.toMatch(/bodycam/i);
  });
});

describe("seeded games", () => {
  it("seeds bodycam with >= 49 phrases and police background", () => {
    expect(BODYCAM_PHRASES.length).toBeGreaterThanOrEqual(49);
    const row = getDb()
      .prepare(
        `SELECT id, background_image, free_icon, theme_accent FROM games WHERE slug = 'bodycam'`,
      )
      .get() as {
      id: number;
      background_image: string;
      free_icon: string;
      theme_accent: string;
    };
    const c = getDb()
      .prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?")
      .get(row.id) as { c: number };
    expect(c.c).toBeGreaterThanOrEqual(49);
    expect(row.background_image).toBe("/backgrounds/bodycam-bg.jpg");
    expect(row.free_icon).toBe("/icons/police-badge.svg");
    expect(row.theme_accent).toBe("#ef4444");
  });

  it("seeds apple with >= 40 phrases", () => {
    expect(APPLE_PHRASES.length).toBeGreaterThanOrEqual(40);
    const row = getDb().prepare("SELECT id FROM games WHERE slug = 'apple'").get() as {
      id: number;
    };
    const c = getDb()
      .prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?")
      .get(row.id) as { c: number };
    expect(c.c).toBeGreaterThanOrEqual(40);
  });

  it("seed creates exactly the starter games once", () => {
    const rows = getDb().prepare("SELECT slug FROM games ORDER BY slug").all() as {
      slug: string;
    }[];
    expect(rows.map((r) => r.slug)).toEqual(["apple", "bodycam"]);
  });
});

describe("synced rooms", () => {
  it("create, join, call, and win", async () => {
    const host = request.agent(app);
    await host.post("/api/enter").send({ password: "bodycam" });
    const created = await host.post("/api/rooms/create");
    expect(created.status).toBe(201);
    expect(created.body.code).toHaveLength(4);
    expect(created.body.hostToken).toBeTruthy();

    const guest = request.agent(app);
    await guest.post("/api/enter").send({ password: "bodycam" });
    const joined = await guest
      .post("/api/rooms/join")
      .send({ code: created.body.code, name: "Guest" });
    expect(joined.status).toBe(200);
    expect(joined.body.player.name).toBe("Guest");

    const call = await host
      .post(`/api/rooms/${created.body.code}/call`)
      .send({ hostToken: created.body.hostToken, phrase: "I know my rights" });
    expect(call.status).toBe(200);
    expect(call.body.called).toContain("I know my rights");

    const bingo = await guest
      .post(`/api/rooms/${created.body.code}/bingo`)
      .send({ playerId: joined.body.player.id });
    expect(bingo.status).toBe(200);
  });
});

describe("admin", () => {
  it("login and CRUD with phrase minimum", async () => {
    const agent = request.agent(app);
    const bad = await agent.post("/api/admin/login").send({ password: "nope" });
    expect(bad.status).toBe(401);

    const login = await agent
      .post("/api/admin/login")
      .send({ password: "admin-test-password" });
    expect(login.status).toBe(200);

    const list = await agent.get("/api/admin/games");
    expect(list.status).toBe(200);
    expect(list.body.games.length).toBeGreaterThanOrEqual(2);

    const created = await agent.post("/api/admin/games").send({
      name: "Test Game",
      slug: "test-game",
      password: "testpass",
    });
    expect(created.status).toBe(201);
    const id = created.body.game.id;

    const bulkFail = await agent
      .put(`/api/admin/games/${id}/phrases/bulk`)
      .send({ text: "a\nb\nc" });
    expect(bulkFail.status).toBe(400);

    const lines = Array.from({ length: 24 }, (_, i) => `Phrase ${i}`).join("\n");
    const bulk = await agent.put(`/api/admin/games/${id}/phrases/bulk`).send({ text: lines });
    expect(bulk.status).toBe(200);
    expect(bulk.body.count).toBe(24);

    const phrases = await agent.get(`/api/admin/games/${id}/phrases`);
    const phraseId = phrases.body.phrases[0].id;
    const del = await agent.delete(`/api/admin/phrases/${phraseId}`);
    expect(del.status).toBe(400);

    await agent.put(`/api/admin/games/${id}/phrases/bulk`).send({
      text: Array.from({ length: 25 }, (_, i) => `Phrase ${i}`).join("\n"),
    });
    const again = await agent.get(`/api/admin/games/${id}/phrases`);
    const delOk = await agent.delete(`/api/admin/phrases/${again.body.phrases[0].id}`);
    expect(delOk.status).toBe(200);

    const patched = await agent
      .patch(`/api/admin/games/${id}`)
      .send({ name: "Renamed", active: false });
    expect(patched.status).toBe(200);
    expect(patched.body.game.name).toBe("Renamed");
    expect(patched.body.game.active).toBe(false);

    const removed = await agent.delete(`/api/admin/games/${id}`);
    expect(removed.status).toBe(200);
  });
});
