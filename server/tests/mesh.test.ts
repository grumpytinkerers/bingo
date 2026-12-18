import { describe, expect, it } from "vitest";
import {
  APPLE_MESH,
  BODYCAM_MESH,
  LEGACY_APPLE_MESH,
  LEGACY_NPI27_MESH,
  LEGACY_WWDC27_MESH,
  NPI27_MESH,
  WWDC27_MESH,
  meshColorsToJson,
  parseMeshColorInput,
  parseMeshSpeed,
  parseMeshStyle,
  parseStoredMeshColors,
  sameMeshColors,
} from "../src/lib/mesh-themes.js";

describe("mesh theme parsing", () => {
  it("accepts arrays, comma lists, and JSON, and rejects junk", () => {
    expect(parseMeshColorInput(["#6596CE", "#fff"])).toEqual(["#6596CE", "#ffffff"]);
    expect(parseMeshColorInput("#040712, #1d4ed8")).toEqual(["#040712", "#1d4ed8"]);
    expect(parseMeshColorInput("")).toEqual([]);
    expect(parseMeshColorInput("nope")).toBeNull();
    expect(parseMeshColorInput(3)).toBeNull();
    expect(parseMeshSpeed("1.2")).toBe(1.2);
    expect(parseMeshSpeed(9)).toBe(4);
    expect(parseMeshSpeed(-1)).toBe(0);
    expect(parseMeshSpeed("fast")).toBeNull();
    expect(parseMeshStyle("Glass")).toBe("glass");
    expect(parseMeshStyle("darkCanvas")).toBe("darkcanvas");
    expect(parseMeshStyle("")).toBe("");
    expect(parseMeshStyle("has space")).toBeNull();
  });

  it("round-trips the seeded dark palettes", () => {
    for (const mesh of [BODYCAM_MESH, WWDC27_MESH, NPI27_MESH, APPLE_MESH]) {
      expect(mesh.colors).toHaveLength(4);
      expect(parseStoredMeshColors(meshColorsToJson(mesh.colors))).toEqual([...mesh.colors]);
    }
    expect(APPLE_MESH.style).toBe("darkCanvas");
    expect(APPLE_MESH.colors[0]).toBe("#05070c");
    expect(WWDC27_MESH.colors[0]).toBe("#05070c");
    expect(NPI27_MESH.colors[0]).toBe("#050814");
    expect(NPI27_MESH.colors).toContain("#6596CE");
    expect(sameMeshColors([...LEGACY_APPLE_MESH.colors], [...APPLE_MESH.colors])).toBe(false);
    expect(sameMeshColors([...LEGACY_WWDC27_MESH.colors], [...WWDC27_MESH.colors])).toBe(false);
    expect(sameMeshColors([...LEGACY_NPI27_MESH.colors], [...NPI27_MESH.colors])).toBe(false);
    expect(parseStoredMeshColors("")).toEqual([]);
    expect(parseStoredMeshColors("{")).toEqual([]);
  });
});
