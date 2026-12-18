import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DARK_CANVAS_BLOB_ANCHORS,
  DARK_CANVAS_FALLOFF,
  DARK_CANVAS_INK,
  DARK_CANVAS_MASK_SCALE,
  DARK_CANVAS_VOID,
  ENTRY_MESH_COLORS,
  ENTRY_MESH_STYLE,
  FRAGMENT_SHADER,
  GLASS_PRISM,
  MESH_FRAME_MS,
  MESH_MAX_INTERNAL_WIDTH,
  MESH_WIDTH_SCALE,
  REDUCED_MOTION_QUERY,
  analyzeDarkCanvasLuminance,
  hexToRgb,
  meshInternalSize,
  meshMotion,
  meshShouldAnimate,
  meshShouldPauseForVisibility,
  meshShouldSkipFrame,
  mixDarkCanvasBlobs,
  sampleDarkCanvasColor,
  splitMeshPalette,
} from "@/lib/mesh-gradient";
import { GAME_TAGLINES, themeMode } from "@/lib/theme-mode";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("mesh gradient palette", () => {
  it("parses hex and pads a palette to four stops", () => {
    expect(hexToRgb("#6596CE")).toEqual([101 / 255, 150 / 255, 206 / 255]);
    expect(hexToRgb("#abc")).toEqual(hexToRgb("#aabbcc"));
    expect(hexToRgb("red")).toBeNull();

    const { base, prism } = splitMeshPalette(["#040712", "#1d4ed8"]);
    expect(base).toHaveLength(4);
    expect(base[2]).toEqual(base[1]);
    expect(prism).toEqual(GLASS_PRISM.map((c) => hexToRgb(c)));
  });

  it("keeps glass prism accents and style motion distinct", () => {
    expect(GLASS_PRISM).toEqual(["#a5f3fc", "#c4b5fd", "#f9a8d4"]);
    expect(meshMotion("pulse").pulse).toBe(1);
    expect(meshMotion("pulse").darkCanvas).toBe(0);
    expect(meshMotion("glass").glass).toBe(1);
    expect(meshMotion("glass").darkCanvas).toBe(1);
    expect(meshMotion("shine").shine).toBe(1);
    expect(meshMotion("shine").darkCanvas).toBe(1);
    expect(meshMotion("darkCanvas").darkCanvas).toBe(1);
    expect(meshMotion("darkCanvas").glass).toBe(1);
    expect(meshMotion("ribbons").darkCanvas).toBe(1);
    expect(meshMotion("subtle").warp).toBeLessThan(meshMotion("mesh").warp);
    expect(meshMotion("subtle").darkCanvas).toBe(1);
    expect(meshMotion("nope").pulse).toBe(0);
  });

  it("holds a single frame when motion is reduced or speed is zero", () => {
    expect(meshShouldAnimate(true, 1)).toBe(false);
    expect(meshShouldAnimate(false, 0)).toBe(false);
    expect(meshShouldAnimate(false, 0.55)).toBe(true);
  });

  it("caps internal resolution and throttles to ~30fps with visibility pause", () => {
    expect(MESH_MAX_INTERNAL_WIDTH).toBe(640);
    expect(MESH_WIDTH_SCALE).toBe(0.5);
    expect(MESH_FRAME_MS).toBe(33);

    expect(meshInternalSize(1920, 1080)).toEqual({ width: 640, height: 360 });
    expect(meshInternalSize(800, 600)).toEqual({ width: 400, height: 300 });
    expect(meshInternalSize(1000, 500)).toEqual({ width: 500, height: 250 });

    expect(meshShouldSkipFrame(0)).toBe(true);
    expect(meshShouldSkipFrame(32)).toBe(true);
    expect(meshShouldSkipFrame(33)).toBe(false);
    expect(meshShouldSkipFrame(50)).toBe(false);

    expect(meshShouldPauseForVisibility(true)).toBe(true);
    expect(meshShouldPauseForVisibility(false)).toBe(false);
  });

  it("ships a warped, dithered darkCanvas fragment shader with normalized blob mix", () => {
    expect(FRAGMENT_SHADER).toMatch(/precision mediump float/);
    expect(FRAGMENT_SHADER).toMatch(/fbm/);
    expect(FRAGMENT_SHADER).toMatch(/vnoise/);
    expect(FRAGMENT_SHADER).toMatch(/ign/);
    expect(FRAGMENT_SHADER).toMatch(/u_pulse/);
    expect(FRAGMENT_SHADER).toMatch(/u_glass/);
    expect(FRAGMENT_SHADER).toMatch(/u_shine/);
    expect(FRAGMENT_SHADER).toMatch(/u_darkCanvas/);
    expect(FRAGMENT_SHADER).toMatch(/darkCanvasColor/);
    expect(FRAGMENT_SHADER).toMatch(/vec2\(0\.15,\s*0\.20\)/);
    expect(FRAGMENT_SHADER).toMatch(/vec2\(0\.85,\s*0\.22\)/);
    expect(FRAGMENT_SHADER).toMatch(/vec2\(0\.18,\s*0\.82\)/);
    expect(FRAGMENT_SHADER).toMatch(/vec2\(0\.84,\s*0\.78\)/);
    expect(FRAGMENT_SHADER).toMatch(/\/ max\(wSum,\s*0\.001\)/);
    expect(FRAGMENT_SHADER).toMatch(
      /smoothstep\(0\.0,\s*1\.0,\s*clamp\(wSum,\s*0\.0,\s*1\.0\)\)\s*\*\s*0\.55/,
    );
    expect(FRAGMENT_SHADER).toMatch(/mix\(vec3\(0\.0\),\s*blobColor,\s*mask\)/);
    expect(FRAGMENT_SHADER).not.toMatch(/glow\s*\+=\s*tint\s*\*\s*w/);
    const open = FRAGMENT_SHADER.match(/\{/g)?.length ?? 0;
    const close = FRAGMENT_SHADER.match(/\}/g)?.length ?? 0;
    expect(open).toBe(close);
  });

  it("keeps darkCanvas mostly black with bounded luminance and four quadrant hues", () => {
    expect(DARK_CANVAS_BLOB_ANCHORS).toEqual([
      [0.15, 0.2],
      [0.85, 0.22],
      [0.18, 0.82],
      [0.84, 0.78],
    ]);
    expect(DARK_CANVAS_FALLOFF).toBe(40);
    expect(DARK_CANVAS_MASK_SCALE).toBe(0.55);

    const colors = ENTRY_MESH_COLORS.map((c) => hexToRgb(c)!);
    // Overlapping equal weights must normalize — never sum past the accents themselves.
    const overlapped = mixDarkCanvasBlobs(colors, [1, 1, 1, 1]);
    expect(Math.max(...overlapped)).toBeLessThanOrEqual(DARK_CANVAS_MASK_SCALE + 1e-9);

    const center = sampleDarkCanvasColor(0.5, 0.5, 0, colors, 0.7);
    expect(Math.max(...center)).toBeLessThan(0.08);

    const stats = analyzeDarkCanvasLuminance(colors);
    expect(stats.darkRatio).toBeGreaterThanOrEqual(0.7);
    expect(stats.darkRatio).toBeLessThanOrEqual(0.85);
    expect(stats.meanLuminance).toBeLessThan(0.12);
    expect(stats.maxChannel).toBeLessThanOrEqual(0.62);
    expect(stats.maxLuminance).toBeLessThan(0.62);
    expect(stats.maxChannel).toBeLessThan(0.95);
    expect(stats.quadrantHuesPresent).toBe(true);
  });
});

