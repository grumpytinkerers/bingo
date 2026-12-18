import { useState } from "react";
import { DoorOpen, Users } from "lucide-react";
import { BingoBoard } from "@/components/BingoBoard";
import { MeshGradientBackground } from "@/components/MeshGradientBackground";
import { RoomPanel } from "@/components/RoomPanel";
import { Button } from "@/components/ui/button";
import { themeMode } from "@/lib/theme-mode";
import type { EnterResponse } from "@/types";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type Props = {
  data: EnterResponse;
  onLeave: () => void;
};

export function GamePage({ data, onLeave }: Props) {
  const { game, phrases } = data;
  const [called, setCalled] = useState<string[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomWin, setRoomWin] = useState<string | null>(null);
  const [roomsOpen, setRoomsOpen] = useState(false);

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
    ["--accent-fg" as string]: isApple ? "#ffffff" : "#0b0f14",
    ["--panel" as string]: isApple
      ? "#ffffff"
      : "color-mix(in srgb, #0c121c 72%, transparent)",
    ["--muted" as string]: isApple
      ? "#e8e8ed"
      : "color-mix(in srgb, #141c28 78%, transparent)",
    ["--muted-fg" as string]: isApple ? "#6e6e73" : "#9aa7b8",
    ["--border" as string]: isApple
      ? "rgba(0,0,0,0.08)"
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
            background: isApple
              ? "radial-gradient(ellipse at center, transparent 62%, rgba(245,245,247,0.4) 100%)"
              : "radial-gradient(ellipse at center, transparent 56%, rgba(0,0,0,0.28) 100%)",
          }}
          aria-hidden
        />
      ) : (
        <div
          className="pointer-events-none fixed inset-0 z-[1]"
          style={{
            background: isApple
              ? `radial-gradient(ellipse at top, #ffffff 0%, ${game.theme.bg} 70%)`
              : `radial-gradient(ellipse at top, #1a2330 0%, ${game.theme.bg} 60%)`,
          }}
          aria-hidden
        />
      )}

      {(isGlow || isShine) && showMesh && (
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
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setRoomsOpen((o) => !o)}
              aria-expanded={roomsOpen}
              className="max-sm:portrait:min-h-10 max-sm:portrait:flex-1 max-sm:portrait:px-2"
            >
              <Users className="size-3.5" />
              Rooms
            </Button>
            <Button
              variant="ghost"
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

      {roomsOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            aria-label="Close rooms"
            onClick={() => setRoomsOpen(false)}
          />
          <div className="relative z-10 mx-3 mb-3 w-full max-w-lg overflow-hidden rounded-xl border border-[var(--border)] bg-[color-mix(in_srgb,#0c121c_92%,transparent)] shadow-2xl backdrop-blur-md sm:mb-0">
            <RoomPanel
              phrases={phrases}
              called={called}
              setCalled={setCalled}
              playerId={playerId}
              setPlayerId={setPlayerId}
              roomWin={roomWin}
              setRoomWin={setRoomWin}
              onRoomReady={setRoomCode}
              compact
            />
          </div>
        </div>
      )}
    </div>
  );
}
