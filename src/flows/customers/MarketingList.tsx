import { useState, type ReactNode } from 'react';
import { BackLink } from '@/components/app/BackLink';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { darkButtonClass } from '@/components/ui/buttonStyles';
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { customerCopy } from '@/data/customerCopy';
import { cn } from '@/lib/cn';
import { csvFile } from '@/lib/csv';
import { formatPhoneForDisplay } from '@/lib/phone';
import { saveFile } from '@/lib/saveFile';
import { toVCards } from '@/lib/vcard';
import { customerApi, type MarketingExport } from '@/services/customerApi';
import { RoundButton } from '../calendar/CalendarControls';
import { ChipGroup } from '../services/ChipGroup';
import { Avatar, ConsentPill, SectionLabel } from './CustomerParts';
import { firstName } from './customerRules';
import { LoadFailed } from './LoadFailed';
import { useLoad } from './useLoad';
import lock from '@/assets/icons/lock.svg';
import share from '@/assets/icons/share.svg';

const copy = customerCopy.export;
const PREVIEW_ROWS = 6;
const FACES = 5;

type Format = 'csv' | 'vcf';
const FORMATS: readonly Format[] = ['csv', 'vcf'];

// the file keeps +234 numbers so other tools can read them; the screen shows them the local way
function toFile(data: MarketingExport, format: Format): File {
  const name = `${copy.fileName}.${format}`;
  if (format === 'vcf') return new File([toVCards(data.included)], name, { type: 'text/vcard;charset=utf-8' });
  return csvFile([[...copy.header], ...data.included.map((contact) => [contact.name, contact.phone, contact.email])], name);
}

