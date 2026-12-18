import { describe, expect, it } from "vitest";
import {
  APPLE_MESH,
  BODYCAM_MESH,
  NPI27_MESH,
  WWDC27_MESH,
  meshColorsToJson,
  parseMeshColorInput,
  parseMeshSpeed,
  parseMeshStyle,
  parseStoredMeshColors,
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
    expect(parseMeshStyle("")).toBe("");
    expect(parseMeshStyle("has space")).toBeNull();
  });

  it("round-trips the seeded palettes", () => {
    for (const mesh of [BODYCAM_MESH, WWDC27_MESH, NPI27_MESH, APPLE_MESH]) {
      expect(mesh.colors).toHaveLength(4);
      expect(parseStoredMeshColors(meshColorsToJson(mesh.colors))).toEqual([...mesh.colors]);
    }
    expect(parseStoredMeshColors("")).toEqual([]);
    expect(parseStoredMeshColors("{")).toEqual([]);
  });
});
