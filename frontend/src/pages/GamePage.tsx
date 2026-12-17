import { useState } from "react";
import { LogOut } from "lucide-react";
import { BingoBoard } from "@/components/BingoBoard";
import { RoomPanel } from "@/components/RoomPanel";
import { Button } from "@/components/ui/button";
import type { EnterResponse } from "@/types";
import type { CSSProperties } from "react";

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

  async function leave() {
    await fetch("/api/leave", { method: "POST", credentials: "include" });
    onLeave();
  }

  const style = {
    ["--bg" as string]: game.theme.bg,
    ["--fg" as string]: game.theme.fg,
    ["--accent" as string]: game.theme.accent,
    ["--accent-fg" as string]: game.theme.style === "apple" ? "#ffffff" : "#0b0f14",
    ["--panel" as string]:
      game.theme.style === "apple" ? "#ffffff" : "color-mix(in srgb, #121820 90%, white 4%)",
    ["--muted" as string]:
      game.theme.style === "apple" ? "#e8e8ed" : "color-mix(in srgb, #1a2330 100%, white 2%)",
    ["--muted-fg" as string]: game.theme.style === "apple" ? "#6e6e73" : "#9aa7b8",
    ["--border" as string]:
      game.theme.style === "apple" ? "rgba(0,0,0,0.08)" : "rgba(232,238,245,0.12)",
    background:
      game.theme.style === "apple"
        ? `radial-gradient(ellipse at top, #ffffff 0%, ${game.theme.bg} 70%)`
        : `radial-gradient(ellipse at top, #1a2330 0%, ${game.theme.bg} 60%)`,
    color: game.theme.fg,
    minHeight: "100dvh",
  } as CSSProperties;

  return (
    <div style={style} className={game.theme.style === "apple" ? "font-apple" : "font-tactical"}>
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-3 py-3 sm:px-4">
        <span className="text-xs uppercase tracking-[0.2em] opacity-60">Bingo</span>
        <Button variant="ghost" size="sm" type="button" onClick={leave}>
          <LogOut />
          Leave
        </Button>
      </header>

      <BingoBoard
        game={game}
        phrases={phrases}
        called={called}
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

      <RoomPanel
        phrases={phrases}
        called={called}
        setCalled={setCalled}
        playerId={playerId}
        setPlayerId={setPlayerId}
        roomWin={roomWin}
        setRoomWin={setRoomWin}
        onRoomReady={setRoomCode}
      />
    </div>
  );
}