describe("keynote themes render through the mesh background", () => {
  it("maps seeded styles and taglines", () => {
    expect(themeMode("apple")).toBe("apple");
    expect(themeMode("glow")).toBe("glow");
    expect(themeMode("shine")).toBe("shine");
    expect(themeMode("tactical")).toBe("tactical");
    expect(themeMode("custom")).toBe("tactical");
    expect(GAME_TAGLINES.wwdc27).toBe("All Systems Glow");
    expect(GAME_TAGLINES.npi27).toBe("Surprise and Shine");
  });

  it("draws the mesh on the game page and keeps a still image as an override", () => {
    const page = readFileSync(join(root, "pages/GamePage.tsx"), "utf8");
    const board = readFileSync(join(root, "components/BingoBoard.tsx"), "utf8");
    const css = readFileSync(join(root, "index.css"), "utf8");
    const component = readFileSync(join(root, "components/MeshGradientBackground.tsx"), "utf8");
    const shell = readFileSync(join(root, "components/LiquidGlassShell.tsx"), "utf8");
    const html = readFileSync(join(root, "../index.html"), "utf8");

    expect(page).toMatch(/MeshGradientBackground/);
    expect(page).toMatch(/!bgImage && meshColors\.length >= 2/);
    expect(page).toMatch(/backgroundImage/);
    expect(page).not.toMatch(/#ffffff/);
    expect(page).not.toMatch(/f5f5f7/);
    expect(board).toMatch(/daub-glow/);
    expect(board).toMatch(/daub-shine/);
    expect(board).toMatch(/daub-tactical/);
    expect(board).toMatch(/daub-apple/);
    expect(board).not.toMatch(/bg-white\/70/);
    expect(css).toMatch(/\.bingo-cell\.daub-glow\s*\{/);
    expect(css).toMatch(/\.bingo-cell\.daub-shine\s*\{/);
    expect(css).toMatch(/#6596ce/i);
    expect(css).toMatch(/color-scheme:\s*dark/);
    expect(css).toMatch(/--background:\s*#000000/);
    expect(css).not.toMatch(/color-mix\(in srgb, var\(--accent\) 28%, white\)/);
    expect(component).toMatch(/getContext\("webgl"/);
    expect(component).toMatch(/getContext\("2d"\)/);
    expect(component).toMatch(/u_darkCanvas/);
    expect(component).toMatch(/motion\.darkCanvas/);
    expect(component).toMatch(/sampleDarkCanvasColor/);
    expect(component).toMatch(/putImageData/);
    expect(component).not.toMatch(/globalCompositeOperation\s*=\s*["']lighter["']/);
    expect(REDUCED_MOTION_QUERY).toBe("(prefers-reduced-motion: reduce)");
    expect(component).toMatch(/matchMedia\(REDUCED_MOTION_QUERY\)/);
    expect(component).toMatch(/requestAnimationFrame/);
    expect(component).toMatch(/meshInternalSize/);
    expect(component).toMatch(/meshShouldSkipFrame/);
    expect(component).toMatch(/visibilitychange/);
    expect(component).toMatch(/meshShouldPauseForVisibility/);
    expect(component).toMatch(/WEBGL_lose_context/);
    expect(component).toMatch(/deleteBuffer/);
    expect(component).toMatch(/deleteProgram/);
    expect(component).not.toMatch(/feGaussianBlur/);
    expect(shell).toMatch(/ENTRY_MESH_COLORS/);
    expect(ENTRY_MESH_COLORS).toEqual(["#14b8a6", "#ec4899", "#8b5cf6", "#f97316"]);
    expect(ENTRY_MESH_STYLE).toBe("darkCanvas");
    expect(DARK_CANVAS_INK).toBe("#030408");
    expect(DARK_CANVAS_VOID).toBe("#000000");
    expect(component).toMatch(/fixed inset-0 z-0/);
    expect(html).toMatch(/class="dark"/);
    expect(html).toMatch(/color-scheme" content="dark"/);
  });

  it("free icons are solid monochrome silhouettes", () => {
    for (const file of ["wwdc-glow.svg", "npi-shine.svg"]) {
      const svg = readFileSync(join(root, "../public/icons", file), "utf8");
      expect(svg).toMatch(/<svg/);
      expect(svg).toMatch(/<circle[^>]*r="24"/);
      expect(svg).toMatch(/fill="#000"/);
      expect(svg).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    }
  });
});
