// TODO(backend): no commission per person in Swagger yet, only one % on each service. these are
// the shapes the M-36 screens need. owner only: staff never see rates, other people's pay or margins

export type CommissionKind = 'percent' | 'fixed';

/** one person's rate for every service they do */
export interface CommissionRate {
  kind: CommissionKind;
  /** percent of the price, or whole naira per visit. null = the default for everyone (always a percent) */
  value: number | null;
  /** services with their own rate, same kind. the rest use `value` */
  serviceRates: Record<string, number>;
}

export interface CommissionPerson extends CommissionRate {
  memberId: string;
  name: string;
  /** the owner earns no commission */
  role: 'owner' | 'staff';
  title?: string;
  /** what they do */
  services: CommissionService[];
}

export interface CommissionService {
  id: string;
  name: string;
  price: number;
  /** naira per visit */
  materials: number;
}

export interface CommissionSettings {
  /** null when the plan isn't known */
  planName: string | null;
  defaultPercent: number;
  people: CommissionPerson[];
}

export interface ServiceMargins {
  /** last 30 days, worked out with the rates each visit was done at */
  margin: number;
  commissionPaid: number;
  visits: number;
}

export interface CommissionApi {
  getCommission(): Promise<CommissionSettings>;
  /** new visits only, like every change here. past margins keep the rate they had */
  setDefaultPercent(percent: number): Promise<CommissionSettings>;
  setPersonRate(memberId: string, rate: CommissionRate): Promise<CommissionSettings>;
  getServiceMargins(serviceId: string): Promise<ServiceMargins>;
}
