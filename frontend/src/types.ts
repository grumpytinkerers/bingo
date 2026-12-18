export type GameTheme = {
  bg: string;
  fg: string;
  accent: string;
  style: string;
  /** Optional full-page CSS background image URL. When set, it covers the mesh. */
  backgroundImage?: string;
  /** Optional monochrome SVG for the FREE square (e.g. /icons/police-badge.svg). */
  freeIcon?: string;
  /** Animated mesh-gradient palette. Empty means use the still image or a flat wash. */
  meshColors?: string[];
  /** Motion multiplier for the mesh. 0 holds a single frame. */
  meshSpeed?: number;
  /** pulse, glass, shine, subtle, or mesh. */
  meshStyle?: string;
};

export type GamePublic = {
  id: number;
  name: string;
  slug: string;
  theme: GameTheme;
  freeLabel: string;
};

export type EnterResponse = {
  game: GamePublic;
  phrases: string[];
};
