import { useState, type ReactNode } from 'react';
import { useHideTabBar } from '@/components/app/AppShell';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { jobCopy as copy } from '@/data/jobCopy';
import { visitCopy } from '@/data/visitCopy';
import { dateKey } from '@/lib/availability';
import { cn } from '@/lib/cn';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { jobApi, type Job } from '@/services/jobApi';
import { visitApi, type OwnerVisit } from '@/services/visitApi';
import { whatsAppLink } from '../calendar/visitRules';
import { BookingBar, DarkButton, Icon, InfoNote } from '../customerBooking/BookingParts';
import { firstName } from '../customers/customerRules';
import { formatNaira } from '../services/serviceRules';
import { useSuggestedNext } from './FreeTimes';
import { AddExtraButton, ExtraSheet, ExtrasList, FinishSheet, JobRows, StepTrack, StockCard, TimerCard } from './JobParts';
import { durationText, minutesTaken, stockLine, totalOf } from './jobRules';
import { clockOf, dayOf, gapWeeks, whenSaid, type VisitState } from './visitRules';
import chat from '@/assets/icons/solar-chat-round-dots.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import clock from '@/assets/icons/solar-clock-circle.svg';
import restart from '@/assets/icons/solar-restart.svg';
import share from '@/assets/icons/solar-share.svg';
import danger from '@/assets/icons/solar-danger.svg';
import userCross from '@/assets/icons/solar-close-circle.svg';

/** the states the job screens cover */
export const JOB_STATES: readonly VisitState[] = ['due', 'arrived', 'in-progress', 'confirming', 'confirmed', 'issue'];

interface JobBodyProps {
  visit: OwnerVisit;
  state: VisitState;
  layout: 'page' | 'drawer';
  onChange: (visit: OwnerVisit) => void;
  onDidntCome: () => void;
  /** M-18.2, to pick another time */
  onNext: () => void;
  onOffered: (offer: OwnerVisit) => void;
}

