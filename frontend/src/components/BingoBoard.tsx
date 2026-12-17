import { useEffect, useMemo, useState, type ReactNode } from "react";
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
  toolbarExtra?: ReactNode;
};

export function BingoBoard({
  game,
  phrases,
  called = [],
  onBingo,
  toolbarExtra,
}: Props) {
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
  const isTactical = !isApple;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-2 pb-3 pt-2 sm:px-4 sm:pb-4 sm:pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 sm:mb-3">
        <h1
          className={cn(
            "min-w-0 truncate text-xl tracking-tight sm:text-3xl",
            isApple ? "font-semibold" : "font-black uppercase tracking-[0.14em]",
          )}
        >
          {game.name}
        </h1>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={reset} type="button">
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
          <Button size="sm" onClick={newCard} type="button">
            <RefreshCw className="size-3.5" />
            New Card
          </Button>
          {toolbarExtra}
        </div>
      </div>

      {wins.length > 0 && (
        <div
          className="mb-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--accent)] animate-banner sm:mb-3"
          role="status"
        >
          <Trophy className="size-4" />
          <span>BINGO</span>
        </div>
      )}

      <div
        className={cn(
          "relative grid flex-1 grid-cols-5 gap-1 sm:gap-2",
          isApple
            ? "rounded-2xl bg-white/70 p-2 shadow-sm backdrop-blur-sm"
            : "rounded-lg border border-[var(--border)] bg-[color-mix(in_srgb,#0c121c_55%,transparent)] p-1.5 shadow-[0_8px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-2",
        )}
      >
        {isTactical && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-[var(--lightbar-red)] via-transparent to-[var(--lightbar-blue)] opacity-70"
            aria-hidden
          />
        )}
        {BINGO_LETTERS.map((letter, li) => (
          <div
            key={letter}
            className={cn(
              "flex h-9 items-center justify-center text-xl font-bold sm:h-12 sm:text-3xl md:h-14 md:text-4xl",
              isApple ? "tracking-wide" : "uppercase tracking-[0.22em]",
              isTactical && li % 2 === 0 && "text-[var(--lightbar-red)]",
              isTactical && li % 2 === 1 && "text-[var(--lightbar-blue)]",
            )}
            style={isApple ? { color: "var(--accent)" } : undefined}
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
                "relative aspect-square overflow-hidden rounded-md border p-1 text-center text-[0.62rem] leading-tight transition sm:rounded-lg sm:p-2 sm:text-xs md:text-sm lg:text-base",
                cell.free && "font-bold",
                daubed
                  ? "daubed border-[var(--accent)]/50"
                  : isApple
                    ? "bg-[var(--panel)]"
                    : "bg-[color-mix(in_srgb,#121a26_70%,transparent)] backdrop-blur-sm",
                winning && "ring-2 ring-[var(--accent)]",
                isApple ? "border-black/10" : "border-[var(--border)]",
              )}
              aria-pressed={daubed}
            >
              <span className="relative z-10 line-clamp-4 font-medium">{cell.phrase}</span>
              {daubed && !cell.free && (
                <span
                  className={cn(
                    "pointer-events-none absolute inset-[14%] rounded-full opacity-85",
                    isTactical && "daub-tactical",
                  )}
                  style={{
                    background: isTactical
                      ? "radial-gradient(circle, color-mix(in srgb, var(--accent) 70%, transparent) 0%, color-mix(in srgb, var(--lightbar-blue) 35%, transparent) 100%)"
                      : "color-mix(in srgb, var(--accent) 55%, transparent)",
                  }}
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
