import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { GamePage } from "@/pages/GamePage";
import { LiquidGlassShell } from "@/components/LiquidGlassShell";
import { Button } from "@/components/ui/button";
import type { EnterResponse } from "@/types";
import type { RoomSession } from "@/components/PlayTogether";

type JoinOk = EnterResponse & {
  room: { code: string };
  player: { id: string; name: string };
};

export function RoomLinkPage() {
  const { code: rawCode } = useParams<{ code: string }>();
  const code = (rawCode || "").toUpperCase().trim();
  const [data, setData] = useState<EnterResponse | null>(null);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!code) {
        setError("Room not found");
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/rooms/enter-link", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, name: "Player" }),
        });
        const json = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(json.error || "Room not found");
          return;
        }
        const ok = json as JoinOk;
        if (!cancelled) {
          setData({ game: ok.game, phrases: ok.phrases });
          setSession({
            code: ok.room.code,
            hostToken: null,
            playerId: ok.player.id,
          });
        }
      } catch {
        if (!cancelled) setError("Room not found");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-[#000000] text-white">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (error || !data || !session) {
    return (
      <LiquidGlassShell>
        <div className="liquid-glass-card w-full px-6 py-8 text-center">
          <h1 className="mb-2 text-xl font-semibold tracking-tight text-white">
            Room not found
          </h1>
          <p className="mb-6 text-sm text-white/60">
            This room code is invalid or the room has expired.
          </p>
          <Button asChild variant="outline" className="border-white/20 text-white">
            <Link to="/">Back to home</Link>
          </Button>
        </div>
      </LiquidGlassShell>
    );
  }

  return (
    <GamePage
      data={data}
      initialRoom={session}
      onLeave={() => {
        setData(null);
        setSession(null);
        window.location.assign("/");
      }}
    />
  );
}
