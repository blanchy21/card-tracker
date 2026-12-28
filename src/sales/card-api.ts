import type { Sale, SalesPage, SalesQuery, SalesSource } from "./source.ts";

const ENDPOINT = "https://www.thecardapi.com/api/v1/market/sales";
const MAX_WAIT_SECONDS = 60;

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

function toSale(s: ApiSale): Sale {
  return {
    id: s.id,
    title: s.title,
    price: s.price,
    currency: s.currency,
    priceConfirmed: s.price_confirmed === true,
    soldOn: s.sale_date,
    cardId: s.ucid ?? null,
    cardNumber: s.card_number ?? null,
    printRun: s.print_run ?? null,
    season: s.season ?? null,
    grader: s.grader ?? null,
    grade: s.grade ?? null,
  };
}

/** The Card API. eBay sales only in version 1. */
export class CardApiSource implements SalesSource {
  readonly #key: string;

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
        signal: AbortSignal.timeout(60_000),
      });
      if (res.ok) {
        const body = (await res.json()) as ApiResponse;
        return { sales: body.data.map(toSale), hasMore: body.pagination.has_more };
      }
      // Response bodies are never printed: only the status is safe for logs.
      if (res.status === 401) throw new Error("The Card API rejected the key (401).");
      const wait = Number(res.headers.get("retry-after")) || attempt * 5;
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt === 3 || wait > MAX_WAIT_SECONDS) {
        const hint = res.status === 429 ? ": daily allowance used, or asked to slow down" : "";
        throw new Error(`The Card API returned ${res.status}${hint}.`);
      }
      await new Promise((done) => setTimeout(done, wait * 1000));
    }
  }
}
