import { hasNumber, isGraded, isJunk, isSpecial, printRuns, versionWords } from "./titles.ts";

/** One search per player. Clubs checked against the league's list, 3 Sep 2026. */
export const PLAYER_SEARCHES = [
  { player: "Luca Williams-Barnett", text: "barnett topps", name: /\bbarnett\b/ },
  { player: "Max Dowman", text: "dowman topps", name: /\bdowman\b/ },
  { player: "Rio Ngumoha", text: "ngumoha topps", name: /\bngumoha\b/ },
  { player: "Estêvão", text: "(estevao,estêvão) topps", name: /\bestevao\b/ },
  { player: "JJ Gabriel", text: '"jj gabriel" topps', name: /\bjj gabriel\b/ },
  { player: "Johan Manzambi", text: "manzambi topps", name: /\bmanzambi\b/ },
  { player: "Cole Palmer", text: '"cole palmer" topps', name: /\bcole palmer\b/ },
  { player: "Erling Haaland", text: "haaland topps", name: /\bhaaland\b/ },
] as const;

export type Player = (typeof PLAYER_SEARCHES)[number]["player"];

export interface FixedCard {
  player: Player;
  label: string;
  /** Extra search, for busy players whose general search gets cut off. */
  text?: string;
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
    text: "ngumoha pristine",
    matches: (t) =>
      raw(t) && /\bpristine\b/.test(t) && /\bpatch\b/.test(t) && /\bauto(graph)?\b/.test(t),
  },
  {
    player: "Max Dowman",
    label: "Dowman, Chrome UEFA 2025-26 #57, Blue X-Fractor /150",
    text: "dowman chrome blue",
    matches: (t) =>
      raw(t) && !isSpecial(t) && /\bchrome\b/.test(t) && /\bblue\b/.test(t) &&
      /\bx ?fractor\b/.test(t) && printRuns(t).includes(150),
  },
  {
    player: "Erling Haaland",
    label: "Haaland, Chrome UCL 2019-20 #74, PSA 10",
    text: "haaland chrome 2019 psa",
    matches: (t) =>
      !isJunk(t) && !isSpecial(t) && /\bchrome\b/.test(t) && /\b2019\b/.test(t) &&
      !/\bsapphire\b/.test(t) && hasNumber(t, 74) &&
      /\bpsa ?(gem ?(mt|mint)? ?)?10\b/.test(t) &&
      printRuns(t).length === 0 && versionWords(t).length === 0,
  },
];