// M-38.7. owner only
export function MarketingList({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const { state, retry, showSkeleton, showContent } = useLoad<MarketingExport>(() => customerApi.getMarketingExport());
  const [format, setFormat] = useState<Format>('csv');
  const data = state.status === 'ready' && showContent ? state.data : null;
  const total = data?.included.length ?? 0;

  function download() {
    if (!data) return;
    saveFile(toFile(data, format));
    toast(copy.done(total));
  }

  // the phone's own share sheet where files can go through it, a download everywhere else
  async function shareList() {
    if (!data) return;
    const files = [toFile(data, format)];
    if (!navigator.canShare?.({ files })) {
      download();
      return;
    }
    try {
      await navigator.share({ files });
    } catch {
      // closed without sharing
    }
  }

  let body: ReactNode;
  if (state.status === 'failed') body = <LoadFailed message={copy.loadFailed} retryLabel={copy.retry} onRetry={retry} />;
  else if (!data) body = showSkeleton ? <ListRowsSkeleton rows={4} /> : null;
  else body = <SkeletonReveal><Content data={data} format={format} onFormat={setFormat} /></SkeletonReveal>;

  return (
    <div className="flex flex-col max-lg:pb-28 lg:pt-2">
      <BackLink label={copy.back} onClick={onBack} className="lg:mb-5" />
      <div className="mb-3.5 flex items-center justify-between gap-4 lg:mb-5">
        <AuthHeading title={copy.title} description={copy.subtitle} className="mb-0 lg:mb-0 lg:[&_h1]:text-[28px] [&>p]:mt-1 lg:[&>p]:text-[15px]" />
        {data && (
          <div className="hidden shrink-0 items-center gap-3 lg:flex">
            <RoundButton icon={share} label={copy.share} disabled={total === 0} onClick={() => void shareList()} className="h-11 w-11" />
            <Button variant="outline" disabled={total === 0} className={cn(darkButtonClass, 'lg:h-10')} onClick={download}>
              <ButtonIcon name="download" />
              {copy.downloadCount(total)}
            </Button>
          </div>
        )}
      </div>

      {body}

      {data && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2.5 border-t border-[#dce2eb] bg-white px-5 pt-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] lg:hidden">
          <div className="font-body min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.contacts(total)}</p>
            <p className="mt-0.5 truncate text-[12px] leading-[15px] text-[#4c5b73]">{copy.ownerOnly[format]}</p>
          </div>
          <RoundButton icon={share} label={copy.share} disabled={total === 0} onClick={() => void shareList()} className="h-12 w-12" />
          <Button variant="outline" disabled={total === 0} className={cn(darkButtonClass, 'h-[42px] text-[14px]')} onClick={download}>
            <ButtonIcon name="download" />
            {copy.download}
          </Button>
        </div>
      )}
    </div>
  );
}

function Content({ data, format, onFormat }: { data: MarketingExport; format: Format; onFormat: (format: Format) => void }) {
  const { included, leftOut } = data;
  const total = included.length;
  const out = leftOut.imported + leftOut.neverAsked + leftOut.withdrew;
  const names = included.slice(0, 3).map((contact) => firstName(contact.name));

  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
      <div className="flex flex-col gap-3.5 lg:gap-4">
        <div className="rounded-[20px] bg-[#e0f7e5] p-[18px] lg:p-5">
          <div className="flex items-center gap-2.5 lg:block">
            <p className="font-head text-[44px] font-semibold leading-[1.5] text-[#070b19] lg:text-[48px]">{total}</p>
            <div className="font-body lg:mt-1.5">
              <p className="text-[15px] font-semibold leading-[18px] text-[#070b19]">{copy.included(total)}</p>
              <p className="text-[12px] leading-[15px] text-[#4c5b73] lg:mt-1.5 lg:text-[13px] lg:leading-4">{copy.recorded}</p>
            </div>
          </div>
          {total > 0 && (
            <div className="mt-2.5 flex items-center lg:hidden">
              {included.slice(0, FACES).map((contact) => (
                <Avatar key={contact.id} name={contact.name} className="-mr-2 h-8 w-8 border-2 border-[#e0f7e5] bg-white text-[12.8px]" />
              ))}
              <p className="font-body ml-4 text-[12px] font-medium text-[#4c5b73]">{copy.names(names, total - names.length)}</p>
            </div>
          )}
        </div>

        {out > 0 && (
          <div className="font-body rounded-[20px] bg-white p-4 lg:border lg:border-[#dce2eb] lg:p-5">
            <p className="flex items-center gap-2.5 text-[15px] font-semibold leading-[19px] text-[#070b19] lg:text-[16px]">
              <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
              {copy.leftOut(out)}
            </p>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-4 text-[13px] leading-4 text-[#4c5b73]">
              {(['imported', 'neverAsked', 'withdrew'] as const).map((reason) => leftOut[reason] > 0 && <li key={reason}>{copy.why[reason](leftOut[reason])}</li>)}
            </ul>
          </div>
        )}

        <ChipGroup
          label={copy.format}
          options={FORMATS}
          value={format}
          onChange={onFormat}
          format={(value) => copy.formats[value]}
          className="[&_button]:h-10 [&_button]:px-4 [&_button]:text-[14px] [&_legend]:text-[13px] [&_legend]:text-[#4c5b73]"
        />
      </div>

      <section className="hidden rounded-[20px] border border-[#dce2eb] bg-white p-5 lg:block">
        <SectionLabel>{copy.preview(Math.min(PREVIEW_ROWS, total), total)}</SectionLabel>
        {total === 0 ? (
          <p className="font-body mt-4 text-[14px] text-[#4c5b73]">{copy.nobody}</p>
        ) : (
          <ul className="mt-2">
            {included.slice(0, PREVIEW_ROWS).map((contact) => (
              <li key={contact.id} className="font-body flex min-h-[54px] items-center gap-3 border-b border-[#dce2eb] text-[14px]">
                <Avatar name={contact.name} className="h-[30px] w-[30px] text-[12px]" />
                <span className="min-w-0 flex-1 truncate font-semibold text-[#070b19]">{contact.name}</span>
                <span className="text-[#4c5b73]">{formatPhoneForDisplay(contact.phone)}</span>
                <ConsentPill agreed />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
