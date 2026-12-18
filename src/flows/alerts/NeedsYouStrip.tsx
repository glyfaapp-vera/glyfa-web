import { useNavigate } from 'react-router';
import { alertsCopy } from '@/data/alertsCopy';
import { cn } from '@/lib/cn';
import { AlertTile, useAlerts } from './AlertParts';
import { lineOf, titleOf } from './alertRules';
import arrow from '@/assets/icons/solar-arrow-right.svg';

// M-41.1 phone Home: what waits on the owner, side by side. hidden when nothing does
export function NeedsYouStrip({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { alerts } = useAlerts();
  const needs = alerts?.filter((alert) => alert.needsYou) ?? [];
  if (needs.length === 0) return null;

  return (
    <section aria-labelledby="needs-you" className={cn('font-body lg:hidden', className)}>
      <div className="mb-2.5 flex items-center gap-2">
        <h2 id="needs-you" className="font-head text-[13px] font-semibold text-[#0b0f19]">
          {alertsCopy.groups.needs}
        </h2>
        <span className="rounded-full bg-[#eeff00] px-1.5 py-px text-[11px] font-semibold leading-[13px] text-[#070b19]">{needs.length}</span>
        <button type="button" onClick={() => navigate('/app/alerts')} className="ml-auto rounded text-[13px] font-semibold text-[#0b0f19] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19]">
          {alertsCopy.seeAll}
        </button>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {needs.map((alert) => (
          <li key={alert.id} className="w-[78%] max-w-[300px] shrink-0 snap-start">
            <button
              type="button"
              onClick={() => navigate('/app/alerts', { state: { alertId: alert.id } })}
              className="flex h-full w-full flex-col gap-4 rounded-[20px] border border-[#eef0f3] bg-white p-4 text-left transition hover:border-[#0b0f19] active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2"
            >
              <span className="flex w-full items-start justify-between">
                <AlertTile kind={alert.kind} />
                <img src={arrow} alt="" aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="w-full min-w-0">
                <span className={cn('block truncate text-[15px] font-semibold leading-[19px]', alert.kind === 'cancelled' ? 'text-[#bf2626]' : 'text-[#070b19]')}>{titleOf(alert, false)}</span>
                <span className="mt-0.5 block truncate text-[13px] leading-4 text-[#666666]">{lineOf(alert, false)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
