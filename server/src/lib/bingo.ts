/** Pure bingo helpers: card generation and win detection. */

export type Cell = {
  phrase: string;
  free: boolean;
};

export type WinLine = {
  type: "row" | "col" | "diag";
  index: number;
  cells: number[];
};

const SIZE = 5;
const CENTER = 12;

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Build a 5x5 card from at least 24 phrases; center is FREE. */
export function generateCard(
  phrases: string[],
  freeLabel = "FREE",
  rng: () => number = Math.random,
): Cell[] {
  if (phrases.length < 24) {
    throw new Error("Need at least 24 phrases to build a card");
  }
  const picked = shuffle(phrases, rng).slice(0, 24);
  const cells: Cell[] = [];
  let pi = 0;
  for (let i = 0; i < 25; i++) {
    if (i === CENTER) {
      cells.push({ phrase: freeLabel, free: true });
    } else {
      cells.push({ phrase: picked[pi++]!, free: false });
    }
  }
  return cells;
}

export function emptyDaubs(): boolean[] {
  const d = Array.from({ length: 25 }, () => false);
  d[CENTER] = true;
  return d;
}

export function findWins(daubs: boolean[]): WinLine[] {
  if (daubs.length !== 25) return [];
  const wins: WinLine[] = [];

  for (let r = 0; r < SIZE; r++) {
    const cells = Array.from({ length: SIZE }, (_, c) => r * SIZE + c);
    if (cells.every((i) => daubs[i])) {
      wins.push({ type: "row", index: r, cells });
    }
  }

  for (let c = 0; c < SIZE; c++) {
    const cells = Array.from({ length: SIZE }, (_, r) => r * SIZE + c);
    if (cells.every((i) => daubs[i])) {
      wins.push({ type: "col", index: c, cells });
    }
  }

  const main = [0, 6, 12, 18, 24];
  if (main.every((i) => daubs[i])) {
    wins.push({ type: "diag", index: 0, cells: main });
  }

  const anti = [4, 8, 12, 16, 20];
  if (anti.every((i) => daubs[i])) {
    wins.push({ type: "diag", index: 1, cells: anti });
  }

  return wins;
}

export function hasBingo(daubs: boolean[]): boolean {
  return findWins(daubs).length > 0;
}

export const BINGO_LETTERS = ["B", "I", "N", "G", "O"] as const;
export const CENTER_INDEX = CENTER;
