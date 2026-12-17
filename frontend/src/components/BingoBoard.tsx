import { useEffect, useMemo, useState } from "react";
import { RefreshCw, RotateCcw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BINGO_LETTERS,
  emptyDaubs,
  findWins,
  generateCard,
  type Cell,
  type WinLine,
} from "@/lib/bingo";
import { loadCard, saveCard } from "@/lib/storage";
import type { GamePublic } from "@/types";
import { cn } from "@/lib/utils";

type Props = {
  game: GamePublic;
  phrases: string[];
  called?: string[];
  onBingo?: () => void;
};

export function BingoBoard({ game, phrases, called = [], onBingo }: Props) {
  const [cells, setCells] = useState<Cell[]>([]);
  const [daubs, setDaubs] = useState<boolean[]>(emptyDaubs());
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    const stored = loadCard(game.slug);
    if (stored) {
      setCells(stored.cells);
      setDaubs(stored.daubs);
      return;
    }
    const next = generateCard(phrases, game.freeLabel);
    const d = emptyDaubs();
    setCells(next);
    setDaubs(d);
    saveCard(game.slug, { cells: next, daubs: d });
  }, [game.slug, game.freeLabel, phrases]);

  useEffect(() => {
    if (!called.length || !cells.length) return;
    setDaubs((prev) => {
      const next = [...prev];
      let changed = false;
      cells.forEach((cell, i) => {
        if (cell.free) return;
        if (called.includes(cell.phrase) && !next[i]) {
          next[i] = true;
          changed = true;
        }
      });
      if (changed) saveCard(game.slug, { cells, daubs: next });
      return changed ? next : prev;
    });
  }, [called, cells, game.slug]);

  const wins: WinLine[] = useMemo(() => findWins(daubs), [daubs]);
  const winCells = useMemo(() => new Set(wins.flatMap((w) => w.cells)), [wins]);

  useEffect(() => {
    if (wins.length > 0 && !celebrated) {
      setCelebrated(true);
      onBingo?.();
    }
    if (wins.length === 0) setCelebrated(false);
  }, [wins, celebrated, onBingo]);

  function toggle(i: number) {
    if (cells[i]?.free) return;
    if (called.length > 0) return;
    setDaubs((prev) => {
      const next = [...prev];
      next[i] = !next[i];
      saveCard(game.slug, { cells, daubs: next });
      return next;
    });
  }

  function newCard() {
    const next = generateCard(phrases, game.freeLabel);
    const d = emptyDaubs();
    setCells(next);
    setDaubs(d);
    setCelebrated(false);
    saveCard(game.slug, { cells: next, daubs: d });
  }

  function reset() {
    const d = emptyDaubs();
    setDaubs(d);
    setCelebrated(false);
    saveCard(game.slug, { cells, daubs: d });
  }

  const isApple = game.theme.style === "apple";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-3 py-4 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className={cn(
              "text-2xl tracking-tight sm:text-3xl",
              isApple ? "font-semibold" : "font-black uppercase tracking-[0.12em]",
            )}
          >
            {game.name}
          </h1>
          <p className="text-sm opacity-70">
            {called.length > 0 ? "Synced room — squares daub when called" : "Solo card"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={reset} type="button">
            <RotateCcw />
            Reset
          </Button>
          <Button onClick={newCard} type="button">
            <RefreshCw />
            New Card
          </Button>
        </div>
      </div>

      {wins.length > 0 && (
        <div
          className="flex items-center justify-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--accent)]/15 px-4 py-3 text-center font-semibold animate-banner"
          role="status"
        >
          <Trophy className="size-5 text-[var(--accent)]" />
          <span>BINGO — you completed a line</span>
        </div>
      )}

      <div
        className={cn(
          "grid grid-cols-5 gap-1 sm:gap-2",
          isApple ? "rounded-2xl bg-white/60 p-2 shadow-sm" : "rounded-md border border-[var(--border)] p-2",
        )}
      >
        {BINGO_LETTERS.map((letter) => (
          <div
            key={letter}
            className={cn(
              "flex h-10 items-center justify-center text-xl font-bold sm:h-12 sm:text-2xl",
              isApple ? "tracking-wide" : "uppercase tracking-[0.2em]",
            )}
            style={{ color: "var(--accent)" }}
          >
            {letter}
          </div>
        ))}
        {cells.map((cell, i) => {
          const daubed = daubs[i];
          const winning = winCells.has(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              disabled={cell.free || called.length > 0}
              className={cn(
                "relative aspect-square overflow-hidden rounded-md border p-1 text-center text-[0.65rem] leading-tight transition sm:rounded-lg sm:p-2 sm:text-xs md:text-sm",
                cell.free && "font-bold",
                daubed ? "daubed" : "bg-[var(--panel)]",
                winning && "ring-2 ring-[var(--accent)]",
                isApple ? "border-black/10" : "border-[var(--border)]",
              )}
              aria-pressed={daubed}
            >
              <span className="relative z-10 line-clamp-4">{cell.phrase}</span>
              {daubed && !cell.free && (
                <span
                  className="pointer-events-none absolute inset-[18%] rounded-full opacity-80"
                  style={{ background: "color-mix(in srgb, var(--accent) 55%, transparent)" }}
                  aria-hidden
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
