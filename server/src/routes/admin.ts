import { Router } from "express";
import bcrypt from "bcryptjs";
import {
  adminGame,
  getDb,
  type GameRow,
  type PhraseRow,
} from "../lib/db.js";
import {
  meshColorsToJson,
  parseMeshColorInput,
  parseMeshSpeed,
  parseMeshStyle,
} from "../lib/mesh-themes.js";
import {
  adminPasswordConfigured,
  clearAdminSession,
  isAdminAuthenticated,
  needsAdminSetup,
  requireAdmin,
  setAdminSession,
  setupAdminPassword,
  verifyAdminPassword,
} from "../lib/auth.js";

export const adminRouter = Router();

const MIN_PHRASES = 24;

adminRouter.get("/status", (req, res) => {
  res.json({
    authenticated: isAdminAuthenticated(req),
    needsSetup: needsAdminSetup(),
    configured: adminPasswordConfigured(),
  });
});

adminRouter.post("/setup", (req, res) => {
  if (!needsAdminSetup()) {
    res.status(400).json({ error: "Admin already configured" });
    return;
  }
  try {
    setupAdminPassword(String(req.body?.password ?? ""));
    setAdminSession(res);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Setup failed" });
  }
});

adminRouter.post("/login", (req, res) => {
  if (needsAdminSetup()) {
    res.status(400).json({ error: "Admin setup required" });
    return;
  }
  const password = String(req.body?.password ?? "");
  if (!verifyAdminPassword(password)) {
    res.status(401).json({ error: "Invalid password" });
    return;
  }
  setAdminSession(res);
  res.json({ ok: true });
});

adminRouter.post("/logout", (_req, res) => {
  clearAdminSession(res);
  res.json({ ok: true });
});

adminRouter.use(requireAdmin);

adminRouter.get("/games", (_req, res) => {
  const games = getDb().prepare("SELECT * FROM games ORDER BY id").all() as GameRow[];
  res.json({
    games: games.map((g) => ({
      ...adminGame(g),
      phraseCount: (
        getDb().prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?").get(g.id) as {
          c: number;
        }
      ).c,
    })),
  });
});

