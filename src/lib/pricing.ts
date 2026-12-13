import type { Plan } from '@/services/pricingTypes';

// the sums behind the pricing cards. a quarter is three months less the plan's discount,
// rounded to whole naira

export function quarterlyPrice(plan: Plan): number | null {
  if (plan.monthlyPrice === null || plan.quarterlyDiscountPercent === null) return null;
  return Math.round(plan.monthlyPrice * 3 * (1 - plan.quarterlyDiscountPercent / 100));
}

/** what paying a quarter at once saves against three monthly payments */
export function quarterlySaving(plan: Plan): number | null {
  const quarter = quarterlyPrice(plan);
  return quarter === null || plan.monthlyPrice === null ? null : plan.monthlyPrice * 3 - quarter;
}

/**
 * the discount the switch offers, if every plan with one shares it, and those plans.
 * null when no plan has a quarterly price (the page then has no switch)
 */
export function sharedQuarterlyDiscount(plans: readonly Plan[]): { percent: number; plans: Plan[] } | null {
  const discounted = plans.filter((plan) => quarterlyPrice(plan) !== null);
  const percents = new Set(discounted.map((plan) => plan.quarterlyDiscountPercent));
  if (discounted.length === 0 || percents.size !== 1) return null;
  return { percent: discounted[0]!.quarterlyDiscountPercent!, plans: discounted };
}
