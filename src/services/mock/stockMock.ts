// stock and what services use, in localStorage. the samples follow M-07: braiding hair is low and
// runs out in about 4 days, hair nets are out. Braids uses 2 packs and ¼ tub of edge control (M-12.1);
// Wash and style has no costs yet, so it shows "Add costs"

import { AuthApiError } from '../authTypes';
import type { CostLine, NewStockItem, StockApi, StockEvent, StockItem } from '../stockTypes';
import type { StockUse } from '../jobTypes';
import { mockBusinessControls } from './businessMock';
import { mockServiceCatalog } from './serviceMock';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const KEY = 'glyfa.mock.stock';
const DAY = 86_400_000;

interface Stored extends Omit<StockItem, 'daysLeft' | 'usedIn'> {
  /** how much goes in a day, lately */
  dailyUse: number;
}

interface Store {
  items: Stored[];
  events: StockEvent[];
  costs: Record<string, CostLine[]>;
}

function seed(): Store {
  const item = (id: string, name: string, unit: string, units: string, step: number, amount: number, alertBelow: number, full: number, costEach: number, dailyUse: number, supplier: string | null = null): Stored => ({
    id,
    name,
    category: 'Hair',
    unit,
    units,
    step,
    amount,
    alertBelow,
    full,
    costEach,
    supplier,
    dailyUse,
  });
  const ago = (days: number, hour = 11) => {
    const date = new Date(Date.now() - days * DAY);
    date.setHours(hour, 0, 0, 0);
    return date.toISOString();
  };
  return {
    items: [
      item('st1', 'Braiding hair (X-pression)', 'pack', 'packs', 1, 4, 6, 24, 1500, 1, 'Balogun market'),
      item('st2', 'Edge control', 'tub', 'tubs', 0.25, 6, 2, 10, 1200, 0.25, 'Balogun market'),
      item('st3', 'Leave-in conditioner', 'bottle', 'bottles', 0.25, 2, 3, 10, 2200, 0.3),
      item('st4', 'Wig caps', 'pc', 'pcs', 1, 40, 10, 45, 100, 1),
      item('st5', 'Hair net', 'net', 'nets', 1, 0, 5, 20, 150, 0.5),
      item('st6', 'Wig glue', 'bottle', 'bottles', 0.25, 3, 1, 5, 3500, 0.25),
      item('st7', 'Relaxer', 'tub', 'tubs', 0.25, 4, 2, 6, 4000, 0.2),
    ],
    events: [
      { id: 'e1', kind: 'used', change: -2, at: ago(0, 13), service: 'Braids', customer: 'Ada', by: 'Chioma', cost: null, itemId: 'st1' } as StockEvent & { itemId: string },
      { id: 'e2', kind: 'restocked', change: 20, at: ago(17), service: null, customer: null, by: null, cost: 30000, itemId: 'st1' } as StockEvent & { itemId: string },
      { id: 'e3', kind: 'used', change: -0.25, at: ago(0, 13), service: 'Braids', customer: 'Ada', by: 'Chioma', cost: null, itemId: 'st2' } as StockEvent & { itemId: string },
    ],
    costs: {
      s1: [
        { id: 'c1', kind: 'stock', itemId: 'st1', name: '', perVisit: 2, unit: '', units: '', costEach: 0 },
        { id: 'c2', kind: 'stock', itemId: 'st2', name: '', perVisit: 0.25, unit: '', units: '', costEach: 0 },
      ],
      s2: [
        { id: 'c3', kind: 'stock', itemId: 'st6', name: '', perVisit: 0.5, unit: '', units: '', costEach: 0 },
        { id: 'c4', kind: 'stock', itemId: 'st4', name: '', perVisit: 1, unit: '', units: '', costEach: 0 },
      ],
      s3: [{ id: 'c5', kind: 'stock', itemId: 'st7', name: '', perVisit: 0.5, unit: '', units: '', costEach: 0 }],
    },
  };
}

function read(): Store {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // fall back to the samples
  }
  return seed();
}

function write(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // it just won't survive a reload
  }
}

function ownerOnly() {
  if (mockBusinessControls.getRole() === 'staff') throw new AuthApiError('forbidden', 'Only the owner can see stock');
}

const serviceName = (id: string) => mockServiceCatalog().find((service) => service.id === id)?.name ?? id;

/** a stock line carries the item's name, unit and price as they are now */
function fill(store: Store, line: CostLine): CostLine | null {
  if (line.kind === 'other') return line;
  const item = store.items.find((entry) => entry.id === line.itemId);
  return item ? { ...line, name: item.name, unit: item.unit, units: item.units, costEach: item.costEach } : null;
}

function toItem(store: Store, stored: Stored): StockItem {
  const { dailyUse, ...item } = stored;
  const usedIn = Object.entries(store.costs).flatMap(([serviceId, lines]) =>
    lines.filter((line) => line.kind === 'stock' && line.itemId === stored.id).map((line) => ({ serviceId, service: serviceName(serviceId), perVisit: line.kind === 'stock' ? line.perVisit : 0 })),
  );
  return structuredClone({ ...item, daysLeft: dailyUse > 0 && stored.amount > 0 ? Math.max(1, Math.round(stored.amount / dailyUse)) : stored.amount > 0 ? null : 0, usedIn });
}

function find(store: Store, id: string): Stored {
  const found = store.items.find((item) => item.id === id);
  if (!found) throw new AuthApiError('not-found', 'That item isn’t in your stock');
  return found;
}

const roundQuarter = (value: number) => Math.round(value * 4) / 4;

