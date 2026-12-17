import { describe, expect, it } from "vitest";
import {
  CENTER_INDEX,
  emptyDaubs,
  findWins,
  generateCard,
  hasBingo,
} from "../src/lib/bingo.js";

describe("card generation", () => {
  it("builds a 5x5 with FREE center from 24+ phrases", () => {
    const phrases = Array.from({ length: 30 }, (_, i) => `P${i}`);
    const card = generateCard(phrases, "FREE", () => 0.5);
    expect(card).toHaveLength(25);
    expect(card[CENTER_INDEX]?.free).toBe(true);
    expect(card[CENTER_INDEX]?.phrase).toBe("FREE");
    expect(card.filter((c) => !c.free)).toHaveLength(24);
  });

  it("rejects fewer than 24 phrases", () => {
    expect(() => generateCard(Array.from({ length: 23 }, (_, i) => `P${i}`))).toThrow();
  });
});

describe("win detection", () => {
  it("detects rows, columns, and diagonals", () => {
    const row = emptyDaubs();
    for (let c = 0; c < 5; c++) row[0 * 5 + c] = true;
    expect(hasBingo(row)).toBe(true);
    expect(findWins(row).some((w) => w.type === "row" && w.index === 0)).toBe(true);

    const col = emptyDaubs();
    for (let r = 0; r < 5; r++) col[r * 5 + 2] = true;
    expect(findWins(col).some((w) => w.type === "col" && w.index === 2)).toBe(true);

    const diag = emptyDaubs();
    for (const i of [0, 6, 12, 18, 24]) diag[i] = true;
    expect(findWins(diag).some((w) => w.type === "diag" && w.index === 0)).toBe(true);

    const anti = emptyDaubs();
    for (const i of [4, 8, 12, 16, 20]) anti[i] = true;
    expect(findWins(anti).some((w) => w.type === "diag" && w.index === 1)).toBe(true);
  });

  it("does not win with only center free", () => {
    expect(hasBingo(emptyDaubs())).toBe(false);
  });
});