adminRouter.post("/games", (req, res) => {
  const {
    name,
    slug,
    password,
    themeBg = "#0b0f14",
    themeFg = "#e8eef5",
    themeAccent = "#c9a227",
    themeStyle = "custom",
    freeLabel = "FREE",
    active = true,
  } = req.body ?? {};
  const backgroundImage =
    req.body?.backgroundImage ?? req.body?.background_image ?? "";
  const freeIcon = req.body?.freeIcon ?? req.body?.free_icon ?? "";
  const meshInput = req.body?.meshColors ?? req.body?.mesh_colors;
  const meshColors = meshInput === undefined ? [] : parseMeshColorInput(meshInput);
  if (meshColors === null) {
    res.status(400).json({ error: "Invalid mesh colors" });
    return;
  }
  const speedInput = req.body?.meshSpeed ?? req.body?.mesh_speed;
  const meshSpeed = speedInput === undefined ? 1 : parseMeshSpeed(speedInput);
  if (meshSpeed === null) {
    res.status(400).json({ error: "Invalid mesh speed" });
    return;
  }
  const styleInput = req.body?.meshStyle ?? req.body?.mesh_style;
  const meshStyle = styleInput === undefined ? "" : parseMeshStyle(styleInput);
  if (meshStyle === null) {
    res.status(400).json({ error: "Invalid mesh style" });
    return;
  }

  if (!name || !slug || !password) {
    res.status(400).json({ error: "name, slug, and password are required" });
    return;
  }
  const cleanSlug = String(slug)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleanSlug) {
    res.status(400).json({ error: "Invalid slug" });
    return;
  }

  try {
    const result = getDb()
      .prepare(
        `INSERT INTO games (
           name, slug, password_hash, theme_bg, theme_fg, theme_accent, theme_style,
           background_image, free_icon, free_label, active, mesh_colors, mesh_speed, mesh_style
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        String(name),
        cleanSlug,
        bcrypt.hashSync(String(password), 10),
        String(themeBg),
        String(themeFg),
        String(themeAccent),
        String(themeStyle),
        String(backgroundImage),
        String(freeIcon),
        String(freeLabel),
        active ? 1 : 0,
        meshColorsToJson(meshColors),
        meshSpeed,
        meshStyle,
      );
    const game = getDb().prepare("SELECT * FROM games WHERE id = ?").get(result.lastInsertRowid) as GameRow;
    res.status(201).json({ game: adminGame(game) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Create failed";
    if (msg.includes("UNIQUE")) {
      res.status(409).json({ error: "Slug already exists" });
      return;
    }
    res.status(400).json({ error: msg });
  }
});

adminRouter.patch("/games/:id", (req, res) => {
  const id = Number(req.params.id);
  const game = getDb().prepare("SELECT * FROM games WHERE id = ?").get(id) as GameRow | undefined;
  if (!game) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const body = req.body ?? {};
  const name = body.name !== undefined ? String(body.name) : game.name;
  let slug = game.slug;
  if (body.slug !== undefined) {
    slug = String(body.slug)
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }
  const theme_bg = body.themeBg !== undefined ? String(body.themeBg) : game.theme_bg;
  const theme_fg = body.themeFg !== undefined ? String(body.themeFg) : game.theme_fg;
  const theme_accent = body.themeAccent !== undefined ? String(body.themeAccent) : game.theme_accent;
  const theme_style = body.themeStyle !== undefined ? String(body.themeStyle) : game.theme_style;
  const background_image =
    body.backgroundImage !== undefined
      ? String(body.backgroundImage)
      : body.background_image !== undefined
        ? String(body.background_image)
        : game.background_image;
  const free_icon =
    body.freeIcon !== undefined
      ? String(body.freeIcon)
      : body.free_icon !== undefined
        ? String(body.free_icon)
        : game.free_icon;
  const free_label = body.freeLabel !== undefined ? String(body.freeLabel) : game.free_label;
  const active = body.active !== undefined ? (body.active ? 1 : 0) : game.active;

  let mesh_colors = game.mesh_colors;
  if (body.meshColors !== undefined || body.mesh_colors !== undefined) {
    const parsed = parseMeshColorInput(body.meshColors ?? body.mesh_colors);
    if (parsed === null) {
      res.status(400).json({ error: "Invalid mesh colors" });
      return;
    }
    mesh_colors = meshColorsToJson(parsed);
  }
  let mesh_speed = game.mesh_speed;
  if (body.meshSpeed !== undefined || body.mesh_speed !== undefined) {
    const parsed = parseMeshSpeed(body.meshSpeed ?? body.mesh_speed);
    if (parsed === null) {
      res.status(400).json({ error: "Invalid mesh speed" });
      return;
    }
    mesh_speed = parsed;
  }
  let mesh_style = game.mesh_style;
  if (body.meshStyle !== undefined || body.mesh_style !== undefined) {
    const parsed = parseMeshStyle(body.meshStyle ?? body.mesh_style);
    if (parsed === null) {
      res.status(400).json({ error: "Invalid mesh style" });
      return;
    }
    mesh_style = parsed;
  }
  let password_hash = game.password_hash;
  if (body.password) {
    password_hash = bcrypt.hashSync(String(body.password), 10);
  }

  try {
    getDb()
      .prepare(
        `UPDATE games SET name=?, slug=?, password_hash=?, theme_bg=?, theme_fg=?, theme_accent=?,
         theme_style=?, background_image=?, free_icon=?, free_label=?, active=?,
         mesh_colors=?, mesh_speed=?, mesh_style=?, updated_at=datetime('now') WHERE id=?`,
      )
      .run(
        name,
        slug,
        password_hash,
        theme_bg,
        theme_fg,
        theme_accent,
        theme_style,
        background_image,
        free_icon,
        free_label,
        active,
        mesh_colors,
        mesh_speed,
        mesh_style,
        id,
      );
    const updated = getDb().prepare("SELECT * FROM games WHERE id = ?").get(id) as GameRow;
    res.json({ game: adminGame(updated) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed";
    if (msg.includes("UNIQUE")) {
      res.status(409).json({ error: "Slug already exists" });
      return;
    }
    res.status(400).json({ error: msg });
  }
});

adminRouter.delete("/games/:id", (req, res) => {
  const id = Number(req.params.id);
  const result = getDb().prepare("DELETE FROM games WHERE id = ?").run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ ok: true });
});

adminRouter.get("/games/:id/phrases", (req, res) => {
  const id = Number(req.params.id);
  const game = getDb().prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!game) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const phrases = getDb()
    .prepare("SELECT * FROM phrases WHERE game_id = ? ORDER BY sort_order, id")
    .all(id) as PhraseRow[];
  res.json({ phrases });
});

adminRouter.post("/games/:id/phrases", (req, res) => {
  const id = Number(req.params.id);
  const game = getDb().prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!game) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const text = String(req.body?.text ?? "").trim();
  if (!text) {
    res.status(400).json({ error: "text required" });
    return;
  }
  const max = getDb()
    .prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM phrases WHERE game_id = ?")
    .get(id) as { m: number };
  const result = getDb()
    .prepare("INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)")
    .run(id, text, max.m + 1);
  const phrase = getDb().prepare("SELECT * FROM phrases WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json({ phrase });
});

adminRouter.put("/games/:id/phrases/bulk", (req, res) => {
  const id = Number(req.params.id);
  const game = getDb().prepare("SELECT id FROM games WHERE id = ?").get(id);
  if (!game) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  let lines: string[] = [];
  if (typeof req.body?.text === "string") {
    lines = req.body.text
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean);
  } else if (Array.isArray(req.body?.phrases)) {
    lines = req.body.phrases.map((p: unknown) => String(p).trim()).filter(Boolean);
  }

  if (lines.length < MIN_PHRASES) {
    res.status(400).json({
      error: `At least ${MIN_PHRASES} phrases required`,
      count: lines.length,
    });
    return;
  }

  const database = getDb();
  database.exec("BEGIN IMMEDIATE");
  try {
    database.prepare("DELETE FROM phrases WHERE game_id = ?").run(id);
    const insert = database.prepare(
      "INSERT INTO phrases (game_id, text, sort_order) VALUES (?, ?, ?)",
    );
    lines.forEach((text, i) => insert.run(id, text, i));
    database.exec("COMMIT");
  } catch (err) {
    database.exec("ROLLBACK");
    throw err;
  }

  const phrases = getDb()
    .prepare("SELECT * FROM phrases WHERE game_id = ? ORDER BY sort_order, id")
    .all(id);
  res.json({ phrases, count: phrases.length });
});

adminRouter.patch("/phrases/:id", (req, res) => {
  const id = Number(req.params.id);
  const phrase = getDb().prepare("SELECT * FROM phrases WHERE id = ?").get(id) as PhraseRow | undefined;
  if (!phrase) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const text = String(req.body?.text ?? "").trim();
  if (!text) {
    res.status(400).json({ error: "text required" });
    return;
  }
  getDb().prepare("UPDATE phrases SET text = ? WHERE id = ?").run(text, id);
  const updated = getDb().prepare("SELECT * FROM phrases WHERE id = ?").get(id);
  res.json({ phrase: updated });
});

adminRouter.delete("/phrases/:id", (req, res) => {
  const id = Number(req.params.id);
  const phrase = getDb().prepare("SELECT * FROM phrases WHERE id = ?").get(id) as PhraseRow | undefined;
  if (!phrase) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const count = (
    getDb().prepare("SELECT COUNT(*) AS c FROM phrases WHERE game_id = ?").get(phrase.game_id) as {
      c: number;
    }
  ).c;
  if (count <= MIN_PHRASES) {
    res.status(400).json({
      error: `Cannot delete below ${MIN_PHRASES} phrases`,
      count,
    });
    return;
  }
  getDb().prepare("DELETE FROM phrases WHERE id = ?").run(id);
  res.json({ ok: true });
});