// M-20.1, M-20.2, M-05.2, M-05.3 and the customer's "something's wrong"
export function JobBody({ visit, state, layout, onChange, onDidntCome, onNext, onOffered }: JobBodyProps) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'finish' | 'extra' | null>(null);
  const name = firstName(visit.customer.name);
  const drawer = layout === 'drawer';
  const job = visit.job;
  const setJob = (next: Job) => onChange({ ...visit, job: next });
  // M-20.2 has the finish bar where the tab bar would be
  useHideTabBar(layout === 'page' && state === 'in-progress');

  async function run(key: string, call: () => Promise<Job>, said?: string) {
    setBusy(key);
    try {
      setJob(await call());
      if (said) toast({ tone: 'success', title: said });
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
    }
    setBusy(null);
  }

  if (state === 'due' || state === 'arrived' || !job) {
    const today = dateKey(new Date(visit.startsAt)) === dateKey(new Date());
    return (
      <>
        <section className="rounded-[22px] bg-[#070b19] p-[18px] text-white">
          <p className="text-[13px] text-[#ccd1db]">{today ? copy.today(dayOf(visit.startsAt)) : dayOf(visit.startsAt)}</p>
          <p className="font-head mt-1 text-[22px] leading-[30px] font-semibold">{visitCopy.span(clockOf(visit.startsAt), clockOf(visit.endsAt))}</p>
          <p className="mt-2 text-[13px] text-[#ccd1db]">{copy.serviceLine(visit.service, visit.staffName, visit.price === null ? null : formatNaira(visit.price))}</p>
        </section>
        <StepTrack current={2} />
        <div className="flex gap-2.5">
          <Button variant="outline" loading={busy === 'start'} className="h-[46px] flex-1 rounded-[16px] border-0 bg-[#eeff00] lg:h-[46px]" onClick={() => void run('start', () => jobApi.startJob(visit.id), copy.started(name))}>
            <Icon src={clock} />
            {copy.start}
          </Button>
          {state === 'due' && (
            <Button variant="outline" className="h-[46px] flex-1 rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={onDidntCome}>
              <Icon src={userCross} />
              {copy.didntCome}
            </Button>
          )}
        </div>
        <InfoNote>{copy.startNote}</InfoNote>
      </>
    );
  }

  if (state === 'in-progress') {
    const total = formatNaira(totalOf(job));
    const finish = (
      <DarkButton onClick={() => setSheet('finish')}>
        <Icon src={checkCircle} className="h-[18px] w-[18px] invert" />
        {copy.finish}
      </DarkButton>
    );
    return (
      <>
        {drawer && <StepTrack current={2} />}
        <TimerCard job={job} minutes={visit.minutes} />
        <StockCard visit={visit} job={job} onChange={setJob} />
        <ExtrasList visit={visit} job={job} onChange={setJob} />
        <AddExtraButton onClick={() => setSheet('extra')} />
        <Footer layout={layout} title={copy.barTitle(visit.service, total, job.extras.length)} line={visit.staffName} action={finish} />
        {sheet === 'extra' && (
          <ExtraSheet
            visit={visit}
            onClose={() => setSheet(null)}
            onAdded={(next) => {
              setJob(next);
              setSheet(null);
            }}
          />
        )}
        {sheet === 'finish' && (
          <FinishSheet
            visit={visit}
            job={job}
            onClose={() => setSheet(null)}
            onFinished={(next, asked) => {
              setJob(next);
              setSheet(null);
              toast({ tone: 'success', title: asked ? copy.finishSheet.done(name) : copy.finishSheet.doneOnly });
            }}
          />
        )}
      </>
    );
  }

  const totalValue = copy.rows.totalValue(formatNaira(totalOf(job)), job.paidBy ? copy.paidBy[job.paidBy] : copy.paidBy['not-yet']);

  if (state === 'confirming' || state === 'issue') {
    const finishedRow = { term: copy.rows.finished, value: copy.rows.finishedValue(clockOf(job.finishedAt!), durationText(minutesTaken(job))) };
    const rows = [finishedRow, { term: copy.rows.total, value: totalValue }, { term: copy.rows.stockUsed, value: job.stock.length ? stockLine(job.stock) : copy.rows.nothing }];
    if (state === 'issue' && job.issue) {
      return (
        <>
          <StepTrack current={4} />
          <section className="flex flex-col gap-2.5 rounded-[20px] bg-[#fdecec] px-4 py-3.5">
            <p className="flex items-center gap-2.5 text-[14px] font-semibold text-[#bf2626]">
              <Icon src={danger} className="h-[18px] w-[18px]" />
              {copy.issue.title(name)}
            </p>
            <p className="text-[13px] font-medium text-[#070b19]">{job.issue.reasons.map((reason) => copy.issue.reasons[reason]).join(' · ')}</p>
            {job.issue.note && <p className="text-[13px] leading-[18px] text-[#070b19]">“{job.issue.note}”</p>}
            <p className="text-[12px] text-[#666666]">{whenSaid(job.issue.at).replace(/^./, (c) => c.toUpperCase())}</p>
          </section>
          <JobRows rows={rows} />
          {visit.customer.phone && (
            <DarkButton fullWidth onClick={() => window.open(whatsAppLink(visit.customer.phone!), '_blank', 'noopener')}>
              <Icon src={chat} className="h-[18px] w-[18px] invert" />
              {copy.issue.message(name)}
            </DarkButton>
          )}
          <InfoNote>{copy.issue.open}</InfoNote>
        </>
      );
    }
    return (
      <>
        <StepTrack current={4} />
        <JobRows rows={rows} />
        {job.sentAt ? (
          <>
            <div className="flex items-start gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
              <Icon src={clock} className="h-5 w-5 self-center" />
              <div>
                <p className="text-[14px] font-semibold text-[#070b19]">{copy.waiting.sentAt(name, clockOf(job.sentAt))}</p>
                <p className="mt-0.5 text-[12px] text-[#666666] italic">{copy.waiting.countsIn}</p>
              </div>
            </div>
            <Button
              variant="outline"
              disabled={Boolean(job.remindedAt)}
              loading={busy === 'remind'}
              className="h-[46px] w-full rounded-[16px] border border-[#e2e4e9] lg:h-[46px]"
              onClick={() => void run('remind', () => jobApi.remind(visit.id), copy.waiting.reminderSent(name))}
            >
              <Icon src={restart} />
              {job.remindedAt ? copy.waiting.reminded(clockOf(job.remindedAt)) : copy.waiting.remind(name)}
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3 rounded-[20px] bg-[#f4f5f7] px-4 py-3.5">
              <Icon src={clock} className="h-5 w-5 self-center" />
              <div>
                <p className="text-[14px] font-semibold text-[#070b19]">{copy.waiting.notSent(name)}</p>
                <p className="mt-0.5 text-[12px] text-[#666666] italic">{copy.waiting.notSentLine}</p>
              </div>
            </div>
            {visit.customer.phone && (
              <Button variant="outline" loading={busy === 'ask'} className="h-[46px] w-full rounded-[16px] border border-[#e2e4e9] lg:h-[46px]" onClick={() => void run('ask', () => jobApi.askToConfirm(visit.id), copy.waiting.asked(name))}>
                <Icon src={share} />
                {copy.waiting.ask(name)}
              </Button>
            )}
          </>
        )}
      </>
    );
  }

  // confirmed
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(new Date(job.finishedAt ?? visit.startsAt));
  return (
    <>
      <StepTrack current={5} />
      <JobRows
        rows={[
          { term: copy.rows.total, value: totalValue },
          job.confirmedBy === 'timeout'
            ? { term: copy.rows.countedConfirmed, value: whenSaid(job.confirmedAt!).replace(/^./, (c) => c.toUpperCase()) }
            : { term: copy.rows.confirmedBy(name), value: whenSaid(job.confirmedAt!).replace(/^./, (c) => c.toUpperCase()) },
          { term: copy.rows.addedTo, value: copy.rows.records(month) },
        ]}
      />
      <NextOffer visit={visit} onOther={onNext} onOffered={onOffered} />
    </>
  );
}

