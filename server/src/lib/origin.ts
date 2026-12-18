import type { Request } from "express";

/** Absolute origin for OG/share URLs: X-Forwarded-Proto + Host, else req.protocol + host. */
export function absoluteOrigin(req: Request): string {
  const forwarded = req.get("x-forwarded-proto");
  const proto = (forwarded ? forwarded.split(",")[0]!.trim() : req.protocol || "http").replace(
    /:$/,
    "",
  );
  const host = req.get("host") || "localhost";
  return `${proto}://${host}`;
}