/** what a service takes from stock on each visit, for the job screens (M-20.2) */
export function mockStockUseFor(service: string): StockUse[] {
  const store = read();
  const id = mockServiceCatalog().find((entry) => entry.name === service)?.id;
  const lines = id ? (store.costs[id] ?? []) : [];
  return lines.flatMap((line) => {
    const filled = fill(store, line);
    if (!filled || filled.kind !== 'stock') return [];
    const item = store.items.find((entry) => entry.id === filled.itemId)!;
    return [{ id: filled.itemId, name: filled.name.replace(/\s*\(.*\)$/, ''), amount: filled.perVisit, unit: filled.unit, units: filled.units, step: item.step }];
  });
}

/** a finished job takes what it used (M-05.1) */
export function mockTakeStock(uses: readonly StockUse[], visit: { service: string; customer: string; by: string }) {
  const store = read();
  const at = new Date().toISOString();
  const events: StockEvent[] = [];
  const items = store.items.map((item) => {
    const use = uses.find((entry) => entry.id === item.id);
    if (!use) return item;
    events.push({ id: `e${Date.now()}-${item.id}`, kind: 'used', change: -use.amount, at, service: visit.service, customer: visit.customer, by: visit.by, cost: null, itemId: item.id } as StockEvent & { itemId: string });
    return { ...item, amount: Math.max(0, roundQuarter(item.amount - use.amount)) };
  });
  write({ ...store, items, events: [...events, ...store.events] });
}

export const mockStockApi: StockApi = {
  async listItems() {
    await wait(350);
    ownerOnly();
    const store = read();
    return store.items.map((item) => toItem(store, item));
  },

  async getItem(id) {
    await wait(300);
    ownerOnly();
    const store = read();
    const item = find(store, id);
    const events = (store.events as (StockEvent & { itemId?: string })[]).filter((event) => event.itemId === id).map(({ itemId: _itemId, ...event }) => event);
    return { item: toItem(store, item), events: structuredClone(events).sort((a, b) => b.at.localeCompare(a.at)) };
  },

  async addItem(input: NewStockItem) {
    await wait(450);
    ownerOnly();
    if (!input.name.trim()) throw new AuthApiError('server', 'Give it a name');
    const store = read();
    const item: Stored = { ...input, id: `st${Date.now()}`, name: input.name.trim(), full: Math.max(input.amount, input.alertBelow * 2), dailyUse: 0 };
    write({ ...store, items: [...store.items, item] });
    return toItem({ ...store, items: [...store.items, item] }, item);
  },

  async adjust(id, change) {
    await wait(250);
    ownerOnly();
    const store = read();
    const item = find(store, id);
    const amount = Math.max(0, roundQuarter(item.amount + change));
    const next: Store = {
      ...store,
      items: store.items.map((entry) => (entry.id === id ? { ...entry, amount } : entry)),
      events: [{ id: `e${Date.now()}`, kind: 'counted', change: amount - item.amount, at: new Date().toISOString(), service: null, customer: null, by: 'Ngozi', cost: null, itemId: id } as StockEvent & { itemId: string }, ...store.events],
    };
    write(next);
    return toItem(next, find(next, id));
  },

  async restock(id, { count, costEach }) {
    await wait(500);
    ownerOnly();
    if (!(count > 0)) throw new AuthApiError('server', 'Enter how many');
    const store = read();
    const item = find(store, id);
    const amount = roundQuarter(item.amount + count);
    const next: Store = {
      ...store,
      items: store.items.map((entry) => (entry.id === id ? { ...entry, amount, costEach: costEach > 0 ? costEach : entry.costEach, full: Math.max(entry.full, amount) } : entry)),
      events: [{ id: `e${Date.now()}`, kind: 'restocked', change: count, at: new Date().toISOString(), service: null, customer: null, by: null, cost: Math.round(count * costEach), itemId: id } as StockEvent & { itemId: string }, ...store.events],
    };
    write(next);
    return toItem(next, find(next, id));
  },

  async listCosts(serviceId) {
    await wait(300);
    ownerOnly();
    const store = read();
    return (store.costs[serviceId] ?? []).map((line) => fill(store, line)).filter((line): line is CostLine => line !== null);
  },

  async addCost(serviceId, line) {
    await wait(400);
    ownerOnly();
    const store = read();
    if (line.kind === 'stock') find(store, line.itemId);
    if (line.kind === 'other' && (!line.name.trim() || !(line.amount > 0))) throw new AuthApiError('server', 'Add a name and an amount');
    const added: CostLine = line.kind === 'stock' ? { ...line, id: `c${Date.now()}`, name: '', unit: '', units: '', costEach: 0 } : { ...line, name: line.name.trim(), id: `c${Date.now()}` };
    const existing = store.costs[serviceId] ?? [];
    // the same item again changes how much, rather than listing it twice
    const lines = line.kind === 'stock' && existing.some((entry) => entry.kind === 'stock' && entry.itemId === line.itemId) ? existing.map((entry) => (entry.kind === 'stock' && entry.itemId === line.itemId ? { ...entry, perVisit: line.perVisit } : entry)) : [...existing, added];
    const next = { ...store, costs: { ...store.costs, [serviceId]: lines } };
    write(next);
    return lines.map((entry) => fill(next, entry)).filter((entry): entry is CostLine => entry !== null);
  },

  async removeCost(serviceId, lineId) {
    await wait(300);
    ownerOnly();
    const store = read();
    const lines = (store.costs[serviceId] ?? []).filter((line) => line.id !== lineId);
    const next = { ...store, costs: { ...store.costs, [serviceId]: lines } };
    write(next);
    return lines.map((entry) => fill(next, entry)).filter((entry): entry is CostLine => entry !== null);
  },
};
