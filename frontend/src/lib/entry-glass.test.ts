import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ENTRY_MESH_COLORS,
  ENTRY_MESH_SPEED,
  ENTRY_MESH_STYLE,
} from "@/lib/mesh-gradient";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("liquid-glass entry and admin auth", () => {
  it("PasswordGate keeps game-code password-manager suppression attributes", () => {
    const src = readFileSync(join(root, "components/PasswordGate.tsx"), "utf8");
    expect(src).toMatch(/id="game-code"/);
    expect(src).toMatch(/name="game-code"/);
    expect(src).toMatch(/type="text"/);
    expect(src).toMatch(/autoComplete="off"/);
    expect(src).toMatch(/data-1p-ignore="true"/);
    expect(src).toMatch(/data-lpignore="true"/);
    expect(src).toMatch(/data-bwignore="true"/);
    expect(src).toMatch(/data-protonpass-ignore="true"/);
    expect(src).toMatch(/data-form-type="other"/);
    expect(src).toMatch(/Game code/);
    expect(src).toMatch(/Enter game code/);
    expect(src).toMatch(/GRMPY BINGO/);
    expect(src).not.toMatch(/type="password"/);
  });

  it("PasswordGate and Admin login use shared liquid-glass shell over WebGL mesh", () => {
    const gate = readFileSync(join(root, "components/PasswordGate.tsx"), "utf8");
    const admin = readFileSync(join(root, "pages/AdminPage.tsx"), "utf8");
    const shell = readFileSync(join(root, "components/LiquidGlassShell.tsx"), "utf8");
    const mesh = readFileSync(join(root, "components/MeshGradientBackground.tsx"), "utf8");
    const css = readFileSync(join(root, "index.css"), "utf8");

    expect(gate).toMatch(/LiquidGlassShell/);
    expect(gate).toMatch(/liquid-glass-card/);
    expect(gate).toMatch(/liquid-glass-input/);
    expect(gate).toMatch(/liquid-glass-cta/);
    expect(gate).not.toMatch(/to="\/admin"/);
    expect(gate).not.toMatch(/>\s*Admin\s*</);

    expect(admin).toMatch(/LiquidGlassShell/);
    expect(admin).toMatch(/liquid-glass-card/);
    expect(admin).toMatch(/type="password"/);

    expect(shell).toMatch(/MeshGradientBackground/);
    expect(shell).toMatch(/ENTRY_MESH_COLORS/);
    expect(shell).toMatch(/ENTRY_MESH_SPEED/);
    expect(shell).toMatch(/ENTRY_MESH_STYLE/);
    expect(shell).toMatch(/h-dvh/);
    expect(shell).toMatch(/overflow-hidden/);
    expect(shell).toMatch(/relative z-10/);
    expect(shell).not.toMatch(/bg-\[#000000\]/);
    expect(shell).not.toMatch(/bg-black/);
    expect(shell).not.toMatch(/bg-zinc-950/);
    expect(shell).not.toMatch(/AnimatedGlassBackground/);
    expect(shell).not.toMatch(/feGaussianBlur/);

    expect(mesh).toMatch(/fixed inset-0 z-0/);
    expect(mesh).toMatch(/pointer-events-none/);
    expect(mesh).toMatch(/h-full w-full/);
    expect(mesh).not.toMatch(/-z-20/);

    expect(ENTRY_MESH_COLORS).toEqual(["#14b8a6", "#ec4899", "#8b5cf6", "#f97316"]);
    expect(ENTRY_MESH_STYLE).toBe("darkCanvas");
    expect(ENTRY_MESH_SPEED).toBeGreaterThan(0);

    expect(css).toMatch(/\.liquid-glass-card\s*\{/);
    expect(css).toMatch(/backdrop-filter:\s*blur\(16px\)\s*saturate\(1\.5\)/);
    expect(css).toMatch(/-webkit-backdrop-filter:\s*blur\(16px\)\s*saturate\(1\.5\)/);
    expect(css).not.toMatch(/blur\(40px\)/);
    expect(css).not.toMatch(/liquid-ribbon/);
    expect(css).not.toMatch(/liquid-orbit/);
  });

  it("hides Admin link on player views and routes admin game-code to /admin without unlock", () => {
    const gate = readFileSync(join(root, "components/PasswordGate.tsx"), "utf8");
    const app = readFileSync(join(root, "App.tsx"), "utf8");
    const game = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");

    expect(gate).not.toMatch(/to="\/admin"/);
    expect(gate).not.toMatch(/to=\{['"]\/admin['"]\}/);
    expect(gate).not.toMatch(/>\s*Admin\s*</);
    expect(gate).not.toMatch(/<Link[\s\S]*Admin/);
    expect(game).not.toMatch(/to="\/admin"/);
    expect(game).not.toMatch(/to=\{['"]\/admin['"]\}/);
    expect(game).not.toMatch(/>\s*Admin\s*</);

    expect(gate).toMatch(/useNavigate/);
    expect(gate).toMatch(/gameCode\.trim\(\)\.toLowerCase\(\)\s*===\s*["']admin["']/);
    expect(gate).toMatch(/navigate\(\s*["']\/admin["']\s*\)/);
    const adminGuard = gate.indexOf('trim().toLowerCase() === "admin"');
    const unlockCall = gate.indexOf('fetch("/api/enter"');
    expect(adminGuard).toBeGreaterThan(-1);
    expect(unlockCall).toBeGreaterThan(-1);
    expect(adminGuard).toBeLessThan(unlockCall);

    expect(app).toMatch(/path="\/admin"/);
    expect(app).toMatch(/<AdminPage\s*\/>/);
  });

  it("removes every feGaussianBlur / animated SVG ribbon backdrop from the tree", () => {
    const files = [
      "components/LiquidGlassShell.tsx",
      "components/PasswordGate.tsx",
      "components/MeshGradientBackground.tsx",
      "pages/AdminPage.tsx",
      "pages/GamePage.tsx",
      "index.css",
    ];
    for (const rel of files) {
      const src = readFileSync(join(root, rel), "utf8");
      expect(src).not.toMatch(/feGaussianBlur/);
      expect(src).not.toMatch(/AnimatedGlassBackground/);
      expect(src).not.toMatch(/blur-\[(?:7|8|9|10|11)\d+px\]/);
    }
  });
});
