// M-07 stock and M-12 cost per service. only owners see costs and margins

export const stockCopy = {
  title: 'Stock',
  /** "24 items · worth about ₦186,000" */
  summary: (count: number, worth: string) => `${count} ${count === 1 ? 'item' : 'items'} · worth about ${worth}`,
  add: 'Add',
  filters: { all: 'All', low: (n: number) => `Low · ${n}`, out: (n: number) => `Out · ${n}` },
  filterLabel: 'Show',
  lowTitle: (n: number) => `${n} ${n === 1 ? 'item is' : 'items are'} running low`,
  /** "Braiding hair runs out in about 4 days" */
  lowLine: (name: string, days: string) => `${name} runs out in ${days}`,
  see: 'See',
  low: 'Low',
  out: 'Out',
  /** "About 4 days" */
  daysLeft: (text: string) => text.charAt(0).toUpperCase() + text.slice(1),
  zeroLeft: '0 left',
  empty: 'Nothing in stock yet. Add what you use, and jobs take from it as they finish.',
  emptyFilter: 'Nothing here.',
  loadFailed: 'We could not load your stock.',
  retry: 'Try again',
  failed: 'That didn’t work',
  shopping: {
    title: 'Shopping list',
    /** "20 packs braiding hair, 6 conditioner. About ₦52,000." */
    text: (list: string, total: string) => `${list}. About ${total}.`,
    share: 'Share list on WhatsApp',
    message: (list: string) => `Shopping list: ${list}.`,
  },
  item: {
    back: 'Stock',
    inStock: 'In stock',
    /** "Alert me below 6 packs" */
    alert: (amount: string) => `Alert me below ${amount}`,
    less: (unit: string) => `One ${unit} less`,
    more: (unit: string) => `One ${unit} more`,
    costPer: (unit: string) => `Cost per ${unit}`,
    supplier: 'Supplier',
    noSupplier: 'Not set',
    usedIn: 'Used in',
    notUsed: 'No service uses it yet. Add it to a service’s costs.',
    /** "Braids · 2 per visit" first, then "Kids cornrows · 1" */
    usedPill: (service: string, amount: string, first: boolean) => (first ? `${service} · ${amount} per visit` : `${service} · ${amount}`),
    recent: 'Recent',
    noHistory: 'Nothing has happened to it yet.',
    /** "Braids · Ada" */
    used: (service: string, customer: string | null) => (customer ? `${service} · ${customer}` : service),
    /** "Today, Chioma" */
    usedLine: (when: string, by: string | null) => (by ? `${when}, ${by}` : when),
    restocked: 'Restocked',
    /** "12 Dec · ₦30,000" */
    restockedLine: (when: string, cost: string | null) => (cost ? `${when} · ${cost}` : when),
    counted: 'Counted',
    left: (amount: string) => `${amount} left`,
    rate: (days: string) => `${days.charAt(0).toUpperCase() + days.slice(1)} at this rate`,
    noRate: 'Not used lately',
    restock: 'Restock',
    counted_: 'Count updated.',
  },
  restock: {
    title: (name: string) => `Restock ${name.replace(/\s*\(.*\)$/, '').toLowerCase()}`,
    howMany: 'How many',
    costEach: 'Cost each',
    willHave: (amount: string) => `You’ll have ${amount}`,
    expense: 'Saved as a stock expense',
    add: (amount: string) => `Add ${amount}`,
    needCount: 'Enter how many.',
    done: (amount: string, name: string) => `${amount} of ${name.replace(/\s*\(.*\)$/, '').toLowerCase()} added.`,
  },
  addItem: {
    title: 'Add to stock',
    name: 'What is it?',
    namePlaceholder: 'e.g. hair spray',
    unit: 'Counted in',
    units: { pack: ['pack', 'packs'], bottle: ['bottle', 'bottles'], tub: ['tub', 'tubs'], pc: ['pc', 'pcs'], box: ['box', 'boxes'] } as Record<string, [string, string]>,
    amount: 'How many now',
    alert: 'Alert me below',
    cost: 'Cost each',
    supplier: 'Supplier (optional)',
    save: 'Add to stock',
    needName: 'Give it a name.',
    done: (name: string) => `${name} added to stock.`,
  },
};

export const costCopy = {
  back: 'Services',
  /** "₦8,000 · 180 min" */
  summary: (price: string, minutes: number) => `${price} · ${minutes} min`,
  keepAbout: 'You keep about',
  /** "₦3,500 · 44%" */
  keepValue: (amount: string, percent: number) => `${amount} · ${percent}%`,
  perVisit: 'per visit',
  materials: 'Materials',
  commission: 'Commission',
  youKeep: 'You keep',
  uses: 'What a visit uses',
  fromStock: 'From your stock',
  /** "2 packs × ₦1,500" */
  lineMath: (amount: string, each: string) => `${amount} × ${each}`,
  oneOff: 'One-off cost',
  oldAmount: 'Materials (one amount)',
  oldAmountLine: 'Set before costs came from stock',
  remove: (name: string) => `Remove ${name}`,
  add: 'Add a material or other cost',
  noCosts: 'No costs yet. Add what a visit uses to see what you keep.',
  /** "Commission changes with who does it. This uses Chioma’s 15%. See margin by person in Commission." */
  note: (name: string, rate: string) => `Commission changes with who does it. This uses ${name}’s ${rate}. See margin by person in Commission.`,
  noteOwner: 'Only you do this service, so there’s no commission.',
  commissionLink: 'Commission',
  addSheet: {
    title: 'Add a material',
    search: 'Search your stock',
    /** "₦2,200 a bottle · 2 left" */
    itemLine: (cost: string, unit: string, left: string) => `${cost} ${unit === 'pc' ? 'each' : `a ${unit}`} · ${left}`,
    left: (amount: string) => `${amount} left`,
    outLeft: 'out',
    perVisit: 'How much per visit',
    /** "= ₦1,100" */
    equals: (amount: string) => `= ${amount}`,
    /** "Not in stock? Add it to Stock, or add a one-off cost" */
    notInStock: 'Not in stock?',
    toStock: 'Add it to Stock',
    or: ', or',
    oneOffLink: 'add a one-off cost',
    fromStockLink: 'Pick from your stock instead',
    oneOffName: 'What is it?',
    oneOffPlaceholder: 'e.g. towel wash',
    oneOffAmount: 'Cost per visit',
    add: (service: string) => `Add to ${service}`,
    noStock: 'Nothing in stock matches.',
    pickOne: 'Pick something from your stock.',
    needOneOff: 'Add a name and an amount.',
    added: (name: string) => `${name} added.`,
  },
  removed: (name: string) => `${name} removed.`,
  keep: {
    title: 'What you keep',
    line: 'Per visit, after materials and commission',
    sort: 'Sort',
    highest: 'Highest first',
    lowest: 'Lowest first',
    addCosts: 'Add costs',
    /** "Weave keeps about a quarter. Check the hair cost or the price." */
    lowNote: (service: string, share: string) => `${service} keeps about ${share}. Check what it uses or the price.`,
    open: (service: string) => `${service} costs`,
    link: 'What you keep',
    linkLine: 'Each service after materials and commission',
    empty: 'Add a service to see what you keep.',
    loadFailed: 'We could not load your services.',
  },
};

/** "a quarter", "a third", "about half" */
export function shareText(percent: number): string {
  if (percent <= 15) return 'very little';
  if (percent <= 28) return 'a quarter';
  if (percent <= 38) return 'a third';
  return 'under half';
}
