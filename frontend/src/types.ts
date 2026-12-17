export type GameTheme = {
  bg: string;
  fg: string;
  accent: string;
  style: string;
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
