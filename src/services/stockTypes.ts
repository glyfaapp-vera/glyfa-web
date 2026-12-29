// stock (M-07) and what each service uses from it (M-12). only owners see costs and margins.
// amounts can be fractions, a quarter tub. money is whole naira, times ISO 8601

export interface StockItem {
  id: string;
  name: string;
  /** "Hair": groups the chips on the list */
  category: string | null;
  /** "pack" / "packs" */
  unit: string;
  units: string;
  /** the smallest amount a visit can use: 1, or 0.25 for a tub */
  step: number;
  amount: number;
  /** "Alert me below 6 packs" */
  alertBelow: number;
  /** a full shelf, for the level bar: what it was after the last restock */
  full: number;
  costEach: number;
  supplier: string | null;
  /** at the recent rate. null when it isn't being used */
  daysLeft: number | null;
  /** the services that take it, and how much a visit */
  usedIn: { serviceId: string; service: string; perVisit: number }[];
}

export type StockLevel = 'ok' | 'low' | 'out';

export interface StockEvent {
  id: string;
  kind: 'used' | 'restocked' | 'counted';
  /** + for stock in, − for stock out */
  change: number;
  at: string;
  /** "Braids · Ada" for a visit */
  service: string | null;
  customer: string | null;
  /** who did the visit, or counted */
  by: string | null;
  /** what a restock cost */
  cost: number | null;
}

/** one thing a visit costs (M-12.1): from stock, or a one-off amount */
export type CostLine =
  | { id: string; kind: 'stock'; itemId: string; name: string; perVisit: number; unit: string; units: string; costEach: number }
  | { id: string; kind: 'other'; name: string; amount: number };

export interface NewStockItem {
  name: string;
  category: string | null;
  unit: string;
  units: string;
  step: number;
  amount: number;
  alertBelow: number;
  costEach: number;
  supplier: string | null;
}

export interface StockApi {
  /** owner only */
  listItems(): Promise<StockItem[]>;
  getItem(id: string): Promise<{ item: StockItem; events: StockEvent[] }>;
  addItem(item: NewStockItem): Promise<StockItem>;
  /** the − and + on the item: a count, not a sale */
  adjust(id: string, change: number): Promise<StockItem>;
  /** M-07.3. saved as a stock expense */
  restock(id: string, input: { count: number; costEach: number }): Promise<StockItem>;
  /** M-12.1 */
  listCosts(serviceId: string): Promise<CostLine[]>;
  addCost(serviceId: string, line: Omit<Extract<CostLine, { kind: 'stock' }>, 'id' | 'name' | 'unit' | 'units' | 'costEach'> | Omit<Extract<CostLine, { kind: 'other' }>, 'id'>): Promise<CostLine[]>;
  removeCost(serviceId: string, lineId: string): Promise<CostLine[]>;
}

/** the total a visit costs, for the service's materials */
export function costTotal(lines: readonly CostLine[]): number {
  return Math.round(lines.reduce((sum, line) => sum + (line.kind === 'stock' ? line.perVisit * line.costEach : line.amount), 0));
}
