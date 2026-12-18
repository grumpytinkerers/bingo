import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, RefreshCw, RotateCcw, Sparkles, Trophy } from "lucide-react";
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
import { GAME_TAGLINES, themeMode } from "@/lib/theme-mode";
import type { GamePublic } from "@/types";
import { cn } from "@/lib/utils";

/** Layout contract: viewport-fit game board (asserted by layout.test.ts). */
export const GAME_BOARD_SHELL =
  "relative z-10 mx-auto flex h-full min-h-0 w-full max-w-none flex-1 flex-col overflow-hidden px-2 pt-1.5 sm:px-3 sm:pt-2";
/** Compact single row on sm+/landscape; two-row toolbar on narrow portrait. */
export const GAME_TOP_BAR =
  "flex shrink-0 flex-row flex-nowrap items-center justify-between gap-1.5 sm:gap-2 max-sm:portrait:flex-col max-sm:portrait:flex-wrap max-sm:portrait:items-stretch max-sm:portrait:gap-2";
export const GAME_TOP_BAR_TITLE =
  "min-w-0 truncate text-base tracking-tight sm:text-xl md:text-2xl max-sm:portrait:w-full max-sm:portrait:text-center max-sm:portrait:text-lg";
export const GAME_TOP_BAR_ACTIONS =
  "flex shrink-0 flex-nowrap items-center justify-end gap-1 sm:gap-1.5 max-sm:portrait:w-full max-sm:portrait:justify-evenly max-sm:portrait:gap-1.5";
export const GAME_BOARD_AREA =
  "flex min-h-0 flex-1 items-center justify-center";
