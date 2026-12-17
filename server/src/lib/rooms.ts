import { randomBytes } from "node:crypto";
import type { Response } from "express";

export type RoomPlayer = {
  id: string;
  name: string;
  bingo: boolean;
};

export type Room = {
  code: string;
  gameId: number;
  slug: string;
  hostToken: string;
  called: string[];
  players: Map<string, RoomPlayer>;
  clients: Set<Response>;
  createdAt: number;
};

const rooms = new Map<string, Room>();

function makeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = randomBytes(4);
  for (let i = 0; i < 4; i++) {
    code += alphabet[bytes[i]! % alphabet.length];
  }
  return code;
}

export function createRoom(gameId: number, slug: string): Room {
  let code = makeCode();
  while (rooms.has(code)) code = makeCode();
  const room: Room = {
    code,
    gameId,
    slug,
    hostToken: randomBytes(16).toString("hex"),
    called: [],
    players: new Map(),
    clients: new Set(),
    createdAt: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code.toUpperCase());
}

export function joinRoom(code: string, name: string): { room: Room; player: RoomPlayer } | null {
  const room = getRoom(code);
  if (!room) return null;
  const player: RoomPlayer = {
    id: randomBytes(8).toString("hex"),
    name: name.trim().slice(0, 32) || "Player",
    bingo: false,
  };
  room.players.set(player.id, player);
  broadcast(room, { type: "players", players: [...room.players.values()] });
  return { room, player };
}

export function callPhrase(room: Room, phrase: string, hostToken: string): boolean {
  if (room.hostToken !== hostToken) return false;
  const trimmed = phrase.trim();
  if (!trimmed) return false;
  if (!room.called.includes(trimmed)) {
    room.called.push(trimmed);
  }
  broadcast(room, { type: "called", called: room.called, phrase: trimmed });
  return true;
}

export function announceWin(room: Room, playerId: string): boolean {
  const player = room.players.get(playerId);
  if (!player) return false;
  player.bingo = true;
  broadcast(room, {
    type: "bingo",
    playerId: player.id,
    playerName: player.name,
    players: [...room.players.values()],
  });
  return true;
}

export function subscribe(room: Room, res: Response): void {
  room.clients.add(res);
  res.on("close", () => {
    room.clients.delete(res);
  });
}

export function broadcast(room: Room, event: object): void {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of room.clients) {
    client.write(data);
  }
}

export function roomSnapshot(room: Room) {
  return {
    code: room.code,
    slug: room.slug,
    called: room.called,
    players: [...room.players.values()],
  };
}

/** Test helper */
export function _resetRooms(): void {
  rooms.clear();
}
