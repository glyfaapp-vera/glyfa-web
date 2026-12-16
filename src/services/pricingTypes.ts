// the plans on the landing page's pricing section. owner and partner plans come in one list.
// the app works out quarterly prices and savings from these numbers; nothing on the page is typed in

export type PlanAudience = 'owner' | 'partner';

/** what the plan's button does; the page picks the wording */
export type PlanAction = 'trial' | 'apply' | 'subscribe' | 'contact';

export interface Plan {
  id: string;
  audience: PlanAudience;
  name: string;
  /** the line under the name, e.g. "Owner plus up to 5 staff" */
  tagline: string;
  /** whole naira a month; null when there's no set price (free or custom) */
  monthlyPrice: number | null;
  /** shown instead of a price when monthlyPrice is null, e.g. "Free", "Custom" */
  priceLabel?: string;
  /** percent off when paying a quarter at once; null when the plan is monthly only */
  quarterlyDiscountPercent: number | null;
  /** whole naira for each business profile a partner opens, on top of the monthly price */
  perProfileFee?: number;
  /** free days before the first charge */
  trialDays?: number;
  /** the line under a price that isn't worked out from numbers, e.g. "Until the month-six review." */
  note?: string;
  /** the plan the page draws attention to (the yellow-to-teal card) */
  highlighted: boolean;
  features: string[];
  action: PlanAction;
}

export interface Pricing {
  plans: Plan[];
  /** messages over the monthly allowance: `price` naira per `bundle` messages */
  extraMessages: { price: number; bundle: number };
}

export interface PricingApi {
  getPricing(): Promise<Pricing>;
}
