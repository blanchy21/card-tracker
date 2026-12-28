/** One completed sale, in our own shape, whoever supplied it. */
export interface Sale {
  id: string;
  title: string;
  /** Null when the supplier does not know what was paid. */
  price: number | null;
  currency: string;
  priceConfirmed: boolean;
  /** YYYY-MM-DD */
  soldOn: string;
  /** Supplier's exact-card id. Null when they are not sure. */
  cardId: string | null;
  cardNumber: string | null;
  printRun: number | null;
  season: string | null;
  grader: string | null;
  grade: string | null;
}

export interface SalesQuery {
  text: string;
  /** YYYY-MM-DD */
  from: string;
  limit: number;
}

export interface SalesPage {
  sales: Sale[];
  /** True when more sales matched than were returned. */
  hasMore: boolean;
}

/** Everything else depends on this, so the supplier can be swapped. */
export interface SalesSource {
  search(query: SalesQuery): Promise<SalesPage>;
}
