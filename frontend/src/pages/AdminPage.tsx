import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { LiquidGlassShell } from "@/components/LiquidGlassShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type GameAdmin = {
  id: number;
  name: string;
  slug: string;
  theme: {
    bg: string;
    fg: string;
    accent: string;
    style: string;
    backgroundImage?: string;
    freeIcon?: string;
    meshColors?: string[];
    meshSpeed?: number;
    meshStyle?: string;
  };
  freeLabel: string;
  active: boolean;
  phraseCount: number;
};

type Phrase = { id: number; game_id: number; text: string; sort_order: number };

export function AdminPage() {
  const [status, setStatus] = useState<{ authenticated: boolean; needsSetup: boolean } | null>(
    null,
  );
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [games, setGames] = useState<GameAdmin[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [bulk, setBulk] = useState("");
  const [newPhrase, setNewPhrase] = useState("");
  const [draft, setDraft] = useState({
    name: "",
    slug: "",
    password: "",
    themeBg: "#0b0f14",
    themeFg: "#e8eef5",
    themeAccent: "#c9a227",
    themeStyle: "custom",
    backgroundImage: "",
    freeIcon: "",
    freeLabel: "FREE",
    meshColors: "",
    meshSpeed: "1",
    meshStyle: "",
  });
  const [editBg, setEditBg] = useState("");
  const [editFreeIcon, setEditFreeIcon] = useState("");
  const [editMesh, setEditMesh] = useState({ colors: "", speed: "1", style: "" });

  const refreshStatus = useCallback(async () => {
    const res = await fetch("/api/admin/status", { credentials: "include" });
    setStatus(await res.json());
  }, []);

  const loadGames = useCallback(async () => {
    const res = await fetch("/api/admin/games", { credentials: "include" });
    if (!res.ok) return;
    const data = await res.json();
    setGames(data.games);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (status?.authenticated) void loadGames();
  }, [status?.authenticated, loadGames]);

  function meshFields(game?: GameAdmin) {
    return {
      colors: (game?.theme.meshColors || []).join(", "),
      speed: String(game?.theme.meshSpeed ?? 1),
      style: game?.theme.meshStyle || "",
    };
  }

  async function loadPhrases(
    id: number,
    backgroundImage?: string,
    freeIcon?: string,
    mesh?: { colors: string; speed: string; style: string },
  ) {
    setSelected(id);
    const game = games.find((g) => g.id === id);
    setEditBg(
      backgroundImage !== undefined
        ? backgroundImage
        : game?.theme.backgroundImage || "",
    );
    setEditFreeIcon(
      freeIcon !== undefined ? freeIcon : game?.theme.freeIcon || "",
    );
    setEditMesh(mesh ?? meshFields(game));
    const res = await fetch(`/api/admin/games/${id}/phrases`, { credentials: "include" });
    const data = await res.json();
    setPhrases(data.phrases || []);
    setBulk((data.phrases || []).map((p: Phrase) => p.text).join("\n"));
  }

  async function authSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const path = status?.needsSetup ? "/api/admin/setup" : "/api/admin/login";
    const res = await fetch(path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    setPassword("");
    await refreshStatus();
  }

  async function createGame(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admin/games", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Create failed");
      return;
    }
    await loadGames();
    await loadPhrases(
      data.game.id,
      data.game.theme?.backgroundImage || "",
      data.game.theme?.freeIcon || "",
      {
        colors: (data.game.theme?.meshColors || []).join(", "),
        speed: String(data.game.theme?.meshSpeed ?? 1),
        style: data.game.theme?.meshStyle || "",
      },
    );
  }

  async function saveGame(game: GameAdmin, patch: Record<string, unknown>) {
    const res = await fetch(`/api/admin/games/${game.id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Update failed");
      return;
    }
    await loadGames();
  }

  async function deleteGame(id: number) {
    if (!confirm("Delete this game and its phrases?")) return;
    await fetch(`/api/admin/games/${id}`, { method: "DELETE", credentials: "include" });
    if (selected === id) {
      setSelected(null);
      setPhrases([]);
    }
    await loadGames();
  }

  async function addPhrase() {
    if (!selected || !newPhrase.trim()) return;
    const res = await fetch(`/api/admin/games/${selected}/phrases`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: newPhrase }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Add failed");
      return;
    }
    setNewPhrase("");
    await loadPhrases(selected);
    await loadGames();
  }

  async function saveBulk() {
    if (!selected) return;
    const res = await fetch(`/api/admin/games/${selected}/phrases/bulk`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: bulk }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Bulk save failed");
      return;
    }
    setPhrases(data.phrases);
    await loadGames();
  }

  async function deletePhrase(id: number) {
    if (!selected) return;
    const res = await fetch(`/api/admin/phrases/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Delete failed");
      return;
    }
    await loadPhrases(selected);
    await loadGames();
  }

  if (!status) {
    return (
      <div className="flex h-dvh items-center justify-center overflow-hidden bg-[#000000] text-white">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (!status.authenticated) {
    return (
      <LiquidGlassShell>
        <form onSubmit={authSubmit} className="liquid-glass-card w-full text-white">
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-white">Admin</h1>
          <p className="mb-5 text-sm text-white/55">
            {status.needsSetup
              ? "Set an admin password (min 8 characters)."
              : "Sign in with the admin password."}
          </p>
          <Label htmlFor="admin-pass" className="text-white/90">
            Password
          </Label>
          <Input
            id="admin-pass"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="liquid-glass-input mt-1 border-white/[0.10] bg-white/[0.06] text-white focus:border-white/30 focus:bg-white/[0.09] focus-visible:ring-0"
            required
          />
          {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
          <Button
            type="submit"
            className="liquid-glass-cta mt-5 w-full bg-white text-zinc-950 hover:bg-zinc-100 focus-visible:ring-white/40"
          >
            {status.needsSetup ? "Create admin" : "Sign in"}
          </Button>
          <Link
            to="/"
            className="mt-5 block text-center text-sm text-white/40 transition-colors hover:text-white/70"
          >
            Back to Bingo
          </Link>
        </form>
      </LiquidGlassShell>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0b0f14] text-[#e8eef5]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <h1 className="text-xl font-bold">Admin</h1>
        <div className="flex gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={async () => {
              await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
              await refreshStatus();
            }}
          >
            Sign out
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/">Home</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-8 px-4 pb-16 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <h2 className="font-semibold">Games</h2>
          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {games.map((g) => (
              <li
                key={g.id}
                className={`rounded-lg border border-white/10 p-3 ${selected === g.id ? "ring-1 ring-[#c9a227]" : ""}`}
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() =>
                    void loadPhrases(
                      g.id,
                      g.theme.backgroundImage || "",
                      g.theme.freeIcon || "",
                      meshFields(g),
                    )
                  }
                >
                  <div className="font-medium">{g.name}</div>
                  <div className="text-xs opacity-60">
                    /{g.slug} · {g.phraseCount} phrases · {g.active ? "active" : "inactive"}
                  </div>
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={g.active}
                      onCheckedChange={(active) => void saveGame(g, { active })}
                    />
                    <span className="text-xs">Active</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      const name = prompt("Name", g.name);
                      if (name) void saveGame(g, { name });
                    }}
                  >
                    Rename
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => {
                      const password = prompt("New game password (leave empty to skip)");
                      if (password) void saveGame(g, { password });
                    }}
                  >
                    Password
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    type="button"
                    onClick={() => void deleteGame(g.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          <form onSubmit={createGame} className="rounded-lg border border-white/10 p-4">
            <h3 className="mb-3 font-medium">New game</h3>
            <div className="grid gap-2">
              <Input
                placeholder="Name"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                required
              />
              <Input
                placeholder="slug"
                value={draft.slug}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                required
              />
              <Input
                placeholder="Password"
                type="password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                required
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="color"
                  value={draft.themeBg}
                  onChange={(e) => setDraft({ ...draft, themeBg: e.target.value })}
                  title="Background"
                />
                <Input
                  type="color"
                  value={draft.themeFg}
                  onChange={(e) => setDraft({ ...draft, themeFg: e.target.value })}
                  title="Foreground"
                />
                <Input
                  type="color"
                  value={draft.themeAccent}
                  onChange={(e) => setDraft({ ...draft, themeAccent: e.target.value })}
                  title="Accent"
                />
              </div>
              <Input
                placeholder="Theme style"
                value={draft.themeStyle}
                onChange={(e) => setDraft({ ...draft, themeStyle: e.target.value })}
              />
              <Input
                placeholder="Background image URL (optional)"
                value={draft.backgroundImage}
                onChange={(e) => setDraft({ ...draft, backgroundImage: e.target.value })}
              />
              <Input
                placeholder="FREE icon URL (optional SVG)"
                value={draft.freeIcon}
                onChange={(e) => setDraft({ ...draft, freeIcon: e.target.value })}
              />
              <Input
                placeholder="Mesh colors, comma-separated hex"
                value={draft.meshColors}
                onChange={(e) => setDraft({ ...draft, meshColors: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  placeholder="Mesh speed"
                  value={draft.meshSpeed}
                  onChange={(e) => setDraft({ ...draft, meshSpeed: e.target.value })}
                />
                <Input
                  placeholder="Mesh style"
                  value={draft.meshStyle}
                  onChange={(e) => setDraft({ ...draft, meshStyle: e.target.value })}
                />
              </div>
              <Input
                placeholder="Free label"
                value={draft.freeLabel}
                onChange={(e) => setDraft({ ...draft, freeLabel: e.target.value })}
              />
              <Button type="submit">
                <Plus />
                Create
              </Button>
            </div>
          </form>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="font-semibold">Phrases {selected ? `(game #${selected})` : ""}</h2>
          {!selected && <p className="text-sm opacity-60">Select a game to edit phrases.</p>}
          {selected && (
            <>
              <div className="rounded-lg border border-white/10 p-3">
                <Label htmlFor="bg-image">Background image</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    id="bg-image"
                    value={editBg}
                    onChange={(e) => setEditBg(e.target.value)}
                    placeholder="/backgrounds/example.jpg"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const g = games.find((x) => x.id === selected);
                      if (g) void saveGame(g, { backgroundImage: editBg });
                    }}
                  >
                    <Save />
                    Save
                  </Button>
                </div>
                <Label htmlFor="mesh-colors" className="mt-3 block">
                  Mesh colors
                </Label>
                <Input
                  id="mesh-colors"
                  className="mt-1"
                  value={editMesh.colors}
                  onChange={(e) => setEditMesh({ ...editMesh, colors: e.target.value })}
                  placeholder="#040712, #1d4ed8, #dc2626, #0b132b"
                />
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="mesh-speed">Mesh speed</Label>
                    <Input
                      id="mesh-speed"
                      className="mt-1"
                      value={editMesh.speed}
                      onChange={(e) => setEditMesh({ ...editMesh, speed: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="mesh-style">Mesh style</Label>
                    <Input
                      id="mesh-style"
                      className="mt-1"
                      value={editMesh.style}
                      onChange={(e) => setEditMesh({ ...editMesh, style: e.target.value })}
                      placeholder="pulse, glass, shine, subtle"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2"
                  onClick={() => {
                    const g = games.find((x) => x.id === selected);
                    if (!g) return;
                    const meshColors = editMesh.colors
                      .split(/[\s,]+/)
                      .map((c) => c.trim())
                      .filter(Boolean);
                    void saveGame(g, {
                      meshColors,
                      meshSpeed: Number(editMesh.speed),
                      meshStyle: editMesh.style,
                    });
                  }}
                >
                  <Save />
                  Save mesh
                </Button>
                <Label htmlFor="free-icon" className="mt-3 block">
                  FREE icon (monochrome SVG)
                </Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    id="free-icon"
                    value={editFreeIcon}
                    onChange={(e) => setEditFreeIcon(e.target.value)}
                    placeholder="/icons/police-badge.svg"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const g = games.find((x) => x.id === selected);
                      if (g) void saveGame(g, { freeIcon: editFreeIcon });
                    }}
                  >
                    <Save />
                    Save
                  </Button>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  value={newPhrase}
                  onChange={(e) => setNewPhrase(e.target.value)}
                  placeholder="Add one phrase"
                />
                <Button type="button" onClick={() => void addPhrase()}>
                  <Plus />
                  Add
                </Button>
              </div>
              <ul className="max-h-64 overflow-auto rounded-lg border border-white/10">
                {phrases.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 border-b border-white/5 px-3 py-2 text-sm"
                  >
                    <span>{p.text}</span>
                    <Button size="sm" variant="ghost" type="button" onClick={() => void deletePhrase(p.id)}>
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              <div>
                <Label htmlFor="bulk">Bulk paste (one phrase per line, min 24)</Label>
                <Textarea
                  id="bulk"
                  className="mt-1"
                  value={bulk}
                  onChange={(e) => setBulk(e.target.value)}
                />
                <Button type="button" className="mt-2" onClick={() => void saveBulk()}>
                  <Save />
                  Replace all
                </Button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
