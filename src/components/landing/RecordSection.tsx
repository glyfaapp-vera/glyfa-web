import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { recordCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { RevealTag } from './RevealTag';
import { useExpandOnScroll } from './useExpandOnScroll';

// sizes from "Section 6 · Data ownership" in the landing .fig (1440 x 1640.8)

function Pill({ tone, children }: { tone: 'success' | 'muted'; children: string }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-[20px] px-2.5 py-[6px] text-[12px] leading-[15px] font-semibold',
        tone === 'success' ? 'bg-[#ecfdf3] text-[#067647]' : 'bg-[#eef1f5] text-[#4c5b73]',
      )}
    >
      {children}
    </span>
  );
}

function CardHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="min-h-[62px]">
      <h3 className="font-head text-[24px] leading-[30px] font-semibold tracking-[-0.01em] text-[#0b0f19]">{title}</h3>
      <p className="mt-1.5 text-[14px] leading-[22px] text-[#4c5b73]">{subtitle}</p>
    </div>
  );
}

// the share screen from the app. the switches and durations work, so people can try it
function ShareCard({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { share } = recordCopy;
  const [items, setItems] = useState<boolean[]>(share.items.map((item) => item.on));
  const [duration, setDuration] = useState<string>(share.selectedDuration);

  return (
    <div className={cn('absolute top-[80px] left-[156px] h-[715px] w-[540px] rounded-[28px] bg-white p-8 text-left shadow-[0_16px_40px_rgba(7,11,25,0.1)]', className)}>
      <CardHeading title={share.title} subtitle={share.subtitle} />

      <div className="mt-5 flex min-h-[72px] items-center gap-3.5 rounded-[18px] bg-[#f7f9fc] px-4 py-3">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#070b19] text-[15px] font-semibold text-[#eeff00]">
          {share.partnerInitials}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-[18px] font-semibold text-[#070b19]">{share.partnerName}</p>
          <p className="mt-0.5 text-[13px] leading-4 text-[#4c5b73]">{share.partnerRole}</p>
        </div>
        <Pill tone="success">{share.verified}</Pill>
      </div>

      <p className="mt-5 text-[14px] leading-[17px] font-semibold text-[#070b19]">{share.whatTheySee}</p>
      <ul className="mt-5 divide-y divide-[#dce2eb] overflow-hidden rounded-[18px] border border-[#dce2eb]">
        {share.items.map((item, index) => (
          <li key={item.title} className="flex h-[59px] items-center gap-3 px-4 last:h-[58px]">
            <div className="flex-1">
              <p className="text-[14px] leading-[17px] font-medium text-[#070b19]">{item.title}</p>
              <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{item.detail}</p>
            </div>
            <Switch
              size="lg"
              checked={items[index] ?? false}
              label={item.title}
              onChange={(checked) => setItems((current) => current.map((value, at) => (at === index ? checked : value)))}
            />
          </li>
        ))}
      </ul>

      <p className="mt-5 text-[14px] leading-[17px] font-semibold text-[#070b19]">{share.accessFor}</p>
      <div role="radiogroup" aria-label={share.accessFor} className="mt-5 flex items-start gap-2">
        {share.durations.map((option) => {
          const selected = option === duration;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setDuration(option)}
              className={cn(
                'rounded-full px-4 text-[14px] font-medium text-[#070b19] transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2',
                selected ? 'h-[41px] border-2 border-[#070b19] bg-[#eeff00]' : 'h-10 border-[1.5px] border-[#dce2eb] bg-white hover:bg-[#fdffe3]',
              )}
            >
              {option}
            </button>
          );
        })}
      </div>

      <Button fullWidth className="mt-5" onClick={() => navigate('/signup')}>
        {share.button}
      </Button>
      <p className="mt-5 text-[12px] leading-[15px] text-[#4c5b73]">{share.footnote}</p>
    </div>
  );
}

