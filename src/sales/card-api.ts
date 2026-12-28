import type { Sale, SalesPage, SalesQuery, SalesSource } from "./source.ts";

const ENDPOINT = "https://www.thecardapi.com/api/v1/market/sales";
const MAX_WAIT_SECONDS = 20;

interface ApiSale {
  id: string;
  title: string;
  price: number | null;
  currency: string;
  price_confirmed: boolean;
  sale_date: string;
  ucid?: string | null;
  card_number?: string | null;
  print_run?: number | null;
  season?: string | null;
  grader?: string | null;
  grade?: string | null;
}

interface ApiResponse {
  data: ApiSale[];
  pagination: { has_more: boolean };
}

/** Sellers write the titles, so drop control and invisible characters. */
const safe = (v: string) => v.replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim();
const safeOrNull = (v: string | null | undefined) => (v == null ? null : safe(String(v)));

export function toSale(s: ApiSale): Sale {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.sale_date)) throw new Error("Unexpected sale date format.");
  return {
    id: safe(String(s.id)),
    title: safe(s.title),
    price: s.price,
    currency: safe(s.currency),
    priceConfirmed: s.price_confirmed === true,
    soldOn: s.sale_date,
    cardId: safeOrNull(s.ucid),
    cardNumber: safeOrNull(s.card_number),
    printRun: s.print_run ?? null,
    season: safeOrNull(s.season),
    grader: safeOrNull(s.grader),
    grade: safeOrNull(s.grade),
  };
}

export interface Allowance {
  /** Sales rows left today. */
  remaining: number;
  resetsAt: Date | null;
}

function readAllowance(headers: Headers): Allowance | null {
  const remaining = headers.get("x-ratelimit-remaining");
  if (remaining === null || !Number.isFinite(Number(remaining))) return null;
  const reset = Number(headers.get("x-ratelimit-reset"));
  return { remaining: Number(remaining), resetsAt: reset ? new Date(reset * 1000) : null };
}

export class DailyLimitError extends Error {
  readonly resetsAt: Date | null;
  constructor(resetsAt: Date | null) {
    super("Today's sales allowance is used up.");
    this.resetsAt = resetsAt;
  }
}

/** The Card API. eBay sales only in version 1. */
export class CardApiSource implements SalesSource {
  readonly #key: string;
  /** As of the latest answer. Null until the first one. */
  allowance: Allowance | null = null;

  constructor(key: string) {
    this.#key = key;
  }

  async search({ text, from, limit }: SalesQuery): Promise<SalesPage> {
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({
      q: text,
      platform: "ebay",
      date_from: from,
      sort: "date_desc",
      limit: String(limit),
    }).toString();

    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, {
        headers: { "x-market-api-key": this.#key },
        signal: AbortSignal.timeout(30_000),
      });
      this.allowance = readAllowance(res.headers) ?? this.allowance;
      if (res.ok) {
        const body = (await res.json()) as ApiResponse;
        return { sales: body.data.map(toSale), hasMore: body.pagination.has_more };
      }
      // Response bodies are never printed: only the status is safe for logs.
      if (res.status === 401) throw new Error("The Card API rejected the key (401).");
      if (res.status === 429 && this.allowance?.remaining === 0) {
        throw new DailyLimitError(this.allowance.resetsAt);
      }
      const wait = Number(res.headers.get("retry-after")) || attempt * 5;
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === 3 || wait > MAX_WAIT_SECONDS) {
        const hint = res.status === 429 ? ": asked to slow down" : "";
        throw new Error(`The Card API returned ${res.status}${hint}.`);
      }
      await new Promise((done) => setTimeout(done, wait * 1000));
    }
  }
}
