import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  GAME_BOARD_AREA,
  GAME_BOARD_FRAME,
  GAME_BOARD_SHELL,
  GAME_TOP_BAR,
} from "@/components/BingoBoard";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("viewport-fit game layout", () => {
  it("exports compact h-dvh board layout classes", () => {
    expect(GAME_BOARD_SHELL).toContain("h-full");
    expect(GAME_BOARD_SHELL).toContain("flex-1");
    expect(GAME_BOARD_SHELL).toContain("overflow-hidden");
    expect(GAME_TOP_BAR).toContain("shrink-0");
    expect(GAME_TOP_BAR).toContain("flex-nowrap");
    expect(GAME_BOARD_AREA).toContain("flex-1");
    expect(GAME_BOARD_AREA).toContain("min-h-0");
    expect(GAME_BOARD_AREA).toContain("items-center");
    expect(GAME_BOARD_AREA).toContain("justify-center");
    expect(GAME_BOARD_FRAME).toContain("grid-rows-[auto_repeat(5,minmax(0,1fr))]");
    expect(GAME_BOARD_FRAME).toContain("bingo-board-frame");
  });

  it("GamePage uses h-dvh flex column with no page scroll", () => {
    const src = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");
    expect(src).toMatch(/h-dvh/);
    expect(src).toMatch(/overflow-hidden/);
    expect(src).toMatch(/flex-col/);
    expect(src).not.toMatch(/min-h-dvh/);
  });

  it("CSS sizes the board to most of the viewport with fluid cell type", () => {
    const css = readFileSync(join(root, "index.css"), "utf8");
    expect(css).toMatch(/\.bingo-board-frame\s*\{/);
    expect(css).toMatch(/min\(94vw,\s*calc\(\(100dvh - 5\.5rem\) \* 1\.15\)\)/);
    expect(css).toMatch(/\.bingo-cell\s*\{[\s\S]*container-type:\s*size/);
    expect(css).toMatch(/\.bingo-cell-text\s*\{[\s\S]*clamp\(/);
  });

  it("centers FREE label over the icon in contrasting theme background color", () => {
    const board = readFileSync(join(root, "components/BingoBoard.tsx"), "utf8");
    const css = readFileSync(join(root, "index.css"), "utf8");
    const gamePage = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");

    expect(board).toMatch(/bingo-free-mark/);
    expect(board).toMatch(/bingo-free-label/);
    expect(board).toMatch(/bingo-free-icon/);
    expect(board).toMatch(/Sparkles className="bingo-free-lucide"/);
    expect(gamePage).toMatch(/\["--bg" as string\]:\s*game\.theme\.bg/);

    expect(css).toMatch(
      /\.bingo-free-mark\s*\{[\s\S]*width:\s*min\(86%,\s*86cqmin\)/,
    );
    expect(css).toMatch(
      /\.bingo-free-label\s*\{[\s\S]*position:\s*absolute[\s\S]*color:\s*var\(--bg\)/,
    );
    expect(css).toMatch(
      /\.bingo-free-icon\s*\{[\s\S]*background-color:\s*currentColor/,
    );
  });
});