export const GAME_BOARD_FRAME =
  "bingo-board-frame relative grid grid-cols-5 grid-rows-[auto_repeat(5,minmax(0,1fr))] gap-1 sm:gap-1.5";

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

  const mode = themeMode(game.theme.style);
  const isApple = mode === "apple";
  const isGlow = mode === "glow";
  const isShine = mode === "shine";
  const isTactical = mode === "tactical";
  const freeIcon = (game.theme.freeIcon || "").trim();
  const tagline = GAME_TAGLINES[game.slug] || "";
  const daubClass =
    mode === "glow"
      ? "daub-glow"
      : mode === "shine"
        ? "daub-shine"
        : mode === "apple"
          ? "daub-apple"
          : "daub-tactical";
  const idleCell = isApple
    ? "border-[#94a3b8]/25 bg-[color-mix(in_srgb,#05070c_62%,transparent)] backdrop-blur-md"
    : isGlow
      ? "border-white/15 bg-[color-mix(in_srgb,#05070c_58%,transparent)] backdrop-blur-md"
      : isShine
        ? "border-[#cbd5e1]/30 bg-[color-mix(in_srgb,#050814_62%,transparent)] backdrop-blur-md"
        : "border-[var(--border)] bg-[color-mix(in_srgb,#121a26_70%,transparent)] backdrop-blur-sm";

  return (
    <div className={GAME_BOARD_SHELL}>
      <div className={GAME_TOP_BAR}>
        <div className="min-w-0 max-sm:portrait:w-full">
          <h1
            className={cn(
              GAME_TOP_BAR_TITLE,
              isTactical ? "font-black uppercase tracking-[0.14em]" : "font-semibold tracking-tight",
              (isGlow || isShine || isApple) && "drop-shadow-[0_1px_10px_rgba(0,0,0,0.75)]",
            )}
          >
            {game.name}
          </h1>
          {tagline ? (
            <p className="truncate text-[0.62rem] font-medium uppercase leading-none tracking-[0.2em] text-[var(--muted-fg)] max-sm:portrait:text-center">
              {tagline}
            </p>
          ) : null}
        </div>
        <div className={GAME_TOP_BAR_ACTIONS}>
          <Button
            variant="outline"
            size="sm"
            onClick={reset}
            type="button"
            className="max-sm:portrait:min-h-10 max-sm:portrait:flex-1 max-sm:portrait:px-2"
          >
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
          <Button
            size="sm"
            onClick={newCard}
            type="button"
            className="max-sm:portrait:min-h-10 max-sm:portrait:flex-1 max-sm:portrait:px-2"
          >
            <RefreshCw className="size-3.5" />
            New Card
          </Button>
          {toolbarExtra}
        </div>
      </div>

      <div className={GAME_BOARD_AREA}>
        <div
          className={cn(
            GAME_BOARD_FRAME,
            isApple
              ? "rounded-2xl border border-[#94a3b8]/20 bg-[color-mix(in_srgb,#05070c_50%,transparent)] p-1 shadow-[0_8px_40px_rgba(5,7,12,0.5)] backdrop-blur-md sm:p-1.5"
              : isGlow
                ? "rounded-2xl border border-white/15 bg-[color-mix(in_srgb,#05070c_46%,transparent)] p-1 shadow-[0_8px_40px_rgba(5,7,13,0.45)] backdrop-blur-md sm:p-1.5"
                : isShine
                  ? "rounded-2xl border border-[#cbd5e1]/25 bg-[color-mix(in_srgb,#050814_50%,transparent)] p-1 shadow-[0_8px_40px_rgba(5,8,20,0.55)] backdrop-blur-md sm:p-1.5"
                  : "rounded-lg border border-[var(--border)] bg-[color-mix(in_srgb,#0c121c_55%,transparent)] p-1 shadow-[0_8px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:p-1.5",
          )}
        >
          {wins.length > 0 && (
            <div
              className="pointer-events-none absolute inset-x-0 top-1 z-20 flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--accent)] animate-banner"
              role="status"
            >
              <Trophy className="size-4 drop-shadow" />
              <span className="rounded bg-black/45 px-2 py-0.5 backdrop-blur-sm">
                BINGO
              </span>
            </div>
          )}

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
                "bingo-letter flex min-h-0 items-center justify-center font-bold",
                isTactical ? "uppercase tracking-[0.22em]" : "tracking-wide",
                isTactical && li % 2 === 0 && "text-[var(--lightbar-red)]",
                isTactical && li % 2 === 1 && "text-[var(--lightbar-blue)]",
              )}
              style={
                isApple
                  ? { color: "var(--accent)" }
                  : isGlow
                    ? { color: li % 2 === 0 ? "#f5b942" : "#60a5fa" }
                    : isShine
                      ? { color: li % 2 === 0 ? "#e8f2fc" : "#6596CE" }
                      : undefined
              }
            >
              {letter}
            </div>
          ))}

          {cells.map((cell, i) => {
            const daubed = daubs[i];
            const winning = winCells.has(i);
            const selected = daubed && !cell.free;
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggle(i)}
                disabled={cell.free || called.length > 0}
                className={cn(
                  "bingo-cell relative min-h-0 overflow-hidden rounded-md border p-[clamp(0.2rem,1.5cqi,0.5rem)] text-center leading-tight sm:rounded-lg",
                  cell.free && "font-bold",
                  selected ? cn("daubed", daubClass) : idleCell,
                  cell.free && idleCell,
                  winning && "daub-win",
                )}
                aria-pressed={daubed}
                aria-label={cell.free ? cell.phrase : undefined}
              >
                {cell.free ? (
                  <span className="bingo-free relative z-10 flex h-full w-full items-center justify-center">
                    <span className="bingo-free-mark">
                      {freeIcon ? (
                        <span
                          className="bingo-free-icon"
                          style={{
                            maskImage: `url(${freeIcon})`,
                            WebkitMaskImage: `url(${freeIcon})`,
                          }}
                          aria-hidden
                        />
                      ) : (
                        <Sparkles className="bingo-free-lucide" aria-hidden />
                      )}
                      <span className="bingo-free-label">{cell.phrase}</span>
                    </span>
                  </span>
                ) : (
                  <span className="bingo-cell-text relative z-10 font-medium">
                    {cell.phrase}
                  </span>
                )}
                {selected && (
                  <Check
                    className="bingo-daub-check pointer-events-none absolute top-[clamp(0.1rem,2.5cqi,0.35rem)] right-[clamp(0.1rem,2.5cqi,0.35rem)] z-20 size-[clamp(0.55rem,14cqi,0.9rem)] text-[var(--accent)] drop-shadow-sm"
                    strokeWidth={2.75}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
