import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BeamDivider } from '@/components/effects/BeamDivider';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { ProgressiveImage } from '@/components/effects/ProgressiveImage';
import { ShineBorder } from '@/components/effects/ShineBorder';
import { starNavigate } from '@/components/effects/StarTransition';
import { TweenNumber } from '@/components/effects/TweenNumber';
import { Button } from '@/components/ui/Button';
import { Skeleton, SkeletonLine, useSkeletonTiming } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { PRICING_BACKDROP_MOBILE_URL, PRICING_BACKDROP_URL } from '@/data/assets';
import { naira, pricingCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { quarterlyPrice, quarterlySaving, sharedQuarterlyDiscount } from '@/lib/pricing';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { pricingApi, type Plan, type Pricing } from '@/services/pricingApi';
import { Reveal } from './RevealTag';
import './landing.css';

// sizes from "Pricing" in the landing .fig (node 1476:10992, 1440 x 1920). the plans come
// from pricingApi (mock until the backend serves GET /plans); every price line is worked out

type Size = 'owner' | 'partner';

// the light round each card's edge: brand yellow and cyan on the highlighted cards (cyan
// shows against the olive top, yellow against the teal bottom), soft silver on the dark ones
const SHINE_HIGHLIGHT = ['#eeff00', '#00f0ff'] as const;
const SHINE_DARK = 'rgb(255 255 255 / 0.6)';
// every card loops at its own speed and from its own point, so a row never moves in step
const shineTiming = (index: number) => ({ duration: 12 + ((index * 1.7) % 4), offset: index * 2.9 });

// owner cards are 450 wide with 36px padding; partner cards 335 with 28. min heights, so a
// plan with more features than the design grows instead of spilling out
const SIZES = {
  owner: {
    card: 'w-[450px] min-h-[600px] p-9',
    name: 'text-[22px] leading-[27px]',
    tagline: 'mt-1.5 text-[14px] leading-[17px]',
    price: 'mt-6',
    amount: 'text-[64px] leading-[83px]',
    per: 'mb-[16px] text-[15px]',
    note: 'mt-1 text-[14px] leading-[17px]',
    divider: 'my-6',
    feature: 'text-[14px] leading-[22px]',
    button: 'h-[52px] lg:h-[52px]',
  },
  partner: {
    card: 'w-[335px] min-h-[600px] p-7',
    name: 'text-[20px] leading-[24px]',
    tagline: 'mt-1.5 text-[13px] leading-[16px]',
    price: 'mt-5',
    amount: 'text-[48px] leading-[62px]',
    per: 'mb-[12px] text-[14px]',
    note: 'mt-1 text-[13px] leading-[16px]',
    divider: 'mt-5 mb-[21px]',
    feature: 'text-[13px] leading-[21px]',
    button: 'h-12 lg:h-12',
  },
} as const;

// the first owner card's features sit 11px apart in the design, the others' 14; partners' 12
const featureGap = (size: Size, index: number) => (size === 'partner' ? 'gap-3' : index === 0 ? 'gap-[11px]' : 'gap-3.5');

/** the line under the price */
function priceNote(plan: Plan, byQuarter: boolean) {
  if (plan.monthlyPrice === null) return plan.note ?? '';
  const parts: string[] = [];
  if (plan.perProfileFee) parts.push(pricingCopy.perProfile(plan.perProfileFee));
  const quarter = quarterlyPrice(plan);
  const saving = quarterlySaving(plan);
  if (quarter !== null && saving !== null) {
    parts.push(byQuarter ? pricingCopy.billedQuarterly(saving) : pricingCopy.orQuarterly(quarter, saving));
  } else {
    parts.push(pricingCopy.billedMonthly);
    if (plan.trialDays) parts.push(pricingCopy.freeDays(plan.trialDays));
  }
  return parts.join(' ');
}

function actionLabel(plan: Plan) {
  switch (plan.action) {
    case 'trial':
      return pricingCopy.actions.trial(plan.trialDays ?? 0);
    case 'apply':
      return pricingCopy.actions.apply(plan.name);
    case 'subscribe':
      return pricingCopy.actions.subscribe;
    case 'contact':
      return pricingCopy.actions.contact;
  }
}

// TODO(partners): "apply" and "subscribe" need the partner pages, which aren't built yet.
// trials go to sign-up; nothing is charged from the landing page
function runAction(plan: Plan) {
  if (plan.action === 'trial') starNavigate('/signup');
  else if (plan.action === 'contact') starNavigate('/contact');
}

function Check() {
  return (
    <svg aria-hidden="true" viewBox="0 0 22 22" className="size-[22px] shrink-0">
      <circle cx="11" cy="11" r="11" fill="rgb(255 255 255 / 0.14)" />
      <path d="M7.6 11.2 9.9 13.4 14.4 8.6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SavePill({ percent, light }: { percent: number; light: boolean }) {
  return (
    <span
      className={cn(
        'font-montserrat flex h-[29px] shrink-0 items-center rounded-full border border-white/25 px-[13px] text-[12px] font-semibold',
        light ? 'bg-white text-[#121214]' : 'bg-white/[0.12] text-white',
      )}
    >
      {pricingCopy.savePill(percent)}
    </span>
  );
}

const cardSurface = (highlighted: boolean): CSSProperties =>
  highlighted
    ? { backgroundImage: 'linear-gradient(to bottom, rgb(238 255 0 / 0.5), rgb(0 119 130 / 0.5))' }
    : { backgroundColor: 'rgb(255 255 255 / 0.1)' };

interface PlanCardProps {
  plan: Plan;
  size: Size;
  /** the quarterly switch is on */
  quarterly: boolean;
  /** its place in the row */
  index: number;
  /** its place on the page, for the shine's timing */
  shineIndex: number;
  /** blur what's behind: only worth it over the photo (desktop owner cards) */
  frost?: boolean;
  className?: string;
}

function PlanCard({ plan, size, quarterly, index, shineIndex, frost = false, className }: PlanCardProps) {
  const s = SIZES[size];
  const quarter = quarterlyPrice(plan);
  const byQuarter = quarterly && quarter !== null;
  const amount = byQuarter ? quarter : plan.monthlyPrice;
  return (
    <article
      className={cn('price-card font-montserrat relative flex flex-col rounded-[11px] text-white', frost && 'price-card-frost', s.card, className)}
      style={cardSurface(plan.highlighted)}
    >
      <ShineBorder color={plan.highlighted ? SHINE_HIGHLIGHT : SHINE_DARK} width={plan.highlighted ? 1.5 : 1} {...shineTiming(shineIndex)} />
      <div className="flex items-center justify-between gap-3">
        <h3 className={cn('font-semibold', s.name)}>{plan.name}</h3>
        {quarter !== null && plan.quarterlyDiscountPercent !== null && <SavePill percent={plan.quarterlyDiscountPercent} light={plan.highlighted} />}
      </div>
      <p className={cn('text-white/70', s.tagline)}>{plan.tagline}</p>

      <div className={s.price}>
        <p className="flex items-end gap-1.5">
          {amount === null ? (
            <span className={cn('font-serif', s.amount)}>{plan.priceLabel}</span>
          ) : (
            <>
              <TweenNumber value={amount} format={naira} className={cn('font-serif', s.amount)} />
              <span className={cn('leading-none font-medium text-white/65', s.per)}>{byQuarter ? pricingCopy.perQuarter : pricingCopy.perMonth}</span>
            </>
          )}
        </p>
        <p className={cn('text-white/65', s.note)}>{priceNote(plan, byQuarter)}</p>
      </div>

      <hr className={cn('h-px border-0 bg-white/[0.14]', s.divider)} />

      <ul className={cn('flex flex-col', featureGap(size, index))}>
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3">
            <Check />
            <span className={cn('text-white/[0.88]', s.feature)}>{feature}</span>
          </li>
        ))}
      </ul>

      <Button
        fullWidth
        variant="outline"
        onClick={() => runAction(plan)}
        spotColor={plan.highlighted ? '#eeff00' : '#ffffff'}
        className={cn(
          'font-montserrat mt-auto rounded-full text-[15px] shadow-none active:translate-y-0.5 lg:text-[15px]',
          s.button,
          plan.highlighted
            ? 'border-0 bg-white text-[#121214]'
            : 'border border-white/[0.22] bg-black/45 text-white transition-colors hover:text-[#121214]',
        )}
      >
        {actionLabel(plan)}
      </Button>
    </article>
  );
}

