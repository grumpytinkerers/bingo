import { Router } from "express";
import { getEnterSession } from "../lib/auth.js";
import { getDb, type GameRow } from "../lib/db.js";
import {
  announceWin,
  callPhrase,
  createRoom,
  getRoom,
  joinRoom,
  roomSnapshot,
  subscribe,
} from "../lib/rooms.js";

export const roomsRouter = Router();

function requireEnteredGame(req: import("express").Request, res: import("express").Response) {
  const session = getEnterSession(req);
  if (!session) {
    res.status(401).json({ error: "Enter a game first" });
    return null;
  }
  const game = getDb()
    .prepare("SELECT * FROM games WHERE id = ? AND active = 1")
    .get(session.gameId) as GameRow | undefined;
  if (!game) {
    res.status(401).json({ error: "Enter a game first" });
    return null;
  }
  return { session, game };
}

roomsRouter.post("/create", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const room = createRoom(ctx.game.id, ctx.game.slug);
  res.status(201).json({
    ...roomSnapshot(room),
    hostToken: room.hostToken,
  });
});

roomsRouter.post("/join", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const code = String(req.body?.code ?? "").toUpperCase().trim();
  const name = String(req.body?.name ?? "Player");
  const room = getRoom(code);
  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  if (room.gameId !== ctx.game.id) {
    res.status(403).json({ error: "Room belongs to another game" });
    return;
  }
  const joined = joinRoom(code, name);
  if (!joined) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  res.json({
    ...roomSnapshot(joined.room),
    player: joined.player,
  });
});

roomsRouter.post("/:code/call", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const room = getRoom(req.params.code!);
  if (!room || room.gameId !== ctx.game.id) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  const hostToken = String(req.body?.hostToken ?? "");
  const phrase = String(req.body?.phrase ?? "");
  if (!callPhrase(room, phrase, hostToken)) {
    res.status(403).json({ error: "Not authorized to call" });
    return;
  }
  res.json({ called: room.called });
});

roomsRouter.post("/:code/bingo", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const room = getRoom(req.params.code!);
  if (!room || room.gameId !== ctx.game.id) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  const playerId = String(req.body?.playerId ?? "");
  if (!announceWin(room, playerId)) {
    res.status(400).json({ error: "Unknown player" });
    return;
  }
  res.json({ ok: true });
});

roomsRouter.get("/:code", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const room = getRoom(req.params.code!);
  if (!room || room.gameId !== ctx.game.id) {
    res.status(404).json({ error: "Room not found" });
    return;
  }
  res.json(roomSnapshot(room));
});

roomsRouter.get("/:code/events", (req, res) => {
  const ctx = requireEnteredGame(req, res);
  if (!ctx) return;
  const room = getRoom(req.params.code!);
  if (!room || room.gameId !== ctx.game.id) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  res.write(`data: ${JSON.stringify({ type: "snapshot", ...roomSnapshot(room) })}\n\n`);
  subscribe(room, res);
});
