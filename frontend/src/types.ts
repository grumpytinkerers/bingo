export type GameTheme = {
  bg: string;
  fg: string;
  accent: string;
  style: string;
  /** Optional full-page CSS background image URL (e.g. /backgrounds/bodycam-bg.jpg). */
  backgroundImage?: string;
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
