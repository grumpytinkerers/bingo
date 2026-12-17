import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  GAME_BOARD_AREA,
  GAME_BOARD_FRAME,
  GAME_BOARD_SHELL,
  GAME_TOP_BAR,
  GAME_TOP_BAR_ACTIONS,
  GAME_TOP_BAR_TITLE,
} from "@/components/BingoBoard";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("viewport-fit game layout", () => {
  it("exports compact h-dvh board layout classes", () => {
    expect(GAME_BOARD_SHELL).toContain("h-full");
    expect(GAME_BOARD_SHELL).toContain("flex-1");
    expect(GAME_BOARD_SHELL).toContain("overflow-hidden");
    expect(GAME_TOP_BAR).toContain("shrink-0");
    expect(GAME_TOP_BAR).toContain("flex-row");
    expect(GAME_TOP_BAR).toContain("max-sm:portrait:flex-col");
    expect(GAME_TOP_BAR_TITLE).toContain("max-sm:portrait:text-center");
    expect(GAME_TOP_BAR_ACTIONS).toContain("max-sm:portrait:justify-evenly");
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
    expect(css).toMatch(/--toolbar-offset:\s*5\.5rem/);
    expect(css).toMatch(
      /min\(94vw,\s*calc\(\(100dvh - var\(--toolbar-offset\)\) \* 1\.15\)\)/,
    );
    expect(css).toMatch(
      /@media\s*\(max-width:\s*639px\)\s*and\s*\(orientation:\s*portrait\)/,
    );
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

  it("uses a crisp full-tile daubed state with Check indicator, not an oval blob", () => {
    const board = readFileSync(join(root, "components/BingoBoard.tsx"), "utf8");
    const css = readFileSync(join(root, "index.css"), "utf8");

    expect(board).toMatch(/Check/);
    expect(board).toMatch(/bingo-daub-check/);
    expect(board).toMatch(/daub-tactical/);
    expect(board).toMatch(/daub-apple/);
    expect(board).toMatch(/daub-win/);
    expect(board).not.toMatch(/rounded-full/);
    expect(board).not.toMatch(/radial-gradient\(circle/);
    expect(board).not.toMatch(/inset-\[14%\]/);

    expect(css).toMatch(/\.bingo-cell\.daubed\s*\{/);
    expect(css).toMatch(/border-width:\s*1\.75px/);
    expect(css).toMatch(/\.bingo-cell\.daub-tactical\s*\{/);
    expect(css).toMatch(/linear-gradient\(/);
    expect(css).toMatch(/\.bingo-cell\.daub-apple\s*\{/);
    expect(css).toMatch(/\.bingo-cell\.daub-win\s*\{/);
    expect(css).not.toMatch(/\.daub-tactical\s*\{[\s\S]*rounded-full/);
  });
});
