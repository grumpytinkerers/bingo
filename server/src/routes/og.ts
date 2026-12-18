import { Router } from "express";
import { getDb, type GameRow } from "../lib/db.js";
import { getRoom } from "../lib/rooms.js";
import { renderRoomOgPng } from "../lib/og-image.js";

export const ogRouter = Router();

/** GET /api/og/room/:code.png — dynamic 1200x630 PNG for room share previews. */
ogRouter.get("/room/:code.png", async (req, res) => {
  const code = String(req.params.code || "")
    .replace(/\.png$/i, "")
    .toUpperCase()
    .trim();

  let title = "Bingo";
  let accent = "#14b8a6";
  const room = getRoom(code);
  if (room) {
    const game = getDb()
      .prepare("SELECT * FROM games WHERE id = ? AND active = 1")
      .get(room.gameId) as GameRow | undefined;
    if (game) {
      title = game.name;
      accent = game.theme_accent || accent;
    }
  }

  try {
    const png = await renderRoomOgPng({ title, code: code || "----", accent });
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.status(200).send(png);
  } catch {
    res.status(500).json({ error: "Could not render OG image" });
  }
});
