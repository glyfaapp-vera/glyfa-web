// pure rules for the service catalogue, kept out of components so they're testable

import type { ServiceDraft } from '@/services/serviceTypes';

export const DURATION_OPTIONS = [30, 45, 60, 90, 120, 180, 240] as const;
export const BUFFER_OPTIONS = [0, 10, 15, 30] as const;
export const PRICE_STEP = 500;
export const MAX_PRICE = 10_000_000;

const naira = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 });

/** 8000 -> "₦8,000" */
export function formatNaira(amount: number): string {
  return `₦${naira.format(Math.round(amount))}`;
}

/** what the customer pays up front, in naira. 0 when there's no deposit */
export function depositAmount(draft: Pick<ServiceDraft, 'price' | 'depositMode' | 'depositKind' | 'depositValue'>): number {
  if (draft.depositMode === 'none') return 0;
  if (draft.depositKind === 'percent') return Math.round((draft.price * draft.depositValue) / 100);
  return Math.min(draft.depositValue, draft.price);
}

/** price less materials and staff commission */
export function amountKept(draft: Pick<ServiceDraft, 'price' | 'materials' | 'commissionPercent'>): number {
  return draft.price - draft.materials - Math.round((draft.price * draft.commissionPercent) / 100);
}

/** whole percent of the price kept. 0 for a free service */
export function marginPercent(draft: Pick<ServiceDraft, 'price' | 'materials' | 'commissionPercent'>): number {
  if (draft.price <= 0) return 0;
  return Math.round((amountKept(draft) / draft.price) * 100);
}

/** a service can't be saved without a name, a time and a price (M-10) */
export function basicsMissing(draft: Pick<ServiceDraft, 'name' | 'price' | 'minutes'>): boolean {
  return !draft.name.trim() || draft.price <= 0 || draft.minutes <= 0;
}

/** "Deposit required ₦2,000", "Deposit optional ₦900", "No deposit" */
export function depositLabel(draft: Pick<ServiceDraft, 'price' | 'depositMode' | 'depositKind' | 'depositValue'>): string {
  if (draft.depositMode === 'none') return 'No deposit';
  return `Deposit ${draft.depositMode} ${formatNaira(depositAmount(draft))}`;
}

/** "180 min · ₦8,000. Deposit required ₦2,000. Margin 43%." for the services list */
export function serviceSummary(draft: ServiceDraft): string {
  return `${draft.minutes} min · ${formatNaira(draft.price)}. ${depositLabel(draft)}. Margin ${marginPercent(draft)}%.`;
}