/** an empty card the same size as a real one, while plans load */
function CardSkeleton({ size, className }: { size: Size; className?: string }) {
  const s = SIZES[size];
  return (
    <div className={cn('price-card relative flex flex-col gap-4 rounded-[11px]', s.card, className)} style={cardSurface(false)}>
      <SkeletonLine width="35%" className="h-5" />
      <SkeletonLine width="60%" />
      <SkeletonLine width="55%" className="mt-4 h-12 rounded-[10px]" />
      <SkeletonLine width="70%" />
      <div className="mt-6 flex flex-col gap-4">
        {[80, 65, 75, 55, 60].map((width) => (
          <SkeletonLine key={width} width={`${width}%`} />
        ))}
      </div>
      <SkeletonLine className="mt-auto h-12" />
    </div>
  );
}

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; pricing: Pricing };

function usePricing() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const fetchPricing = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', pricing: await pricingApi.getPricing() });
    } catch {
      setLoad({ status: 'failed' });
    }
  }, []);
  useEffect(() => {
    void fetchPricing();
  }, [fetchPricing]);
  return { load, retry: fetchPricing };
}

/** the plans split by who they're for, and the switch's discount (null: no switch) */
function usePlans(load: Load) {
  return useMemo(() => {
    const plans = load.status === 'ready' ? load.pricing.plans : [];
    const owners = plans.filter((plan) => plan.audience === 'owner');
    return {
      owners,
      partners: plans.filter((plan) => plan.audience === 'partner'),
      // the label names the owner plans, as drawn; the switch moves every plan with a quarterly price
      ownerDiscount: sharedQuarterlyDiscount(owners),
      footnote: load.status === 'ready' ? pricingCopy.footnote(load.pricing.extraMessages) : '',
    };
  }, [load]);
}

