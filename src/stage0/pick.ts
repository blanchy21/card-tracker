import type { Sale } from "../sales/source.ts";
import type { Player } from "./cards.ts";
import { clean, isGraded, isJunk, isSpecial, printRuns, versionWords } from "./titles.ts";

export interface Group {
  player: Player;
  label: string;
  sales: Sale[];
}

/** Usable for prices: the amount paid is known, not just the asking price. */
export const isUsable = (s: Sale) => s.priceConfirmed && s.price !== null;

const NOT_PREMIER_LEAGUE =
  /\b(uefa|ucl|uel|champions league|europa|bundesliga|la liga|world cup|euro|international|mls|panini|match attax)\b/;

/**
 * Group sales that are the same exact card. Uses the supplier's card id when
 * there is one. Otherwise every visible detail must agree.
 */
export function groupCards(player: Player, sales: Sale[]): Group[] {
  const groups = new Map<string, Group>();
  for (const s of sales) {
    const t = clean(s.title);
    if (isJunk(t) || NOT_PREMIER_LEAGUE.test(t) || !s.cardNumber || !s.season) continue;
    const graded = isGraded(t) || s.grader !== null;
    if (graded && !(s.grader && s.grade)) continue;

    const run = s.printRun ?? printRuns(t)[0] ?? null;
    const grade = graded ? `${s.grader} ${s.grade}` : "ungraded";
    const versions = versionWords(t).join(" ");
    const product =
      /\b(chrome|merlin|pristine|finest|sapphire|royalty)\b/.exec(t)?.[0] ?? "topps";
    const special = isSpecial(t) ? "auto/relic" : "";
    const key = s.cardId
      ? `${s.cardId}|${grade}`
      : [s.season, product, s.cardNumber, run, versions, special, grade].join("|");

    const label = [
      `${player}, ${product} ${s.season} #${s.cardNumber.replace(/^#/, "")}`,
      versions, special, run ? `/${run}` : "", grade,
    ].filter(Boolean).join(", ");

    const group = groups.get(key) ?? { player, label, sales: [] };
    group.sales.push(s);
    groups.set(key, group);
  }
  return [...groups.values()];
}

const usable = (g: Group) => g.sales.filter(isUsable).length;

/** Best-selling card per player first, then the next best overall. */
export function pickCards(groups: Group[], count: number): Group[] {
  const sorted = groups.toSorted((a, b) => usable(b) - usable(a));
  const firstEach = sorted.filter((g, i) => sorted.findIndex((x) => x.player === g.player) === i);
  const rest = sorted.filter((g) => !firstEach.includes(g));
  return [...firstEach, ...rest].slice(0, count);
}
