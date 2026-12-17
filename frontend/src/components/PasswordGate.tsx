import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LiquidGlassShell } from "@/components/LiquidGlassShell";
import type { EnterResponse } from "@/types";

type Props = {
  onEntered: (data: EnterResponse) => void;
};

export function PasswordGate({ onEntered }: Props) {
  const [gameCode, setGameCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/enter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: gameCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid game code");
        return;
      }
      onEntered(data as EnterResponse);
    } catch {
      setError("Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  return (
    <LiquidGlassShell>
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        data-form-type="other"
        className="liquid-glass-card w-full"
      >
        <div className="mb-6 flex flex-col gap-2 text-center">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-white">
            GRMPY BINGO
          </h1>
          <p className="text-sm text-white/55">Enter the game code to open your board.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="game-code" className="text-white/90">
            Game code
          </Label>
          <Input
            id="game-code"
            name="game-code"
            type="text"
            placeholder="Enter game code"
            aria-label="Enter game code"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            data-1p-ignore="true"
            data-lpignore="true"
            data-bwignore="true"
            data-protonpass-ignore="true"
            data-form-type="other"
            value={gameCode}
            onChange={(e) => setGameCode(e.target.value)}
            required
            className="game-code-input liquid-glass-input border-white/[0.10] bg-white/[0.06] text-white focus:border-white/30 focus:bg-white/[0.09] focus-visible:ring-0"
          />
        </div>
        {error && (
          <p className="mt-3 text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
        <Button
          type="submit"
          className="liquid-glass-cta mt-6 w-full bg-white text-zinc-950 hover:bg-zinc-100 focus-visible:ring-white/40"
          disabled={loading}
        >
          {loading ? <Loader2 className="animate-spin" /> : null}
          Enter
        </Button>
        <Link
          to="/admin"
          className="mt-5 block text-center text-sm text-white/40 transition-colors hover:text-white/70"
        >
          Admin
        </Link>
      </form>
    </LiquidGlassShell>
  );
}
