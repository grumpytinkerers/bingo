import type { Cell } from "./bingo";
import { emptyDaubs } from "./bingo";

export type StoredCard = {
  cells: Cell[];
  daubs: boolean[];
};

function key(slug: string) {
  return `bingo:card:${slug}`;
}

export function loadCard(slug: string): StoredCard | null {
  try {
    const raw = localStorage.getItem(key(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredCard;
    if (!parsed.cells?.length || parsed.cells.length !== 25) return null;
    if (!parsed.daubs || parsed.daubs.length !== 25) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCard(slug: string, card: StoredCard): void {
  localStorage.setItem(key(slug), JSON.stringify(card));
}

export function resetDaubs(slug: string, cells: Cell[]): StoredCard {
  const card = { cells, daubs: emptyDaubs() };
  saveCard(slug, card);
  return card;
}