function HistoryCard({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { history } = recordCopy;
  return (
    <div className={cn('absolute top-[80px] left-[724px] h-[635px] w-[440px] rounded-[28px] bg-white p-7 text-left shadow-[0_16px_40px_rgba(7,11,25,0.1)]', className)}>
      <CardHeading title={history.title} subtitle={history.subtitle} />

      <ul className="mt-[14px] flex flex-col gap-[14px]">
        {history.rows.map((row, index) => (
          <li key={`${row.title}-${index}`} className="flex h-[71.8px] items-center gap-3 rounded-[14px] border-[0.9px] border-[#dce2eb] px-4">
            <div className="flex-1">
              <p className="text-[13.5px] leading-5 font-medium text-[#0b0f19]">{row.title}</p>
              <p className="text-[12px] leading-4 text-[#4c5b73]">{row.detail}</p>
            </div>
            {row.pill && <Pill tone={row.pill === 'Ended' ? 'muted' : 'success'}>{row.pill}</Pill>}
          </li>
        ))}
      </ul>

      <div className="mt-[14px] flex h-[95.8px] flex-col justify-center rounded-[14px] border-[0.9px] border-[#007782] bg-[#00f0ff] px-4 text-[13.5px] leading-5 text-[#070b19] shadow-[inset_3px_4px_3.6px_#99f9ff]">
        <p className="font-medium">{history.endsTitle}</p>
        <p>{history.endsDetail}</p>
      </div>

      <Button variant="outline" fullWidth className="mt-[14px]" onClick={() => navigate('/signup')}>
        {history.endNow}
      </Button>
    </div>
  );
}

// phones and tablets: the two cards stacked in the cyan panel, the promises under it
const FLUID_CARD = 'relative top-auto left-auto mx-auto h-auto w-full max-w-[540px] p-5 sm:p-8';

function MobileRecord() {
  const panelRef = useRef<HTMLDivElement>(null);
  useExpandOnScroll(panelRef);
  return (
    <section aria-labelledby="record-title" className="bg-white pt-12 pb-12">
      <div className="mx-auto flex max-w-[650px] flex-col items-center px-5 text-center sm:px-8">
        <RevealTag className="font-montserrat rotate-[-6deg] bg-[#eeff00] px-4 py-1 text-[17px] font-medium text-[#070b19]">{recordCopy.tag}</RevealTag>
        <GlassHeading id="record-title" className="font-serif mt-7 text-[40px] leading-[44px] tracking-[-1px] text-[#070b19] sm:text-[60px] sm:leading-[62px]">
          {recordCopy.titleStart} <span className="text-[#007782]">{recordCopy.titleBrand}</span>
          {recordCopy.titleEnd}
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[18px] leading-[24px] tracking-[-0.5px] text-[#8b8b8b] sm:text-[21px] sm:leading-7">{recordCopy.subtitle}</p>
      </div>
      <div
        ref={panelRef}
        className="expand-panel mt-10 flex flex-col gap-5 bg-[#00f0ff] px-4 py-10 [--inset-x:14px] [--round:28px] sm:px-8 sm:py-14"
      >
        <ShareCard className={FLUID_CARD} />
        <HistoryCard className={FLUID_CARD} />
      </div>
      <div className="font-montserrat mx-auto mt-10 flex max-w-[650px] flex-col gap-8 px-5 sm:px-8">
        {recordCopy.notes.map((note) => (
          <div key={note.title} className="border-t-2 border-[#070b19] pt-5">
            <h3 className="text-[22px] leading-7 font-semibold text-[#282828]">{note.title}</h3>
            <p className="mt-2 text-[17px] leading-6 font-light text-black">{note.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function RecordSection() {
  const desktop = useIsDesktop();
  const panelRef = useRef<HTMLDivElement>(null);
  useExpandOnScroll(panelRef, desktop);
  if (!desktop) return <MobileRecord />;
  return (
    <section aria-labelledby="record-title" className="relative left-1/2 h-[1640.8px] w-[1440px] -translate-x-1/2 bg-white">
      <div className="absolute top-[163.3px] left-[587px] origin-top-left rotate-[-9.43deg]">
        <RevealTag className="font-montserrat flex h-[34px] w-[264px] items-center justify-center bg-[#eeff00] text-[20px] font-medium text-[#070b19]">
          {recordCopy.tag}
        </RevealTag>
      </div>
      <div className="absolute top-[224.8px] left-[170px] w-[1100px] text-center">
        <GlassHeading id="record-title" glassSize={150} className="font-serif text-[82px] leading-[83px] tracking-[-1.5px] text-[#070b19]">
          {recordCopy.titleStart} <span className="text-[#007782]">{recordCopy.titleBrand}</span>
          {recordCopy.titleEnd}
        </GlassHeading>
      </div>
      <p className="font-montserrat absolute top-[335.8px] left-[310px] w-[820px] text-center text-[25px] leading-[normal] tracking-[-1.5px] text-[#8b8b8b]">
        {recordCopy.subtitle}
      </p>

      {/* opens out to the design's size as it scrolls in */}
      <div ref={panelRef} className="expand-panel absolute top-[459.8px] left-[60px] h-[875px] w-[1320px] bg-[#00f0ff] [--inset-x:110px] [--round:56px]">
        <ShareCard />
        <HistoryCard />
      </div>

      <div className="font-montserrat absolute top-[1398.8px] left-[60px] grid w-[1320px] grid-cols-2 gap-10">
        {recordCopy.notes.map((note) => (
          <div key={note.title} className="h-[122px] border-t-2 border-[#070b19] pt-[28px]">
            <h3 className="text-[26px] leading-8 font-semibold text-[#282828]">{note.title}</h3>
            <p className="mt-3 text-[20px] leading-6 font-light text-black">{note.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
