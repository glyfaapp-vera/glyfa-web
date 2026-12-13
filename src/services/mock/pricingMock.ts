// today's plans, as in the pricing design (landing .fig node 1476:10992), until the backend
// serves them. change prices here, not on the page

import type { Pricing, PricingApi } from '../pricingTypes';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const MOCK_PRICING: Pricing = {
  extraMessages: { price: 600, bundle: 100 },
  plans: [
    {
      id: 'solo',
      audience: 'owner',
      name: 'Solo',
      tagline: 'For the owner working alone',
      monthlyPrice: 2500,
      quarterlyDiscountPercent: null,
      trialDays: 7,
      highlighted: false,
      features: [
        'Unlimited bookings, with a calendar, booking link and QR code',
        'Service catalogue and deposits, on or off',
        'Records, stock, money owed and income statement',
        '150 WhatsApp and SMS messages a month',
        'Margin per service',
        'Chat support',
      ],
      action: 'trial',
    },
    {
      id: 'team',
      audience: 'owner',
      name: 'Team',
      tagline: 'Owner plus up to 5 staff',
      monthlyPrice: 7500,
      quarterlyDiscountPercent: 10,
      trialDays: 7,
      highlighted: true,
      features: [
        'Everything in Solo',
        'Up to 5 staff accounts, each seeing only their own bookings',
        'A calendar for each staff member',
        'Margin report and staff commission',
        '600 WhatsApp and SMS messages a month',
        'Chat support',
      ],
      action: 'trial',
    },
    {
      id: 'studio',
      audience: 'owner',
      name: 'Studio',
      tagline: 'Owner plus up to 20 staff',
      monthlyPrice: 15000,
      quarterlyDiscountPercent: 10,
      trialDays: 7,
      highlighted: false,
      features: [
        'Everything in Team',
        'Up to 20 staff accounts',
        'Payments matched against your bank and POS',
        '2,000 WhatsApp and SMS messages a month',
        'Priority chat support',
      ],
      action: 'trial',
    },
    {
      id: 'pilot',
      audience: 'partner',
      name: 'Pilot',
      tagline: 'Selected lenders, insurers and funders',
      monthlyPrice: null,
      priceLabel: 'Free',
      quarterlyDiscountPercent: null,
      note: 'Until the month-six review.',
      highlighted: false,
      features: ['3 team members', '3 products with published requirements', '200 invitations a month', 'Shared profile review', 'Request more evidence', 'Chat support'],
      action: 'apply',
    },
    {
      id: 'standard',
      audience: 'partner',
      name: 'Standard',
      tagline: 'Lenders, insurers and suppliers',
      monthlyPrice: 25000,
      quarterlyDiscountPercent: 10,
      perProfileFee: 1000,
      highlighted: true,
      features: ['5 team members', '10 products with published requirements', '500 invitations a month', 'Aggregate export', 'Outcome recording', 'Chat support'],
      action: 'subscribe',
    },
    {
      id: 'programme',
      audience: 'partner',
      name: 'Programme',
      tagline: 'Funders and programmes',
      monthlyPrice: 100000,
      quarterlyDiscountPercent: 10,
      highlighted: false,
      features: ['10 team members', 'Programme overview, with trade and women-led reporting', 'Aggregate export', 'Sponsor owners’ plans', 'Chat support'],
      action: 'subscribe',
    },
    {
      id: 'enterprise',
      audience: 'partner',
      name: 'Enterprise',
      tagline: 'Large institutions',
      monthlyPrice: null,
      priceLabel: 'Custom',
      quarterlyDiscountPercent: null,
      note: 'Annual contract. Profile fee negotiated.',
      highlighted: false,
      features: ['Unlimited team members and products', 'Invitations set to your needs', 'Integration with your system', 'Sponsor owners’ plans', 'Priority chat support'],
      action: 'contact',
    },
  ],
};

export const mockPricingApi: PricingApi = {
  async getPricing() {
    await wait(400);
    return structuredClone(MOCK_PRICING);
  },
};
