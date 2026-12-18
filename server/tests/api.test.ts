import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app.js";
import { closeDb, getDb, initDb } from "../src/lib/db.js";
import { _resetRooms } from "../src/lib/rooms.js";
import { BODYCAM_MESH, NPI27_MESH, WWDC27_MESH } from "../src/lib/mesh-themes.js";
import {
  APPLE_PHRASES,
  BODYCAM_PHRASES,
  NPI27_PHRASES,
  WWDC27_PHRASES,
} from "../src/lib/seed-phrases.js";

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
    expect(res.body.game.theme.backgroundImage).toBe("");
    expect(res.body.game.theme.freeIcon).toBe("/icons/police-badge.svg");
    expect(res.body.game.theme.meshColors).toEqual([...BODYCAM_MESH.colors]);
    expect(res.body.game.theme.meshStyle).toBe("pulse");
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/apple/i);
    expect(raw).not.toContain("Apple Keynote");
    expect(raw).not.toMatch(/wwdc27|npi27/);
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
    expect(row.background_image).toBe("");
    expect(row.free_icon).toBe("/icons/police-badge.svg");
    expect(row.theme_accent).toBe("#ef4444");
  });

  it("seeds wwdc27 and npi27 with phrases, mesh palettes, and free icons", () => {
    expect(WWDC27_PHRASES.length).toBeGreaterThanOrEqual(40);
    expect(WWDC27_PHRASES.length).toBeLessThanOrEqual(48);
    expect(new Set(WWDC27_PHRASES).size).toBe(WWDC27_PHRASES.length);
    expect(NPI27_PHRASES.length).toBeGreaterThanOrEqual(40);
    expect(NPI27_PHRASES.length).toBeLessThanOrEqual(48);
    expect(new Set(NPI27_PHRASES).size).toBe(NPI27_PHRASES.length);

    for (const spec of [
      {
        slug: "wwdc27",
        phrases: WWDC27_PHRASES,
        background: "",
        icon: "/icons/wwdc-glow.svg",
        mesh: WWDC27_MESH,
        accent: "#f5b942",
        style: "glow",
      },
      {
        slug: "npi27",
        phrases: NPI27_PHRASES,
        background: "",
        icon: "/icons/npi-shine.svg",
        mesh: NPI27_MESH,
        accent: "#6596CE",
        style: "shine",
      },
    ]) {
      const row = getDb()
        .prepare(
          `SELECT id, name, background_image, free_icon, theme_accent, theme_style,
                  mesh_colors, mesh_speed, mesh_style
           FROM games WHERE slug = ?`,
        )
        .get(spec.slug) as {
        id: number;
        name: string;
        background_image: string;
        free_icon: string;
        theme_accent: string;
        theme_style: string;
        mesh_colors: string;
        mesh_speed: number;
        mesh_style: string;
      };
      const count = getDb()
        .prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?")
        .get(row.id) as { c: number };
      expect(count.c).toBe(spec.phrases.length);
      expect(row.background_image).toBe(spec.background);
      expect(row.free_icon).toBe(spec.icon);
      expect(row.theme_accent).toBe(spec.accent);
      expect(row.theme_style).toBe(spec.style);
      expect(JSON.parse(row.mesh_colors)).toEqual([...spec.mesh.colors]);
      expect(row.mesh_speed).toBe(spec.mesh.speed);
      expect(row.mesh_style).toBe(spec.mesh.style);
    }
  });

  it("unlocks wwdc27 and npi27 by game code without leaking other boards", async () => {
    const wwdc = await request(app).post("/api/enter").send({ password: "wwdc27" });
    expect(wwdc.status).toBe(200);
    expect(wwdc.body.game.name).toBe("WWDC27 Keynote Bingo");
    expect(wwdc.body.game.slug).toBe("wwdc27");
    expect(wwdc.body.game.theme.style).toBe("glow");
    expect(wwdc.body.game.theme.backgroundImage).toBe("");
    expect(wwdc.body.game.theme.freeIcon).toBe("/icons/wwdc-glow.svg");
    expect(wwdc.body.game.theme.meshColors).toEqual([...WWDC27_MESH.colors]);
    expect(wwdc.body.game.theme.meshStyle).toBe("glass");
    expect(wwdc.body.game.theme.fg).toBe("#f8fafc");
    expect(wwdc.body.phrases).toContain("Liquid Glass");
    expect(wwdc.body.phrases).toContain("Craig Federighi");
    expect(wwdc.body.phrases.length).toBeGreaterThanOrEqual(40);
    expect(wwdc.body.phrases).not.toContain("I know my rights");
    expect(JSON.stringify(wwdc.body)).not.toMatch(/bodycam/i);

    const npi = await request(app).post("/api/enter").send({ password: "npi27" });
    expect(npi.status).toBe(200);
    expect(npi.body.game.name).toBe("NPI27 Keynote Bingo");
    expect(npi.body.game.slug).toBe("npi27");
    expect(npi.body.game.theme.style).toBe("shine");
    expect(npi.body.game.theme.backgroundImage).toBe("");
    expect(npi.body.game.theme.freeIcon).toBe("/icons/npi-shine.svg");
    expect(npi.body.game.theme.meshColors).toEqual([...NPI27_MESH.colors]);
    expect(npi.body.game.theme.meshStyle).toBe("shine");
    expect(npi.body.game.theme.accent).toBe("#6596CE");
    expect(npi.body.phrases).toContain("iPhone Duo");
    expect(npi.body.phrases).toContain("Vapor chamber");
    expect(npi.body.phrases.length).toBeGreaterThanOrEqual(40);
    expect(npi.body.phrases).not.toContain("I know my rights");
    expect(JSON.stringify(npi.body)).not.toMatch(/bodycam/i);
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
    expect(rows.map((r) => r.slug)).toEqual(["apple", "bodycam", "npi27", "wwdc27"]);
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
    expect(list.body.games.length).toBeGreaterThanOrEqual(4);

    const bodycam = list.body.games.find((g: { slug: string }) => g.slug === "bodycam");
    const meshPatched = await agent.patch(`/api/admin/games/${bodycam.id}`).send({
      meshColors: ["#111111", "#1d4ed8", "#dc2626", "#0b132b"],
      meshSpeed: 0.5,
      meshStyle: "pulse",
    });
    expect(meshPatched.status).toBe(200);
    expect(meshPatched.body.game.theme.meshColors).toEqual([
      "#111111",
      "#1d4ed8",
      "#dc2626",
      "#0b132b",
    ]);
    expect(meshPatched.body.game.theme.meshSpeed).toBe(0.5);
    expect(meshPatched.body.game.theme.meshStyle).toBe("pulse");
    expect(meshPatched.body.game.slug).toBe("bodycam");

    const badMesh = await agent
      .patch(`/api/admin/games/${bodycam.id}`)
      .send({ meshColors: ["not-a-color"] });
    expect(badMesh.status).toBe(400);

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
