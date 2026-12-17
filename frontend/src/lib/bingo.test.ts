import { describe, expect, it } from "vitest";
import { CENTER_INDEX, emptyDaubs, findWins, generateCard, hasBingo } from "./bingo";

describe("frontend bingo helpers", () => {
  it("generates 5x5 with free center", () => {
    const phrases = Array.from({ length: 40 }, (_, i) => `Phrase ${i}`);
    const card = generateCard(phrases, "FREE");
    expect(card).toHaveLength(25);
    expect(card[CENTER_INDEX]?.free).toBe(true);
  });

  it("detects bingo lines", () => {
    const daubs = emptyDaubs();
    expect(hasBingo(daubs)).toBe(false);
    for (let i = 0; i < 5; i++) daubs[10 + i] = true;
    expect(findWins(daubs).some((w) => w.type === "row")).toBe(true);
  });
});
