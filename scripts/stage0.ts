/**
 * Stage 0: do enough of these cards sell to be worth tracking?
 *
 *   npm run stage0              table plus 3 sample sales per card
 *   npm run stage0 -- --summary counts only, no titles or prices
 *
 * One run nearly fills the free plan's 2,000 sales a day, so it runs once a day.
 * Results stay in memory. Nothing is written to disk, and sample sales only
 * print to a real terminal, so they cannot be piped into a file or a log.
 */
import { CardApiSource, DailyLimitError } from "../src/sales/card-api.ts";
import type { Sale } from "../src/sales/source.ts";
import { FIXED_CARDS, MAX_ROWS, PLAYER_SEARCHES, SEARCHES, type Player } from "../src/stage0/cards.ts";
import { groupCards, isUsable, pickCards, type Group } from "../src/stage0/pick.ts";
import { clean } from "../src/stage0/titles.ts";

const TOTAL = 15;
const NEEDED_CARDS = 10;
const NEEDED_SALES = 3;

const summary = process.argv.includes("--summary");
const AT_ONCE = 4;

const resetText = (d: Date | null) =>
  d ? ` It resets at ${d.toLocaleString("en-IE", { dateStyle: "medium", timeStyle: "short" })}.` : "";

async function main() {
  const key = process.env.CARD_API_KEY?.trim();
  if (!key) throw new Error("No key found. Open .env.local and paste it after CARD_API_KEY=");
  if (!summary && !process.stdout.isTTY) {
    throw new Error("Sample sales only print to a terminal. Use --summary for counts.");
  }

  const source = new CardApiSource(key);
  const from = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const pools = new Map<Player, Map<string, Sale>>();
  const cutOff = new Set<string>();
  let rows = 0;
  let done = 0;

  // One-row search, to stop before spending an allowance that is too small.
  rows += (await source.search({ text: "topps", from, limit: 1 })).sales.length;
  const left = source.allowance;
  if (left && left.remaining < MAX_ROWS - 1) {
    throw new Error(
      `Only ${left.remaining} sales left in today's allowance, and a run can need ${MAX_ROWS - 1}.` +
        resetText(left.resetsAt),
    );
  }

  async function load(player: Player, text: string, limit: number) {
    const { sales, hasMore } = await source.search({ text, from, limit });
    rows += sales.length;
    if (hasMore) cutOff.add(text);
    const name = PLAYER_SEARCHES.find((p) => p.player === player)!.name;
    const pool = pools.get(player) ?? new Map<string, Sale>();
    for (const s of sales) {
      // eBay only, and only sales that really name the player.
      if (s.soldOn >= from && name.test(clean(s.title))) pool.set(s.id, s);
    }
    pools.set(player, pool);
    console.error(`Loaded ${++done} of ${SEARCHES.length}`);
  }

  for (let i = 0; i < SEARCHES.length; i += AT_ONCE) {
    await Promise.all(SEARCHES.slice(i, i + AT_ONCE).map((s) => load(s.player, s.text, s.limit)));
  }

  const used = new Set<string>();
  const fixed: Group[] = FIXED_CARDS.map((c) => {
    const sales = [...pools.get(c.player)!.values()].filter((s) => c.matches(clean(s.title)));
    for (const s of sales) used.add(s.id);
    return { player: c.player, label: c.label, sales };
  });
  const candidates = PLAYER_SEARCHES.flatMap((p) =>
    groupCards(p.player, [...pools.get(p.player)!.values()].filter((s) => !used.has(s.id))),
  );
  const picked = pickCards(candidates, TOTAL - fixed.length);

  const count = (g: Group) => g.sales.filter(isUsable).length;
  const passes = (g: Group) => count(g) >= NEEDED_SALES;

  function show(heading: string, groups: Group[]) {
    console.log(`\n${heading}\n`);
    for (const g of groups) {
      const sales = g.sales.toSorted((a, b) => b.soldOn.localeCompare(a.soldOn));
      console.log(`${passes(g) ? "PASS" : "THIN"}  ${g.label}`);
      console.log(
        `      ${count(g)} with a confirmed price, ${sales.length} in all, newest ${sales[0]?.soldOn ?? "none"}`,
      );
      if (summary) continue;
      for (const s of sales.filter(isUsable).slice(0, 3)) {
        console.log(`      ${s.soldOn}  ${s.currency} ${s.price!.toFixed(2)}  ${s.title}`);
      }
    }
  }

  show("Cards named in the brief", fixed);
  show("Picked from what is selling", picked);

  const passed = [...fixed, ...picked].filter(passes).length;
  console.log(`\nSince ${from}. ${rows} rows used.`);
  if (cutOff.size) {
    console.log(`Some searches had more sales than were loaded, so counts may be low: ${[...cutOff].join("; ")}`);
  }
  console.log(
    `${passed} of ${TOTAL} cards have ${NEEDED_SALES}+ sales with a confirmed price ` +
      `(${fixed.filter(passes).length} of ${fixed.length} from the brief, ` +
      `${picked.filter(passes).length} of ${picked.length} picked). Pass mark: ${NEEDED_CARDS}.`,
  );
  console.log("Matching here is rough. Check the sample titles are the right card before trusting it.\n");
}

main().catch((e: unknown) => {
  const message = e instanceof Error ? e.message : "Something went wrong.";
  console.error(e instanceof DailyLimitError ? message + resetText(e.resetsAt) : message);
  process.exitCode = 1;
});
