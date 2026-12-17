import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import { getMeta, setMeta } from "./db.js";

const COOKIE_NAME = "bingo_admin";
const ENTER_COOKIE = "bingo_enter";

export type EnterPayload = {
  gameId: number;
  slug: string;
  exp: number;
};

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 8) {
    if (process.env.NODE_ENV === "test") return "test-session-secret-value";
    throw new Error("SESSION_SECRET must be set (min 8 chars)");
  }
  return s;
}

function cookieSecure(): boolean {
  return process.env.COOKIE_SECURE !== "false";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function encode(obj: object): string {
  const body = Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

function decode<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function setAdminSession(res: Response): void {
  const token = encode({ role: "admin", exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAdminSession(res: Response): void {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const payload = decode<{ role: string; exp: number }>(req.cookies?.[COOKIE_NAME]);
  if (!payload || payload.role !== "admin" || payload.exp < Date.now()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function isAdminAuthenticated(req: Request): boolean {
  const payload = decode<{ role: string; exp: number }>(req.cookies?.[COOKIE_NAME]);
  return Boolean(payload && payload.role === "admin" && payload.exp >= Date.now());
}

export function setEnterSession(res: Response, gameId: number, slug: string): void {
  const token = encode({ gameId, slug, exp: Date.now() + 24 * 60 * 60 * 1000 } satisfies EnterPayload);
  res.cookie(ENTER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(),
    path: "/",
    maxAge: 24 * 60 * 60 * 1000,
  });
}

export function getEnterSession(req: Request): EnterPayload | null {
  const payload = decode<EnterPayload>(req.cookies?.[ENTER_COOKIE]);
  if (!payload || payload.exp < Date.now()) return null;
  return payload;
}

export function clearEnterSession(res: Response): void {
  res.clearCookie(ENTER_COOKIE, { path: "/" });
}

export function adminPasswordConfigured(): boolean {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) return true;
  return getMeta("admin_password_hash") !== null;
}

export function needsAdminSetup(): boolean {
  if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) return false;
  return getMeta("admin_password_hash") === null;
}

export function verifyAdminPassword(password: string): boolean {
  const env = process.env.ADMIN_PASSWORD;
  if (env && env.length > 0) {
    const a = Buffer.from(password);
    const b = Buffer.from(env);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }
  const hash = getMeta("admin_password_hash");
  if (!hash) return false;
  return bcrypt.compareSync(password, hash);
}

export function setupAdminPassword(password: string): void {
  if (!password || password.length < 8) {
    throw new Error("Admin password must be at least 8 characters");
  }
  setMeta("admin_password_hash", bcrypt.hashSync(password, 10));
}
