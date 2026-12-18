import { useState } from "react";
import { DoorOpen } from "lucide-react";
import { BingoBoard } from "@/components/BingoBoard";
import { MeshGradientBackground } from "@/components/MeshGradientBackground";
import { PlayTogether, type RoomSession } from "@/components/PlayTogether";
import { Button } from "@/components/ui/button";
import { themeMode } from "@/lib/theme-mode";
import type { EnterResponse } from "@/types";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type Props = {
  data: EnterResponse;
  onLeave: () => void;
  initialRoom?: RoomSession | null;
};

export function GamePage({ data, onLeave, initialRoom = null }: Props) {
  const { game, phrases } = data;
  const [called, setCalled] = useState<string[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(initialRoom?.playerId ?? null);
  const [roomCode, setRoomCode] = useState<string | null>(initialRoom?.code ?? null);
  const [roomWin, setRoomWin] = useState<string | null>(null);

  const mode = themeMode(game.theme.style);
  const isApple = mode === "apple";
  const isGlow = mode === "glow";
  const isShine = mode === "shine";
  const isTactical = mode === "tactical";
  const bgImage = (game.theme.backgroundImage || "").trim();
  const meshColors = (game.theme.meshColors || []).map((c) => c.trim()).filter(Boolean);
  const showMesh = !bgImage && meshColors.length >= 2;

  async function leave() {
    await fetch("/api/leave", { method: "POST", credentials: "include" });
    onLeave();
  }

  const style = {
    ["--bg" as string]: game.theme.bg,
    ["--fg" as string]: game.theme.fg,
    ["--accent" as string]: game.theme.accent,
    ["--accent-fg" as string]: "#05070c",
    ["--panel" as string]: isApple
      ? "color-mix(in srgb, #05070c 68%, transparent)"
      : "color-mix(in srgb, #0c121c 72%, transparent)",
    ["--muted" as string]: isApple
      ? "color-mix(in srgb, #0f1420 78%, transparent)"
      : "color-mix(in srgb, #141c28 78%, transparent)",
    ["--muted-fg" as string]: isApple ? "#94a3b8" : "#9aa7b8",
    ["--border" as string]: isApple
      ? "rgba(148,163,184,0.22)"
      : isShine
        ? "rgba(203,213,225,0.24)"
        : isGlow
          ? "rgba(248,250,252,0.16)"
          : "rgba(232,238,245,0.14)",
    ["--lightbar-red" as string]: "#ef4444",
    ["--lightbar-blue" as string]: "#3b82f6",
    color: game.theme.fg,
    height: "100dvh",
  } as CSSProperties;

  return (
    <div
      style={style}
      className={cn(
        "relative isolate flex h-dvh flex-col overflow-hidden",
        isTactical ? "font-tactical" : "font-apple",
      )}
    >
      {showMesh && (
        <MeshGradientBackground
          colors={meshColors}
          speed={game.theme.meshSpeed ?? 1}
          meshStyle={game.theme.meshStyle || "mesh"}
        />
      )}
      {bgImage ? (
        <>
          <div
            className="pointer-events-none fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${bgImage})` }}
            aria-hidden
          />
          <div
            className="pointer-events-none fixed inset-0 z-[1]"
            style={{
              background: `
                radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.55) 100%),
                linear-gradient(180deg, rgba(7,11,18,0.55) 0%, rgba(7,11,18,0.35) 40%, rgba(7,11,18,0.7) 100%)
              `,
            }}
            aria-hidden
          />
        </>
      ) : showMesh ? (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 56%, rgba(0,0,0,0.42) 100%)",
          }}
          aria-hidden
        />
      ) : (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          style={{
            background: `radial-gradient(ellipse at top, #0a1018 0%, ${game.theme.bg} 60%)`,
          }}
          aria-hidden
        />
      )}

      {(isGlow || isShine || isApple) && showMesh && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[1] h-24 bg-gradient-to-b from-black/55 to-transparent"
          aria-hidden
        />
      )}

      {isTactical && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-20 flex h-1"
          aria-hidden
        >
          <span className="h-full flex-1 bg-[var(--lightbar-red)]/80" />
          <span className="h-full flex-1 bg-[var(--lightbar-blue)]/80" />
          <span className="h-full flex-1 bg-[var(--lightbar-red)]/80" />
          <span className="h-full flex-1 bg-[var(--lightbar-blue)]/80" />
        </div>
      )}

      <BingoBoard
        game={game}
        phrases={phrases}
        called={called}
        toolbarExtra={
          <>
            <PlayTogether
              phrases={phrases}
              called={called}
              setCalled={setCalled}
              playerId={playerId}
              setPlayerId={setPlayerId}
              roomWin={roomWin}
              setRoomWin={setRoomWin}
              roomCode={roomCode}
              onRoomReady={setRoomCode}
              initialSession={initialRoom}
            />
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={leave}
              className="max-sm:portrait:min-h-10 max-sm:portrait:flex-1 max-sm:portrait:px-2"
            >
              <DoorOpen className="size-3.5" />
              Switch Game
            </Button>
          </>
        }
        onBingo={async () => {
          if (!playerId || !roomCode) return;
          await fetch(`/api/rooms/${roomCode}/bingo`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ playerId }),
          });
        }}
      />
    </div>
  );
}
