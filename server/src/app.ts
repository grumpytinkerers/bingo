import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { enterRouter } from "./routes/enter.js";
import { adminRouter } from "./routes/admin.js";
import { roomsRouter } from "./routes/rooms.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

  const staticDir = process.env.STATIC_DIR
    || path.resolve(__dirname, "../../frontend/dist");

  if (existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      if (req.path.startsWith("/api") || req.path === "/health") return next();
      res.sendFile(path.join(staticDir, "index.html"));
    });
  }

  return app;
}
