import { Router } from "express";
import bcrypt from "bcryptjs";
import { getDb, publicGame, type GameRow } from "../lib/db.js";
import { getEnterSession, setEnterSession, clearEnterSession } from "../lib/auth.js";

export const enterRouter = Router();

enterRouter.post("/enter", (req, res) => {
  const password = String(req.body?.password ?? "");
  if (!password) {
    res.status(400).json({ error: "Password required" });
    return;
  }

  const games = getDb()
    .prepare("SELECT * FROM games WHERE active = 1")
    .all() as GameRow[];

  // Constant-ish: check all active games; never reveal which existed.
  let match: GameRow | null = null;
  for (const game of games) {
    if (bcrypt.compareSync(password, game.password_hash)) {
      match = game;
      break;
    }
  }

  if (!match) {
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  setEnterSession(res, match.id, match.slug);
  const phrases = getDb()
    .prepare("SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id")
    .all(match.id) as { text: string }[];

  res.json({
    game: publicGame(match),
    phrases: phrases.map((p) => p.text),
  });
});

enterRouter.get("/session", (req, res) => {
  const session = getEnterSession(req);
  if (!session) {
    res.status(401).json({ error: "No session" });
    return;
  }
  const game = getDb()
    .prepare("SELECT * FROM games WHERE id = ? AND active = 1")
    .get(session.gameId) as GameRow | undefined;
  if (!game || game.slug !== session.slug) {
    clearEnterSession(res);
    res.status(401).json({ error: "No session" });
    return;
  }
  const phrases = getDb()
    .prepare("SELECT text FROM phrases WHERE game_id = ? ORDER BY sort_order, id")
    .all(game.id) as { text: string }[];
  res.json({
    game: publicGame(game),
    phrases: phrases.map((p) => p.text),
  });
});

enterRouter.post("/leave", (_req, res) => {
  clearEnterSession(res);
  res.json({ ok: true });
});
