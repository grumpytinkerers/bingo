import { useEffect, useState, type FormEvent } from "react";
import { Megaphone, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Player = { id: string; name: string; bingo: boolean };

type Props = {
  phrases: string[];
  called: string[];
  setCalled: (called: string[]) => void;
  playerId?: string | null;
  setPlayerId: (id: string | null) => void;
  roomWin: string | null;
  setRoomWin: (name: string | null) => void;
  onRoomReady: (code: string | null) => void;
  compact?: boolean;
};

export function RoomPanel({
  phrases,
  called,
  setCalled,
  playerId,
  setPlayerId,
  roomWin,
  setRoomWin,
  onRoomReady,
  compact = false,
}: Props) {
  const [activeCode, setActiveCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [name, setName] = useState("");
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState("");
  const [callPhrase, setCallPhrase] = useState("");

  useEffect(() => {
    if (!activeCode) return;
    const es = new EventSource(`/api/rooms/${activeCode}/events`, { withCredentials: true });
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === "snapshot" || data.called) {
          if (data.called) setCalled(data.called);
          if (data.players) setPlayers(data.players);
        }
        if (data.type === "called") {
          setCalled(data.called);
        }
        if (data.type === "players") {
          setPlayers(data.players);
        }
        if (data.type === "bingo") {
          setRoomWin(data.playerName);
          if (data.players) setPlayers(data.players);
        }
      } catch {
        /* ignore */
      }
    };
    return () => es.close();
  }, [activeCode, setCalled, setRoomWin]);

  async function createRoom() {
    setError("");
    const res = await fetch("/api/rooms/create", {
      method: "POST",
      credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not create room");
      return;
    }
    setActiveCode(data.code);
    onRoomReady(data.code);
    setHostToken(data.hostToken);
    setCalled(data.called || []);
    setPlayers(data.players || []);
  }

  async function joinRoom(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/rooms/join", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: joinCode, name }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not join");
      return;
    }
    setActiveCode(data.code);
    onRoomReady(data.code);
    setHostToken(null);
    setPlayerId(data.player.id);
    setCalled(data.called || []);
    setPlayers(data.players || []);
  }

  async function call() {
    if (!hostToken || !callPhrase || !activeCode) return;
    const res = await fetch(`/api/rooms/${activeCode}/call`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hostToken, phrase: callPhrase }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Call failed");
      return;
    }
    setCalled(data.called);
    setCallPhrase("");
  }

  return (
    <aside
      className={cn(
        "w-full",
        compact ? "px-3 py-3 sm:px-4 sm:py-4" : "mx-auto max-w-3xl border-t border-[var(--border)] px-3 py-4 sm:px-4",
      )}
    >
      <div className="mb-3 flex items-center gap-2">
        <Users className="size-4 opacity-70" />
        <h2 className="font-semibold">Rooms</h2>
      </div>

      {!activeCode && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Button type="button" size="sm" onClick={createRoom}>
            Create room
          </Button>
          <form onSubmit={joinRoom} className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Label htmlFor="room-code">Room code</Label>
              <Input
                id="room-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={4}
                placeholder="ABCD"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="player-name">Name</Label>
              <Input
                id="player-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Join
            </Button>
          </form>
        </div>
      )}

      {activeCode && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Room <span className="font-mono font-bold tracking-widest">{activeCode}</span>
            {hostToken ? " (host)" : playerId ? " (joined)" : ""}
          </p>
          {roomWin && (
            <p className="rounded-md border border-[var(--accent)] bg-[var(--accent)]/10 px-3 py-2 text-sm font-medium">
              {roomWin} got BINGO
            </p>
          )}
          {hostToken && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label htmlFor="call">Call a phrase</Label>
                <Input
                  id="call"
                  list="phrase-list"
                  value={callPhrase}
                  onChange={(e) => setCallPhrase(e.target.value)}
                />
                <datalist id="phrase-list">
                  {phrases.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <Button type="button" size="sm" onClick={call}>
                <Megaphone className="size-3.5" />
                Call
              </Button>
            </div>
          )}
          {called.length > 0 && (
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide opacity-60">Called</p>
              <ul className="flex max-h-28 flex-wrap gap-2 overflow-auto text-sm">
                {called.map((p) => (
                  <li key={p} className="rounded-md bg-[var(--muted)] px-2 py-1">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {players.length > 0 && (
            <ul className="text-sm opacity-80">
              {players.map((p) => (
                <li key={p.id}>
                  {p.name}
                  {p.bingo ? " — BINGO" : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 text-sm text-red-500" role="alert">
          {error}
        </p>
      )}
    </aside>
  );
}
