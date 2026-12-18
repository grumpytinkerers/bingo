import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { closeDb, initDb } from "../src/lib/db.js";
import { _resetRooms } from "../src/lib/rooms.js";
import { injectOgMeta } from "../src/lib/og-meta.js";

process.env.NODE_ENV = "test";
process.env.SESSION_SECRET = "test-session-secret-value";
process.env.COOKIE_SECURE = "false";
process.env.ADMIN_PASSWORD = "admin-test-password";

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "../../frontend/public");

function pngDims(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
    true,
  );
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

let tmp: string;
let staticDir: string;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "bingo-og-"));
  staticDir = join(tmp, "static");
  mkdirSync(staticDir, { recursive: true });
  writeFileSync(
    join(staticDir, "index.html"),
    `<!doctype html><html><head><title>GRMPY BINGO</title></head><body><div id="root"></div></body></html>`,
  );
  for (const name of ["og-default.png", "og-join.png", "favicon.svg", "favicon-32x32.png", "apple-touch-icon.png"]) {
    const src = join(publicDir, name);
    if (existsSync(src)) copyFileSync(src, join(staticDir, name));
  }
  process.env.STATIC_DIR = staticDir;
  initDb(join(tmp, "test.db"));
  _resetRooms();
  app = createApp();
});

afterEach(() => {
  closeDb();
  delete process.env.STATIC_DIR;
  rmSync(tmp, { recursive: true, force: true });
});

describe("injectOgMeta helper", () => {
  it("writes absolute OG and twitter tags", () => {
    const html = injectOgMeta(`<!doctype html><html><head><title>x</title></head><body></body></html>`, {
      title: "GRMPY BINGO",
      description: "Custom-themed bingo boards for solo play or synced rooms.",
      image: "https://bingo.example/og-default.png",
      url: "https://bingo.example/",
    });
    expect(html).toContain('property="og:type" content="website"');
    expect(html).toContain('property="og:title" content="GRMPY BINGO"');
    expect(html).toContain('property="og:image" content="https://bingo.example/og-default.png"');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('name="theme-color" content="#000000"');
    expect(html).toContain('rel="apple-touch-icon"');
  });
});

describe("SPA OG HTML injection", () => {
  it("injects absolute default OG tags for / using X-Forwarded-Proto + Host", async () => {
    const res = await request(app)
      .get("/")
      .set("Host", "bingo.example")
      .set("X-Forwarded-Proto", "https");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain('property="og:title" content="GRMPY BINGO"');
    expect(res.text).toContain(
      'property="og:description" content="Custom-themed bingo boards for solo play or synced rooms."',
    );
    expect(res.text).toContain('property="og:image" content="https://bingo.example/og-default.png"');
    expect(res.text).toContain('property="og:url" content="https://bingo.example/"');
    expect(res.text).toContain('name="twitter:image" content="https://bingo.example/og-default.png"');
    expect(res.text).toContain('name="theme-color" content="#000000"');
  });

  it("injects room-specific OG tags for /r/:code and /join/:code", async () => {
    const host = request.agent(app);
    await host.post("/api/enter").send({ password: "bodycam" });
    const created = await host.post("/api/rooms/create");
    const code = created.body.code as string;

    for (const path of [`/r/${code}`, `/join/${code}`]) {
      const res = await request(app)
        .get(path)
        .set("Host", "share.bingo.test")
        .set("X-Forwarded-Proto", "https");
      expect(res.status).toBe(200);
      expect(res.text).toContain(`property="og:title" content="Join Bodycam Bingo — GRMPY BINGO"`);
      expect(res.text).toContain(
        `property="og:description" content="Tap to join room ${code} and play together."`,
      );
      expect(res.text).toContain(
        `property="og:image" content="https://share.bingo.test/api/og/room/${code}.png"`,
      );
      expect(res.text).toContain(`property="og:url" content="https://share.bingo.test/r/${code}"`);
      expect(res.text).toContain('name="twitter:card" content="summary_large_image"');
    }
  });

  it("uses fallback title when room is unknown", async () => {
    const res = await request(app)
      .get("/r/ZZZZ")
      .set("Host", "bingo.example")
      .set("X-Forwarded-Proto", "https");
    expect(res.status).toBe(200);
    expect(res.text).toContain('property="og:title" content="Join this Bingo game — GRMPY BINGO"');
    expect(res.text).toContain(
      'property="og:image" content="https://bingo.example/api/og/room/ZZZZ.png"',
    );
  });
});

describe("GET /api/og/room/:code.png", () => {
  it("returns a 1200x630 PNG for an existing room", async () => {
    const host = request.agent(app);
    await host.post("/api/enter").send({ password: "apple" });
    const created = await host.post("/api/rooms/create");
    const code = created.body.code as string;

    const res = await request(app).get(`/api/og/room/${code}.png`);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/image\/png/);
    expect(res.headers["cache-control"]).toContain("max-age=300");
    const buf = Buffer.from(res.body);
    const dims = pngDims(buf);
    expect(dims).toEqual({ width: 1200, height: 630 });
  });

  it("returns a valid 1200x630 PNG for an unknown room (fallback render)", async () => {
    const res = await request(app).get("/api/og/room/NOPE.png");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/image\/png/);
    const buf = Buffer.from(res.body);
    const dims = pngDims(buf);
    expect(dims).toEqual({ width: 1200, height: 630 });
  });
});

describe("direct room URL enter-link", () => {
  it("unlocks the game and joins without a game password", async () => {
    const host = request.agent(app);
    await host.post("/api/enter").send({ password: "bodycam" });
    const created = await host.post("/api/rooms/create");
    const code = created.body.code as string;

    const guest = request.agent(app);
    const joined = await guest
      .post("/api/rooms/enter-link")
      .send({ code, name: "Invitee" });
    expect(joined.status).toBe(200);
    expect(joined.body.game.slug).toBe("bodycam");
    expect(joined.body.room.code).toBe(code);
    expect(joined.body.player.name).toBe("Invitee");
    expect(joined.body.phrases.length).toBeGreaterThan(20);

    const session = await guest.get("/api/session");
    expect(session.status).toBe(200);
    expect(session.body.game.slug).toBe("bodycam");
  });

  it("returns 404 for missing rooms", async () => {
    const res = await request(app).post("/api/rooms/enter-link").send({ code: "GONE" });
    expect(res.status).toBe(404);
  });
});