function BillingSwitch({ percent, names, quarterly, onChange, className }: { percent: number; names: string[]; quarterly: boolean; onChange: (on: boolean) => void; className?: string }) {
  const label = pricingCopy.switchLabel(percent, names);
  return (
    <label className={cn('font-montserrat flex cursor-pointer items-center gap-3 text-[15px] leading-none font-medium text-white/90', className)}>
      <Switch checked={quarterly} onChange={onChange} label={label} size="glass" tone="dark" />
      <span aria-hidden="true">{label}</span>
    </label>
  );
}

// beams of brand teal and yellow run in along the lines, round the pill and back out
const PARTNER_BEAMS = ['#007782', '#eeff00'] as const;

function PartnersDivider({ className }: { className?: string }) {
  return (
    <BeamDivider colors={PARTNER_BEAMS} className={className}>
      <span className="font-montserrat relative flex h-[33px] items-center rounded-full border border-white/25 bg-[#1a1a1c] px-[19px] text-[12px] font-semibold text-white">
        {pricingCopy.partners.pill}
      </span>
    </BeamDivider>
  );
}

function LoadFailed({ onRetry, className }: { onRetry: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('font-montserrat flex flex-col items-center gap-5 text-center text-[16px] text-white/80', className)}>
      <p>{pricingCopy.loadFailed}</p>
      <Button variant="outline" onClick={onRetry} spotColor="#ffffff" className="h-12 rounded-full border border-white/[0.22] bg-black/45 px-8 text-white hover:text-[#121214] lg:h-12">
        {pricingCopy.retry}
      </Button>
    </div>
  );
}

