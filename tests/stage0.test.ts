// Every title, id and price here is invented.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardApiSource, DailyLimitError, toSale } from "../src/sales/card-api.ts";
import type { Sale } from "../src/sales/source.ts";
import { FIXED_CARDS, FREE_DAILY_ROWS, MAX_ROWS } from "../src/stage0/cards.ts";
import { groupCards, isUsable, pickCards } from "../src/stage0/pick.ts";
import { clean, hasNumber, isJunk, printRuns } from "../src/stage0/titles.ts";

const matching = (title: string) =>
  FIXED_CARDS.filter((c) => c.matches(clean(title))).map((c) => c.label.split(", ").slice(1).join(", "));

describe("titles", () => {
  it("removes accents and hyphens", () => {
    expect(clean("Estêvão  Lucá Williams-Barnett")).toBe("estevao luca williams barnett");
  });
  it.each([
    ["card 42/75", [75]], ["card /75", [75]], ["card #/75", [75]],
    ["topps 2026/27 card", []], ["topps 2025/2026 card", []], ["topps 26/27 card", []],
    ["topps 2026/27 card 9/75", [75]],
  ])("reads print runs in %s", (t, want) => expect(printRuns(t)).toEqual(want));
  it("tells card numbers from print runs", () => {
    expect(hasNumber("#255 rookie", 255)).toBe(true);
    expect(hasNumber("rookie 12/255", 255)).toBe(false);
    expect(hasNumber("rookie 2550", 255)).toBe(false);
  });
  it.each(["10 card lot", "pick your card", "hobby box sealed", "custom card", "hand signed in person"])(
    "treats '%s' as junk", (t) => expect(isJunk(t)).toBe(true));
});

describe("cards in the brief", () => {
  it.each([
    ["2026-27 Topps Premier League Luca Williams-Barnett #255 Rookie RC", ["Flagship 2026/27 #255, base"]],
    ["Topps 26/27 Lucá Williams Barnett 255 Spurs", ["Flagship 2026/27 #255, base"]],
    ["2026/27 Topps Williams-Barnett #255 Black & White 12/75", ["Flagship 2026/27 #255, black and white /75"]],
    ["2026-27 Topps Williams-Barnett Relic BR-LW", ["Flagship 2026/27 relic BR-LW"]],
    ["2026-27 Topps Williams-Barnett Auto BA-LW", ["Flagship 2026/27 autograph BA-LW"]],
    ["2025-26 Topps Pristine Rio Ngumoha Patch Auto 3/10", ["Pristine PL 2025-26 patch autograph (any print run)"]],
    ["2025-26 Topps Chrome UEFA Max Dowman #57 Blue X-Fractor 88/150", ["Chrome UEFA 2025-26 #57, Blue X-Fractor /150"]],
    ["2019-20 Topps Chrome UCL Erling Haaland #74 RC PSA 10", ["Chrome UCL 2019-20 #74, PSA 10"]],
    // Wrong version, grade or product: no match at all.
    ["2026-27 Topps Williams-Barnett #255 Gold Foil", []],
    ["2026-27 Topps Williams-Barnett #255 PSA 10", []],
    ["2026-27 Topps Chrome Williams-Barnett #255", []],
    ["2026-27 Topps Williams-Barnett #255 Black & White 3/10", []],
    ["2025-26 Topps Chrome Max Dowman Blue Refractor 88/150", []],
    ["2019-20 Topps Chrome Haaland #74 PSA 9", []],
    ["2019-20 Topps Chrome Haaland #74 Refractor PSA 10", []],
  ])("%s", (title, want) => expect(matching(title)).toEqual(want));
});

describe("picking cards", () => {
  let n = 0;
  const sale = (over: Partial<Sale> = {}): Sale => ({
    id: `made-up-${n++}`, title: "2025-26 Topps Chrome Cole Palmer #1", price: 5, currency: "EUR",
    priceConfirmed: true, soldOn: "2026-12-01", cardId: null, cardNumber: "1", printRun: null,
    season: "2025-26", grader: null, grade: null, ...over,
  });

  it("keeps versions and grades apart", () => {
    const groups = groupCards("Cole Palmer", [
      sale(), sale(),
      sale({ title: "2025-26 Topps Chrome Cole Palmer #1 Gold 4/50", printRun: 50 }),
      sale({ title: "2025-26 Topps Chrome Cole Palmer #1 PSA 10", grader: "PSA", grade: "10" }),
      sale({ title: "2025-26 Topps Chrome UEFA Cole Palmer #1" }),
    ]);
    expect(groups.map((g) => g.sales.length).toSorted()).toEqual([1, 1, 2]);
  });
  it("does not count hidden or unconfirmed prices", () => {
    expect(isUsable(sale({ price: null, priceConfirmed: false }))).toBe(false);
    expect(isUsable(sale({ priceConfirmed: false }))).toBe(false);
  });
  it("spreads picks across players before doubling up", () => {
    const g = (player: "Cole Palmer" | "Max Dowman", size: number) =>
      ({ player, label: `${player} ${size}`, sales: Array.from({ length: size }, () => sale()) });
    const picks = pickCards([g("Cole Palmer", 9), g("Cole Palmer", 8), g("Max Dowman", 2)], 2);
    expect(picks.map((p) => p.label)).toEqual(["Cole Palmer 9", "Max Dowman 2"]);
  });
});

describe("supplier data", () => {
  const row = {
    id: "made-up", title: "Topps\u001b[2J Card\u202e #1\n", price: 5, currency: "EUR",
    price_confirmed: true, sale_date: "2026-12-01", card_number: "1\u001b", grade: null,
  };
  it("strips control characters from text", () => {
    const s = toSale(row);
    expect([s.title, s.cardNumber, s.grade].join("")).not.toMatch(/\p{C}/u);
    expect(s.title).toBe("Topps [2J Card #1");
  });
  it("rejects a malformed date", () => {
    expect(() => toSale({ ...row, sale_date: "\u001b[2J" })).toThrow();
  });
});

describe("daily allowance", () => {
  afterEach(() => vi.unstubAllGlobals());
  const query = { text: "topps", from: "2026-12-01", limit: 1 };

  it("fits a whole run into the free plan", () => {
    expect(MAX_ROWS).toBeLessThan(FREE_DAILY_ROWS);
  });
  it("stops at once, without retrying, when the allowance is used up", async () => {
    const fetch = vi.fn(async () => new Response("{}", {
      status: 429, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1798502400" },
    }));
    vi.stubGlobal("fetch", fetch);
    await expect(new CardApiSource("made-up").search(query)).rejects.toBeInstanceOf(DailyLimitError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("remembers how much is left", async () => {
    vi.stubGlobal("fetch", async () => Response.json(
      { data: [], pagination: { has_more: false } }, { headers: { "x-ratelimit-remaining": "1500" } },
    ));
    const source = new CardApiSource("made-up");
    await source.search(query);
    expect(source.allowance?.remaining).toBe(1500);
  });
});
