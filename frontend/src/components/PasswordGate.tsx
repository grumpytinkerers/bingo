import { useState, type FormEvent } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <div className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,#1a2330_0%,#0b0f14_55%)] px-4">
      <form
        onSubmit={onSubmit}
        autoComplete="off"
        data-form-type="other"
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121820]/90 p-8 shadow-2xl backdrop-blur"
      >
        <div className="mb-6 flex flex-col gap-2 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#c9a227]/15 text-[#c9a227]">
            <KeyRound className="size-6" />
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight text-[#e8eef5]">
            GRMPY BINGO
          </h1>
          <p className="text-sm text-[#9aa7b8]">Enter the game code to open your board.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="game-code" className="text-[#e8eef5]">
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
            className="game-code-input border-white/15 bg-[#0b0f14] text-[#e8eef5]"
          />
        </div>
        {error && (
          <p className="mt-3 text-sm text-red-400" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" className="mt-6 w-full" disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : null}
          Enter
        </Button>
      </form>
    </div>
  );
}
