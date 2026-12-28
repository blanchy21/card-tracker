/** Lower case, no accents, hyphens as spaces. */
export function clean(title: string): string {
  return title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[-‐-―]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Print runs in a cleaned title: 42/75, /75 and #/75 all give 75. */
export function printRuns(t: string): number[] {
  const runs: number[] = [];
  for (const m of t.matchAll(/(\d*)\s?\/\s?(\d+)\b/g)) {
    const left = m[1] ? Number(m[1]) : null;
    const right = Number(m[2]);
    // 2026/27, 2026/2027 and 26/27 are seasons, not print runs.
    if (left !== null && (left >= 1990 || right === left + 1)) continue;
    runs.push(right);
  }
  return runs;
}

/** True for "#255" or a bare "255", but not "/255" or "255/300". */
export function hasNumber(t: string, n: number): boolean {
  return new RegExp(`(?<![\\d/.])${n}(?![\\d/.])`).test(t);
}

const JUNK = [
  /\b(lots?|bundle|job ?lot|pick (your|a|any)|you pick|u pick|choose|complete (your )?set|team set)\b/,
  /\b(break|breaks|box|boxes|pack|packs|sealed|case)\b/,
  /\b(reprints?|customs?|prox(y|ies)|digital|facsimile|replica|aceo|novelty)\b/,
  /\b(ip auto|in person|hand signed|signed (at|in)|autographed by hand)\b/,
  /\b(damaged?|creased?|cracked|poor condition)\b/,
  /\b(nfl|american football)\b/,
];

export const isJunk = (t: string) => JUNK.some((r) => r.test(t));

const GRADERS = /\b(psa|bgs|bvg|sgc|cgc|ace|tag|mgc|beckett|graded|slab|gem (mt|mint))\b/;
export const isGraded = (t: string) => GRADERS.test(t);

const SPECIAL = /\b(auto|autos|autograph(ed|s)?|signed|signature|relics?|patch(es)?|jersey|memorabilia|swatch)\b/;
export const isSpecial = (t: string) => SPECIAL.test(t);

const VERSION_WORDS =
  /\b(black|white|gold|golden|silver|blue|red|green|purple|orange|pink|yellow|aqua|teal|bronze|rose|sepia|foil|foilboard|holo|rainbow|refractor|x ?fractor|superfractor|parallel|crackle|mojo|shimmer|wave|lava|speckle|pulsar|starball|inferno|sapphire|image variation|variation|ssp|sp|mini|insert)\b/g;

/** Words that suggest a version other than the plain card. */
export const versionWords = (t: string): string[] =>
  [...new Set([...t.matchAll(VERSION_WORDS)].map((m) => m[0]))].sort();
