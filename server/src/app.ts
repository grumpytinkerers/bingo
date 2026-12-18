import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { enterRouter } from "./routes/enter.js";
import { adminRouter } from "./routes/admin.js";
import { roomsRouter } from "./routes/rooms.js";
import { ogRouter } from "./routes/og.js";
import { absoluteOrigin } from "./lib/origin.js";
import { DEFAULT_OG, injectOgMeta, type OgMeta } from "./lib/og-meta.js";
import { getRoom } from "./lib/rooms.js";
import { getDb, type GameRow } from "./lib/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function roomOgForCode(origin: string, code: string): OgMeta {
  const normalized = code.toUpperCase().trim();
  const room = getRoom(normalized);
  let title = "Join this Bingo game — GRMPY BINGO";
  if (room) {
    const game = getDb()
      .prepare("SELECT * FROM games WHERE id = ? AND active = 1")
      .get(room.gameId) as GameRow | undefined;
    if (game) {
      title = `Join ${game.name} — GRMPY BINGO`;
    }
  }
  return {
    type: "website",
    title,
    description: `Tap to join room ${normalized} and play together.`,
    image: `${origin}/api/og/room/${encodeURIComponent(normalized)}.png`,
    url: `${origin}/r/${encodeURIComponent(normalized)}`,
  };
}

function defaultOg(origin: string, urlPath = "/"): OgMeta {
  return {
    type: "website",
    title: DEFAULT_OG.title,
    description: DEFAULT_OG.description,
    image: `${origin}${DEFAULT_OG.imagePath}`,
    url: `${origin}${urlPath}`,
  };
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
  });

  app.use("/api", enterRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/rooms", roomsRouter);
  app.use("/api/og", ogRouter);

  const staticDir =
    process.env.STATIC_DIR || path.resolve(__dirname, "../../frontend/dist");

  if (existsSync(staticDir)) {
    const indexPath = path.join(staticDir, "index.html");
    let indexTemplate = existsSync(indexPath)
      ? readFileSync(indexPath, "utf8")
      : "";

    function sendHtml(req: express.Request, res: express.Response, meta: OgMeta) {
      if (!indexTemplate && existsSync(indexPath)) {
        indexTemplate = readFileSync(indexPath, "utf8");
      }
      if (!indexTemplate) {
        res.status(404).send("Not found");
        return;
      }
      const html = injectOgMeta(indexTemplate, meta);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(200).send(html);
    }

    app.use(express.static(staticDir, { index: false, maxAge: "1h" }));

    app.get(["/r/:code", "/join/:code"], (req, res) => {
      const origin = absoluteOrigin(req);
      const code = String(req.params.code || "");
      sendHtml(req, res, roomOgForCode(origin, code));
    });

    app.get("/", (req, res) => {
      sendHtml(req, res, defaultOg(absoluteOrigin(req), "/"));
    });

    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path.startsWith("/api") || req.path === "/health") return next();
      sendHtml(req, res, defaultOg(absoluteOrigin(req), req.path));
    });
  }

  return app;
}
