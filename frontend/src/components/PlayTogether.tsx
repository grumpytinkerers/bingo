import { useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Link2, LogOut, Share2, Users } from "lucide-react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Player = { id: string; name: string; bingo: boolean };

export type RoomSession = {
  code: string;
  hostToken: string | null;
  playerId: string | null;
};

type Props = {
  phrases: string[];
  called: string[];
  setCalled: (called: string[]) => void;
  playerId: string | null;
  setPlayerId: (id: string | null) => void;
  roomWin: string | null;
  setRoomWin: (name: string | null) => void;
  roomCode: string | null;
  onRoomReady: (code: string | null) => void;
  /** Seed from /r/:code enter-link (already joined). */
  initialSession?: RoomSession | null;
};

function shareUrlFor(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/r/${code}`;
}

export function PlayTogether({
  phrases,
  called,
  setCalled,
  playerId,
  setPlayerId,
  roomWin,
  setRoomWin,
  roomCode,
  onRoomReady,
  initialSession = null,
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeCode, setActiveCode] = useState(initialSession?.code || roomCode || "");
  const [joinCode, setJoinCode] = useState("");
  const [name, setName] = useState("");
  const [hostToken, setHostToken] = useState<string | null>(initialSession?.hostToken ?? null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState("");
  const [callPhrase, setCallPhrase] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialSession?.code) {
      setActiveCode(initialSession.code);
      setHostToken(initialSession.hostToken);
      if (initialSession.playerId) setPlayerId(initialSession.playerId);
      onRoomReady(initialSession.code);
    }
  }, [initialSession, onRoomReady, setPlayerId]);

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
    setBusy(true);
    try {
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
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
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
    } finally {
      setBusy(false);
    }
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

  function leaveRoom() {
    setActiveCode("");
    setHostToken(null);
    setPlayerId(null);
    setPlayers([]);
    setRoomWin(null);
    onRoomReady(null);
    setCalled([]);
    setError("");
  }

  async function shareLink() {
    if (!activeCode) return;
    const url = shareUrlFor(activeCode);
    setError("");
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "GRMPY BINGO", url, text: `Join room ${activeCode}` });
        return;
      }
    } catch {
      /* fall through to copy */
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy link");
    }
  }

  const inRoom = Boolean(activeCode);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          type="button"
          aria-expanded={open}
          className="relative max-sm:portrait:min-h-10 max-sm:portrait:flex-1 max-sm:portrait:px-2"
        >
          <Users className="size-3.5" />
          Play Together
          {inRoom && (
            <span
              className="ml-0.5 inline-flex items-center gap-1"
              aria-label={`In room ${activeCode}`}
            >
              <span className="size-1.5 rounded-full bg-[var(--accent)]" />
              <span className="hidden font-mono text-[10px] tracking-wider sm:inline">
                {activeCode}
              </span>
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[min(70dvh,28rem)] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto"
        side="bottom"
      >
        <div className="mb-3 flex items-center gap-2">
          <Users className="size-4 opacity-70" />
          <h2 className="text-sm font-semibold">Play Together</h2>
        </div>

        {!inRoom && (
          <div className="flex flex-col gap-3">
            <Button type="button" size="sm" onClick={createRoom} disabled={busy}>
              Create room
            </Button>
            <form onSubmit={joinRoom} className="flex flex-col gap-2">
              <div>
                <Label htmlFor="play-room-code">Room code</Label>
                <Input
                  id="play-room-code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  placeholder="ABCD"
                  autoComplete="off"
                />
              </div>
              <div>
                <Label htmlFor="play-player-name">Name</Label>
                <Input
                  id="play-player-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="nickname"
                />
              </div>
              <Button type="submit" size="sm" variant="outline" disabled={busy}>
                Join
              </Button>
            </form>
          </div>
        )}

        {inRoom && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">
              Room{" "}
              <span className="font-mono font-bold tracking-widest">{activeCode}</span>
              {hostToken ? " (host)" : playerId ? " (joined)" : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={shareLink}>
                {copied ? (
                  <>
                    <Check className="size-3.5" />
                    Copied
                  </>
                ) : typeof navigator !== "undefined" && "share" in navigator ? (
                  <>
                    <Share2 className="size-3.5" />
                    Share link
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    Copy link
                  </>
                )}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={leaveRoom}>
                <LogOut className="size-3.5" />
                Leave room
              </Button>
            </div>
            <p className="break-all font-mono text-[11px] opacity-50">
              <Link2 className="mr-1 inline size-3 opacity-70" />
              {shareUrlFor(activeCode)}
            </p>
            {roomWin && (
              <p className="rounded-md border border-[var(--accent)] bg-[var(--accent)]/10 px-3 py-2 text-sm font-medium">
                {roomWin} got BINGO
              </p>
            )}
            {hostToken && (
              <div className="flex flex-col gap-2">
                <div>
                  <Label htmlFor="play-call">Call a phrase</Label>
                  <Input
                    id="play-call"
                    list="play-phrase-list"
                    value={callPhrase}
                    onChange={(e) => setCallPhrase(e.target.value)}
                  />
                  <datalist id="play-phrase-list">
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
                <ul className="flex max-h-24 flex-wrap gap-2 overflow-auto text-sm">
                  {called.map((p) => (
                    <li key={p} className="rounded-md bg-[var(--muted)] px-2 py-1">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {players.length > 0 && (
              <ul className={cn("text-sm opacity-80")}>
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
      </PopoverContent>
    </Popover>
  );
}
