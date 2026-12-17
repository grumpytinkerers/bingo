import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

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

  it("PasswordGate and Admin login use shared liquid-glass shell and card", () => {
    const gate = readFileSync(join(root, "components/PasswordGate.tsx"), "utf8");
    const admin = readFileSync(join(root, "pages/AdminPage.tsx"), "utf8");
    const shell = readFileSync(join(root, "components/LiquidGlassShell.tsx"), "utf8");
    const bg = readFileSync(join(root, "components/AnimatedGlassBackground.tsx"), "utf8");
    const css = readFileSync(join(root, "index.css"), "utf8");

    expect(gate).toMatch(/LiquidGlassShell/);
    expect(gate).toMatch(/liquid-glass-card/);
    expect(gate).toMatch(/liquid-glass-input/);
    expect(gate).toMatch(/liquid-glass-cta/);
    expect(gate).toMatch(/to="\/admin"/);

    expect(admin).toMatch(/LiquidGlassShell/);
    expect(admin).toMatch(/liquid-glass-card/);
    expect(admin).toMatch(/type="password"/);

    expect(shell).toMatch(/AnimatedGlassBackground/);
    expect(shell).toMatch(/h-dvh/);
    expect(shell).toMatch(/overflow-hidden/);
    expect(shell).toMatch(/bg-\[#000000\]/);

    expect(bg).toMatch(/feGaussianBlur/);
    expect(bg).toMatch(/#2563eb|#38bdf8/);
    expect(bg).toMatch(/#4f46e5|#6366f1/);
    expect(bg).toMatch(/#e0f2fe|#fef3c7|#f59e0b/);
    expect(bg).toMatch(/liquid-ribbon/);

    expect(css).toMatch(/\.liquid-glass-card\s*\{/);
    expect(css).toMatch(/backdrop-filter:\s*blur\(40px\)\s*saturate\(1\.5\)/);
    expect(css).toMatch(/-webkit-backdrop-filter:\s*blur\(40px\)\s*saturate\(1\.5\)/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).toMatch(/animation:\s*none/);
  });
});
