import { useId, useState } from 'react';
import { GlassHeading } from '@/components/effects/GlassHeading';
import { Button } from '@/components/ui/Button';
import { faqCopy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { useIsDesktop } from '@/lib/useMediaQuery';
import { RevealTag } from './RevealTag';

// sizes from "Section 8 · FAQ" and its "Landing/FAQ item" component in the landing .fig

function PlusMinus({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid size-11 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-300',
        open ? 'border-[#eeff00] bg-[#eeff00]' : 'border-[#0b0f19] bg-white group-hover:bg-[#fdffe3]',
      )}
    >
      <span className="absolute h-[1.5px] w-3 rounded-full bg-[#0b0f19]" />
      {/* the upright bar turns flat, so plus becomes minus */}
      <span
        className={cn(
          'absolute h-3 w-[1.5px] rounded-full bg-[#0b0f19] transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)] motion-reduce:transition-none',
          open && 'rotate-90',
        )}
      />
    </span>
  );
}

// one question open at a time, the first one to start with, like the design.
// phones get smaller type and tighter rows
function FaqList({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(0);
  const baseId = useId();
  return (
    <ul className="border-t border-[#dce2eb]">
      {faqCopy.items.map((item, index) => {
        const isOpen = open === index;
        const buttonId = `${baseId}-q${index}`;
        const panelId = `${baseId}-a${index}`;
        return (
          <li key={item.question} className="border-b border-[#dce2eb]">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? -1 : index)}
                className={cn(
                  'group font-montserrat flex w-full items-center justify-between gap-6 text-left font-medium text-[#070b19] transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-4',
                  compact ? 'pt-5 text-[18px] leading-6' : 'pt-7 text-[24px] leading-[29px]',
                  // open, the answer tucks up under the question
                  isOpen ? (compact ? 'pb-3' : 'pb-4') : compact ? 'pb-5' : 'pb-7',
                )}
              >
                {item.question}
                <PlusMinus open={isOpen} />
              </button>
            </h3>
            {/* grid rows 0fr -> 1fr animates to the answer's real height */}
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!isOpen || undefined}
              className={cn(
                'grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
              )}
            >
              <div className="overflow-hidden">
                {/* the answer drifts down into place as the row opens, and back up as it closes */}
                <p
                  className={cn(
                    'font-montserrat max-w-[700px] font-light text-[#282828] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    isOpen ? 'translate-y-0' : '-translate-y-3',
                    compact ? 'pb-5 text-[16px] leading-6' : 'pb-7 text-[18px] leading-[27px]',
                  )}
                >
                  {item.answer}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MobileFaq({ onTalkToUs }: FaqSectionProps) {
  return (
    <section aria-labelledby="faq-title" className="bg-white px-5 pt-14 pb-14 sm:px-8">
      <div className="mx-auto max-w-[650px]">
        <RevealTag className="font-montserrat w-fit rotate-[-6deg] bg-[#eeff00] px-4 py-1 text-[17px] font-medium text-[#070b19]">{faqCopy.tag}</RevealTag>
        <GlassHeading id="faq-title" className="font-serif mt-7 text-[44px] leading-[46px] tracking-[-1px] text-[#070b19] sm:text-[60px] sm:leading-[62px]">
          {faqCopy.titleStart} <span className="text-[#007782]">{faqCopy.titleAccent}</span>.
        </GlassHeading>
        <p className="font-montserrat mt-5 text-[18px] leading-[24px] tracking-[-0.5px] text-[#8b8b8b] sm:text-[21px] sm:leading-7">{faqCopy.subtitle}</p>
        {/* TODO(contact): needs the contact page or channel */}
        <Button className="mt-6 h-14 w-[170px] rounded-[11.2px] text-[15.68px]" onClick={onTalkToUs}>{faqCopy.talkToUs}</Button>
        <div className="mt-10">
          <FaqList compact />
        </div>
      </div>
    </section>
  );
}

interface FaqSectionProps {
  /** what "Talk to us" does; nothing yet on the landing page (TODO(contact)) */
  onTalkToUs?: () => void;
}

export function FaqSection({ onTalkToUs }: FaqSectionProps = {}) {
  const desktop = useIsDesktop();
  if (!desktop) return <MobileFaq onTalkToUs={onTalkToUs} />;

  // 18 questions run well past the design's 1085px frame, so the section grows with the list and
  // the heading side stays in view (sticky) while you read down it. positions inside are the design's
  return (
    <section aria-labelledby="faq-title" className="relative left-1/2 flex min-h-[1085px] w-[1440px] -translate-x-1/2 gap-20 bg-white px-[60px] pt-[140px] pb-[140px]">
      <div className="sticky top-[110px] h-[434.3px] w-[440px] shrink-0 self-start">
        <div className="absolute top-[34.8px] left-0 origin-top-left rotate-[-9.43deg]">
          <RevealTag className="font-montserrat flex h-[34px] w-[212px] items-center justify-center bg-[#eeff00] text-[20px] font-medium text-[#070b19]">
            {faqCopy.tag}
          </RevealTag>
        </div>
        <div className="absolute top-[96.3px] left-0 w-[440px]">
          <GlassHeading id="faq-title" glassSize={140} className="font-serif text-[82px] leading-[83px] tracking-[-1.5px] text-[#070b19]">
            {faqCopy.titleStart}
            <br />
            <span className="text-[#007782]">{faqCopy.titleAccent}</span>.
          </GlassHeading>
        </div>
        <p className="font-montserrat absolute top-[290.3px] left-0 w-[440px] text-[25px] leading-[30px] tracking-[-1.5px] text-[#8b8b8b]">{faqCopy.subtitle}</p>
        {/* TODO(contact): needs the contact page or channel */}
        <Button className="absolute top-[378.3px] left-0 h-14 w-[170.1px] rounded-[11.2px] text-[15.68px] lg:h-14 lg:text-[15.68px]" onClick={onTalkToUs}>{faqCopy.talkToUs}</Button>
      </div>

      <div className="w-[800px]">
        <FaqList />
      </div>
    </section>
  );
}