/** M-05.3: the next visit at their usual gap, in one tap */
function NextOffer({ visit, onOther, onOffered }: { visit: OwnerVisit; onOther: () => void; onOffered: (offer: OwnerVisit) => void }) {
  const toast = useToast();
  const name = firstName(visit.customer.name);
  const { suggestion, ready } = useSuggestedNext(visit);
  const [sending, setSending] = useState(false);

  async function send() {
    if (!suggestion) {
      onOther();
      return;
    }
    setSending(true);
    try {
      onOffered(await visitApi.offerNext(visit.id, { service: visit.service, staffId: visit.staffId, startsAt: suggestion }));
    } catch (error) {
      toast({ tone: 'error', title: copy.failed, description: requestErrorMessage(error) });
      setSending(false);
    }
  }

  return (
    <section className={cn('flex items-center gap-3 rounded-[20px] bg-[#faffcc] py-3.5 pr-2 pl-4 transition-opacity duration-300', !ready && 'opacity-60')}>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-semibold text-[#070b19]">{copy.confirmed.nextTitle(name)}</p>
        <p className="mt-0.5 truncate text-[13px] text-[#666666]">
          {suggestion ? copy.confirmed.nextLine(gapWeeks(visit.customer.usualGapDays), dayOf(suggestion)) : ready ? visitCopy.next.noSuggestion : ' '}
        </p>
      </div>
      <Button variant="outline" disabled={!ready} loading={sending} className="h-9 shrink-0 rounded-[12px] border-0 bg-transparent px-3 text-[14px] font-semibold lg:h-9 lg:text-[14px]" onClick={() => void send()}>
        {copy.confirmed.send}
      </Button>
    </section>
  );
}

/** pinned to the bottom on phones, at the panel's foot on desktop */
function Footer({ layout, title, line, action }: { layout: 'page' | 'drawer'; title: string; line: string; action: ReactNode }) {
  if (layout === 'page') return <BookingBar title={title} line={line} action={action} />;
  return (
    <div className="sticky bottom-0 mt-auto -mx-7 flex items-center gap-3 border-t border-[#e2e4e9] bg-white px-7 pt-4 pb-1">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-[#070b19]">{title}</p>
        <p className="mt-0.5 truncate text-[12px] text-[#666666] italic">{line}</p>
      </div>
      {action}
    </div>
  );
}
