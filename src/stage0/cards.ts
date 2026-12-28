import { hasNumber, isGraded, isJunk, isSpecial, printRuns, versionWords } from "./titles.ts";

/** The free plan returns this many sales a day. */
export const FREE_DAILY_ROWS = 2000;

/**
 * One search per player. The limits, with those in FIXED_CARDS, must add up to
 * less than FREE_DAILY_ROWS. Williams-Barnett gets most: four cards rely on it.
 * Clubs checked against the league's list, 3 Sep 2026. */
export const PLAYER_SEARCHES = [
  { player: "Luca Williams-Barnett", text: "barnett topps", limit: 400, name: /\bbarnett\b/ },
  { player: "Max Dowman", text: "dowman topps", limit: 170, name: /\bdowman\b/ },
  { player: "Rio Ngumoha", text: "ngumoha topps", limit: 170, name: /\bngumoha\b/ },
  { player: "Estêvão", text: "(estevao,estêvão) topps", limit: 170, name: /\bestevao\b/ },
  { player: "JJ Gabriel", text: '"jj gabriel" topps', limit: 170, name: /\bjj gabriel\b/ },
  { player: "Johan Manzambi", text: "manzambi topps", limit: 170, name: /\bmanzambi\b/ },
  { player: "Cole Palmer", text: '"cole palmer" topps', limit: 170, name: /\bcole palmer\b/ },
  { player: "Erling Haaland", text: "haaland topps", limit: 170, name: /\bhaaland\b/ },
] as const;

export type Player = (typeof PLAYER_SEARCHES)[number]["player"];

export interface FixedCard {
  player: Player;
  label: string;
  /** Extra search, for busy players whose general search gets cut off. */
  search?: { text: string; limit: number };
  /** Receives a cleaned title. When unsure, say no. */
  matches(t: string): boolean;
}

const raw = (t: string) => !isJunk(t) && !isGraded(t);
const flagship2627 = (t: string) =>
  /\b(2026|26[ /]27)\b/.test(t) &&
  !/\b2025\b/.test(t) &&
  !/\b(chrome|merlin|pristine|finest|sapphire|gold premier)\b/.test(t);

/** The cards named in the brief. */
export const FIXED_CARDS: FixedCard[] = [
  {
    player: "Luca Williams-Barnett",
    label: "Williams-Barnett, Flagship 2026/27 #255, base",
    matches: (t) =>
      raw(t) && flagship2627(t) && hasNumber(t, 255) && !isSpecial(t) &&
      printRuns(t).length === 0 && versionWords(t).length === 0,
  },
  {
    player: "Luca Williams-Barnett",
    label: "Williams-Barnett, Flagship 2026/27 #255, black and white /75",
    matches: (t) =>
      raw(t) && flagship2627(t) && !isSpecial(t) && printRuns(t).includes(75) &&
      /\b(black ?(and|&|\/|n)? ?white|b ?& ?w)\b/.test(t),
  },
  {
    player: "Luca Williams-Barnett",
    label: "Williams-Barnett, Flagship 2026/27 relic BR-LW",
    matches: (t) =>
      raw(t) && flagship2627(t) && /\bbr ?lw\b/.test(t) && !/\bauto/.test(t) &&
      printRuns(t).length === 0 && versionWords(t).length === 0,
  },
  {
    player: "Luca Williams-Barnett",
    label: "Williams-Barnett, Flagship 2026/27 autograph BA-LW",
    matches: (t) =>
      raw(t) && flagship2627(t) && /\bba ?lw\b/.test(t) && !/\b(relic|patch)\b/.test(t) &&
      printRuns(t).length === 0 && versionWords(t).length === 0,
  },
  {
    player: "Rio Ngumoha",
    label: "Ngumoha, Pristine PL 2025-26 patch autograph (any print run)",
    search: { text: "ngumoha pristine", limit: 100 },
    matches: (t) =>
      raw(t) && /\bpristine\b/.test(t) && /\bpatch\b/.test(t) && /\bauto(graph)?\b/.test(t),
  },
  {
    player: "Max Dowman",
    label: "Dowman, Chrome UEFA 2025-26 #57, Blue X-Fractor /150",
    search: { text: "dowman chrome blue", limit: 100 },
    matches: (t) =>
      raw(t) && !isSpecial(t) && /\bchrome\b/.test(t) && /\bblue\b/.test(t) &&
      /\bx ?fractor\b/.test(t) && printRuns(t).includes(150),
  },
  {
    player: "Erling Haaland",
    label: "Haaland, Chrome UCL 2019-20 #74, PSA 10",
    search: { text: "haaland chrome 2019 psa", limit: 100 },
    matches: (t) =>
      !isJunk(t) && !isSpecial(t) && /\bchrome\b/.test(t) && /\b2019\b/.test(t) &&
      !/\bsapphire\b/.test(t) && hasNumber(t, 74) &&
      /\bpsa ?(gem ?(mt|mint)? ?)?10\b/.test(t) &&
      printRuns(t).length === 0 && versionWords(t).length === 0,
  },
];

/** Every search in one run. */
export const SEARCHES: { player: Player; text: string; limit: number }[] = [
  ...FIXED_CARDS.flatMap((c) => (c.search ? [{ player: c.player, ...c.search }] : [])),
  ...PLAYER_SEARCHES.map(({ player, text, limit }) => ({ player, text, limit })),
];

/** The most sales one run can use, including one to check the allowance. */
export const MAX_ROWS = 1 + SEARCHES.reduce((sum, s) => sum + s.limit, 0);
