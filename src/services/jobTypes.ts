// a visit's job from the owner's side (M-20, M-05): starting it, what it uses from stock, extras,
// finishing it, and the customer confirming it. staff start and finish only their own jobs.
// money is whole naira, times are ISO 8601

export type PaidBy = 'transfer' | 'cash' | 'pos' | 'not-yet';

/** something the job takes from stock when it's finished */
export interface StockUse {
  id: string;
  name: string;
  amount: number;
  /** "pack" / "packs" */
  unit: string;
  units: string;
  /** what one tap of the stepper adds: 1 for packs, 0.25 for a tub */
  step: number;
}

/** an extra service or item added during the job */
export interface JobExtra {
  id: string;
  name: string;
  price: number;
}

export type IssueReason = 'price' | 'not-finished' | 'not-happy' | 'not-there';

/** the customer said something's wrong (C-12.2). the job stays open until it's sorted out */
export interface JobIssue {
  reasons: IssueReason[];
  note: string;
  at: string;
}

export interface Job {
  startedAt: string;
  /** the service's price when the job started */
  price: number;
  extras: JobExtra[];
  stock: StockUse[];
  finishedAt: string | null;
  paidBy: PaidBy | null;
  /** when the customer was asked to confirm. null when the owner didn't ask */
  sentAt: string | null;
  /** one reminder */
  remindedAt: string | null;
  confirmedAt: string | null;
  /** 'timeout': no answer in 48 hours, so it counts as confirmed */
  confirmedBy: 'customer' | 'timeout' | null;
  issue: JobIssue | null;
}

export interface FinishInput {
  paidBy: PaidBy;
  /** ask the customer to confirm on WhatsApp */
  askToConfirm: boolean;
}

export interface JobApi {
  /** M-20.1. from 15 minutes before the start; 'forbidden' for staff on someone else's job */
  startJob(visitId: string): Promise<Job>;
  /** M-20.2 Edit: what comes out of stock when it's finished */
  setStock(visitId: string, stock: StockUse[]): Promise<Job>;
  addExtra(visitId: string, extra: Omit<JobExtra, 'id'>): Promise<Job>;
  removeExtra(visitId: string, extraId: string): Promise<Job>;
  /** M-05.1. takes the stock and, if asked, sends the customer the confirm link */
  finishJob(visitId: string, input: FinishInput): Promise<Job>;
  /** M-05.2. asks a customer who wasn't asked at the finish */
  askToConfirm(visitId: string): Promise<Job>;
  /** M-05.2. once */
  remind(visitId: string): Promise<Job>;
}
