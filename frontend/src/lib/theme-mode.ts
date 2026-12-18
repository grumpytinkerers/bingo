export type ThemeMode = "apple" | "glow" | "shine" | "tactical";

export function themeMode(style: string | undefined): ThemeMode {
  if (style === "apple" || style === "glow" || style === "shine") return style;
  return "tactical";
}

export const GAME_TAGLINES: Record<string, string> = {
  wwdc27: "All Systems Glow",
  npi27: "Surprise and Shine",
};