// dark skeleton colours, so the loading cards sit on the dark section
const DARK_SKELETON = { baseColor: 'rgb(255 255 255 / 0.08)', highlightColor: 'rgb(255 255 255 / 0.16)' };

// each card rises in after the one before it
const stagger = (index: number): CSSProperties => ({ ['--reveal-delay' as string]: `${index * 90}ms` });

// phones and tablets: one column, owner plans then partner plans
interface LoadedProps {
  load: Load;
  retry: () => Promise<void>;
  showSkeleton: boolean;
}

function MobilePricing({ load, retry, showSkeleton }: LoadedProps) {
  const [quarterly, setQuarterly] = useState(false);
  const { owners, partners, ownerDiscount, footnote } = usePlans(load);
  const copy = pricingCopy.partners;
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative scroll-mt-24 overflow-hidden bg-[#141415] px-5 pt-14 pb-14 sm:px-8">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[320px]">
        <ProgressiveImage src={PRICING_BACKDROP_MOBILE_URL} alt="" />
      </div>
      <span aria-hidden="true" className="absolute inset-x-0 top-[70px] h-[250px] bg-[linear-gradient(to_bottom,rgb(20_20_21/0)_0%,#141415_64%,#141415_100%)]" />
      <div className="relative mx-auto max-w-[450px] text-center">
        <GlassHeading id="pricing-title" className="font-serif text-[56px] leading-[58px] tracking-[-1px] text-white sm:text-[72px] sm:leading-[74px]">
          {pricingCopy.title}
        </GlassHeading>
        <p className="font-montserrat mt-4 text-[18px] leading-[24px] tracking-[-0.5px] text-white">{pricingCopy.subtitle}</p>
      </div>

      {load.status === 'failed' && <LoadFailed onRetry={() => void retry()} className="relative mt-10" />}
      {load.status === 'loading' && showSkeleton && (
        <Skeleton label={pricingCopy.loading} {...DARK_SKELETON} className="relative mx-auto mt-10 flex max-w-[450px] flex-col gap-4">
          <CardSkeleton size="owner" className="min-h-[520px] w-full p-7" />
        </Skeleton>
      )}
      {load.status === 'ready' && (
        <>
          <div className="relative mx-auto mt-10 flex max-w-[450px] flex-col gap-4">
            {ownerDiscount && (
              <BillingSwitch
                percent={ownerDiscount.percent}
                names={ownerDiscount.plans.map((plan) => plan.name)}
                quarterly={quarterly}
                onChange={setQuarterly}
                className="text-[14px] leading-[18px]"
              />
            )}
            {owners.map((plan, index) => (
              <Reveal key={plan.id}>
                <PlanCard plan={plan} size="owner" quarterly={quarterly} index={index} shineIndex={index} className="min-h-[560px] w-full p-7 [&_button]:mt-8" />
              </Reveal>
            ))}
            <p className="font-montserrat text-[13px] leading-[18px] text-white/60">{footnote}</p>
          </div>

          {partners.length > 0 && (
            <>
              <PartnersDivider className="relative mt-16" />
              <div className="relative mx-auto mt-8 max-w-[450px] text-center">
                <GlassHeading as="h3" className="font-serif text-[44px] leading-[48px] text-white">
                  {copy.title}
                </GlassHeading>
                <p className="font-montserrat mt-3 text-[17px] leading-[23px] text-white/85">{copy.subtitle}</p>
              </div>
              <div className="relative mx-auto mt-8 flex max-w-[450px] flex-col gap-4">
                {partners.map((plan, index) => (
                  <Reveal key={plan.id}>
                    <PlanCard
                      plan={plan}
                      size="partner"
                      quarterly={quarterly}
                      index={index}
                      shineIndex={index + owners.length}
                      className="min-h-[540px] w-full [&_button]:mt-8"
                    />
                  </Reveal>
                ))}
                <p className="font-montserrat text-center text-[13px] leading-[18px] text-white/60">{copy.footnote}</p>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function PricingSection() {
  const desktop = useIsDesktop();
  const [quarterly, setQuarterly] = useState(false);
  const { load, retry } = usePricing();
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');
  const { owners, partners, ownerDiscount, footnote } = usePlans(load);
  const copy = pricingCopy.partners;

  if (!desktop) return <MobilePricing load={load} retry={retry} showSkeleton={showSkeleton} />;

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="relative h-[1920px] scroll-mt-24 overflow-hidden bg-[#141415]">
      <div className="absolute inset-y-0 left-1/2 w-[1440px] -translate-x-1/2">
        {/* the photo covers the top half and fades into the dark from 600px down */}
        <div aria-hidden="true" className="absolute top-0 left-[-119px] h-[944px] w-[1678px]">
          <ProgressiveImage src={PRICING_BACKDROP_URL} alt="" />
        </div>
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-[600px] h-[1320px] bg-[linear-gradient(to_bottom,rgb(20_20_21/0)_0%,#141415_20%,#141415_100%)]"
        />

        <div className="absolute top-[54.2px] left-0 w-full text-center">
          <GlassHeading id="pricing-title" glassSize={140} className="font-serif text-[85px] leading-[83px] tracking-[-1.5px] text-white">
            {pricingCopy.title}
          </GlassHeading>
        </div>
        <p className="font-montserrat absolute top-[163.2px] left-[320px] w-[800px] text-center text-[25px] leading-[30px] tracking-[-1.5px] text-white">
          {pricingCopy.subtitle}
        </p>

        {load.status === 'failed' && <LoadFailed onRetry={() => void retry()} className="absolute top-[420px] left-0 w-full" />}
        {load.status === 'loading' && showSkeleton && (
          <Skeleton label={pricingCopy.loading} {...DARK_SKELETON} className="absolute top-[233px] left-[35px] flex gap-2.5">
            {[0, 1, 2].map((index) => (
              <CardSkeleton key={index} size="owner" />
            ))}
          </Skeleton>
        )}

        {load.status === 'ready' && (
          <>
            <div className="absolute top-[233px] left-[35px] flex gap-2.5">
              {owners.map((plan, index) => (
                <Reveal key={plan.id} style={stagger(index)} className="flex">
                  <PlanCard plan={plan} size="owner" quarterly={quarterly} index={index} shineIndex={index} frost />
                </Reveal>
              ))}
            </div>

            {ownerDiscount && (
              <BillingSwitch
                percent={ownerDiscount.percent}
                names={ownerDiscount.plans.map((plan) => plan.name)}
                quarterly={quarterly}
                onChange={setQuarterly}
                className="absolute top-[873px] left-[35px]"
              />
            )}
            <p className="font-montserrat absolute top-[877px] right-[35px] text-[14px] leading-none text-white/60">{footnote}</p>

            {partners.length > 0 && (
              <>
                <PartnersDivider className="absolute top-[980px] left-[35px] w-[1370px]" />
                <div className="absolute top-[1040px] left-0 w-full text-center">
                  <GlassHeading as="h3" glassSize={110} className="font-serif text-[64px] leading-[83px] text-white">
                    {copy.title}
                  </GlassHeading>
                </div>
                <p className="font-montserrat absolute top-[1125px] left-0 w-full text-center text-[22px] leading-[27px] text-white/85">{copy.subtitle}</p>

                <div className="absolute top-[1195px] left-[35px] flex gap-2.5">
                  {partners.map((plan, index) => (
                    <Reveal key={plan.id} style={stagger(index)} className="flex">
                      <PlanCard plan={plan} size="partner" quarterly={quarterly} index={index} shineIndex={index + owners.length} />
                    </Reveal>
                  ))}
                </div>
                <p className="font-montserrat absolute top-[1823px] left-0 w-full text-center text-[14px] leading-none text-white/60">{copy.footnote}</p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
