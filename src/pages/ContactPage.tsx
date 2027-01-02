import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/montserrat/300.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/500.css';
import { useEffect, useState, type FormEvent } from 'react';
import { BlurText } from '@/components/effects/BlurText';
import { ConfettiCannon } from '@/components/effects/ConfettiCannon';
import { ProgressiveBlur } from '@/components/effects/ProgressiveBlur';
import { FaqSection } from '@/components/landing/FaqSection';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LaunchFooter } from '@/components/launch/LaunchShell';
import { AdaptiveStepper } from '@/components/ui/AdaptiveStepper';
import { Button } from '@/components/ui/Button';
import { FloatingInput } from '@/components/ui/FloatingInput';
import { contactCopy as copy } from '@/data/landingCopy';
import { cn } from '@/lib/cn';
import { contactDraftLink } from '@/lib/contactDraft';
import { landingZoomFor } from '@/lib/landingZoom';
import skyLarge from '@/assets/contact/contact-sky.jpg';
import skySmall from '@/assets/contact/contact-sky-small.jpg';
import './contactPage.css';

// contacting glyfa works like booking in glyfa. each answer fills
// in a booking card, and confirming stamps it. email is the only way for now: WhatsApp and
// phone call show "Coming soon" and can't be picked. confirming an email booking opens a
// draft to the team in the person's own mail app

type ChoiceStep = 'reason' | 'channel' | 'when';
const CHOICE_STEPS: ChoiceStep[] = ['reason', 'channel', 'when'];
const TOTAL = CHOICE_STEPS.length + 1;

// call and WhatsApp times: the team's working hours in Lagos time (WAT, UTC+1, no daylight
// saving), half-hour steps, the same picker as the calendar hours. the backend has no time
// zones yet; opening hours there are plain clock times too
const TEAM_TIME_ZONE = 'Africa/Lagos';
const FIRST = 9 * 60;
const LAST = 18 * 60;
const DEFAULT_TIME = 10 * 60;

/** 570 -> "9:30 AM" */
const clock = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const suffix = hours < 12 ? 'AM' : 'PM';
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${suffix}`;
};

// minutes past midnight in Lagos right now, wherever the visitor is
function lagosNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TEAM_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  return part('hour') * 60 + part('minute');
}

// today only offers times from the next half hour on (Lagos time), and disappears once the day's done
function earliestToday() {
  return Math.max(FIRST, Math.ceil((lagosNow() + 1) / 30) * 30);
}

type Answers = Partial<Record<ChoiceStep, string>>;
const pick = (step: ChoiceStep, id: string | undefined) => copy.steps[step].options.find((option) => option.id === id);

function ChatCard({ answers, time, name, booked }: { answers: Answers; time: number | null; name: string; booked: boolean }) {
  const reason = pick('reason', answers.reason);
  const channel = pick('channel', answers.channel);
  const when = pick('when', answers.when);
  const rows = [
    channel && { key: 'channel', label: copy.card.reach, value: channel.card },
    when && { key: 'when', label: copy.card.when, value: time === null ? when.card : `${when.card} · ${clock(time)}` },
    name.trim() && { key: 'name', label: copy.card.name, value: name.trim() },
  ].filter(Boolean) as { key: string; label: string; value: string }[];

  return (
    <div
      className={cn(
        'contact-card relative w-full max-w-[360px] rotate-[-3deg] overflow-hidden rounded-[24px] bg-[#5c69d6] shadow-[2px_6px_30px_rgba(7,11,25,0.12)]',
        booked && 'is-booked',
      )}
    >
      <p className="px-5 pt-4 pb-3 text-[12px] leading-4 font-semibold tracking-[0.5px] text-white">{copy.card.label}</p>
      <div className="relative rounded-[22px] border border-[#e1e1e1] bg-white px-5 pt-4 pb-5">
        <p className="text-[14px] leading-[22px] text-[#4c5b73]">{copy.card.with}</p>
        <p
          key={reason?.id ?? 'empty'}
          className={cn(
            'contact-pop font-head mt-1 text-[22px] leading-[30px] font-semibold',
            reason ? 'text-[#070b19]' : 'text-[#98a2b3]',
          )}
        >
          {reason?.card ?? copy.card.empty}
        </p>
        <div className="mt-4 border-t border-dashed border-[#dce2eb]" />
        <dl className="mt-3 flex min-h-[96px] flex-col gap-2">
          {rows.map((row) => (
            <div key={row.key} className="contact-row flex items-baseline justify-between gap-4 text-[15px] leading-6">
              <dt className="text-[#617088]">{row.label}</dt>
              <dd className="font-medium text-[#070b19]">{row.value}</dd>
            </div>
          ))}
        </dl>
        {booked && (
          <span
            aria-hidden="true"
            className="contact-stamp font-head absolute top-3 right-4 rounded-[10px] border-[3px] border-[#007782] px-3 py-1 text-[20px] font-bold tracking-[1px] text-[#007782] uppercase"
          >
            {copy.card.stamp}
          </span>
        )}
      </div>
    </div>
  );
}

// the shared Button: outline with the yellow fill on hover, solid yellow once picked
function Choices({
  step,
  selected,
  hidden = [],
  onPick,
}: {
  step: ChoiceStep;
  selected?: string;
  hidden?: string[];
  onPick: (id: string) => void;
}) {
  const soon = step === 'channel' ? copy.steps.channel.soon : [];
  return (
    <div className="flex flex-wrap gap-3">
      {copy.steps[step].options
        .filter((option) => !hidden.includes(option.id))
        .map((option, index) => {
          const chip = (
            <Button
              key={option.id}
              variant={selected === option.id ? 'primary' : 'outline'}
              aria-pressed={selected === option.id}
              // looks the same as the others, it just doesn't react
              aria-disabled={soon.includes(option.id) || undefined}
              onClick={soon.includes(option.id) ? undefined : () => onPick(option.id)}
              style={{ animationDelay: `${120 + index * 70}ms` }}
              className={cn(
                'contact-chip font-montserrat h-auto rounded-full px-5 py-3 text-[16px] font-medium sm:text-[17px] lg:h-auto lg:text-[17px]',
                soon.includes(option.id) && 'pointer-events-none',
              )}
            >
              {option.label}
            </Button>
          );
          if (!soon.includes(option.id)) return chip;
          return (
            <span key={option.id} className="relative inline-flex cursor-not-allowed">
              {chip}
              <span
                style={{ animationDelay: `${300 + index * 70}ms` }}
                className="contact-soon pointer-events-none absolute -top-2.5 right-3 rounded-full bg-[#007782] px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap text-white shadow-[0_2px_8px_rgba(7,11,25,0.15)]"
              >
                {copy.steps.channel.soonTag}
              </span>
            </span>
          );
        })}
    </div>
  );
}

function StepBack({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-8 block text-[15px] font-medium text-[#007782] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      ← {copy.back}
    </button>
  );
}

export function ContactPage() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [time, setTime] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [reach, setReach] = useState('');
  const [booked, setBooked] = useState(false);

  const byEmail = answers.channel === 'email';
  // calls and WhatsApp get a time; email just gets a day
  const wantsTime = !byEmail;
  const reachOk = byEmail ? /^\S+@\S+\.\S+$/.test(reach.trim()) : reach.replace(/\D/g, '').length >= 10;
  const canBook = name.trim().length > 1 && reachOk;

  const todayFrom = earliestToday();
  const minTime = answers.when === 'today' ? todayFrom : FIRST;

  // the FAQ is the landing page's 1440 design, shrunk on laptops the same way
  const [zoom, setZoom] = useState(() => landingZoomFor(document.documentElement.clientWidth));
  useEffect(() => {
    const onResize = () => setZoom(landingZoomFor(document.documentElement.clientWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const toTop = () =>
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  const shownTime = Math.max(time ?? DEFAULT_TIME, minTime);

  const next = (from: number) => window.setTimeout(() => setStep(from + 1), 260);

  const choose = (key: ChoiceStep, id: string) => {
    setAnswers((current) => ({ ...current, [key]: id }));
    if (key === 'channel') setTime(id === 'email' ? null : (current) => current ?? DEFAULT_TIME);
    if (key === 'when' && wantsTime) {
      // the time row is already showing; picking today pulls it past the hours already gone
      if (id === 'today') setTime((current) => Math.max(current ?? DEFAULT_TIME, todayFrom));
      return;
    }
    // a beat on the yellow before moving on, so the choice registers
    next(CHOICE_STEPS.indexOf(key));
  };

  const book = (event: FormEvent) => {
    event.preventDefault();
    if (!canBook) return;
    const reason = pick('reason', answers.reason);
    const day = pick('when', answers.when);
    if (byEmail && reason && day) {
      // the mail app opens over the page; the page stays put and shows the booking
      window.location.href = contactDraftLink(
        copy.teamEmail,
        { name: name.trim(), about: reason.card, when: day.card, replyTo: reach.trim() },
        copy.draft,
      );
    }
    setBooked(true);
  };

  const restart = () => {
    setAnswers({});
    setTime(null);
    setName('');
    setReach('');
    setBooked(false);
    setStep(0);
  };

  const current = CHOICE_STEPS[step];
  const channel = pick('channel', answers.channel);
  const when = pick('when', answers.when);

  return (
    <div className="font-montserrat relative min-h-dvh overflow-x-clip bg-white text-[#070b19]">
      {/* at the page root, so it fires from the bottom corners of the window, not inside the steps */}
      {booked && <ConfettiCannon fireOnMount />}

      {/* TODO(launch): drop prelaunch, and go back to LandingFooter, when the full site opens */}
      <LandingHeader prelaunch />

      {/* the glass star in the sky frames the booking: the white card sits in the middle with sky
          all the way round. on phones the photo is just the top, fading into the sky blue. clip, not hidden, so the card can still stick while you scroll */}
      <section className="relative mx-2.5 mt-[92px] overflow-clip rounded-[28px] bg-[#035ca9] px-3 py-16 sm:mx-4 sm:p-10 lg:mt-[100px] lg:rounded-[36px] lg:p-20">
        <picture>
          <source media="(min-width: 640px)" srcSet={skyLarge} />
          <img
            src={skySmall}
            alt=""
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[420px] w-full object-cover object-[center_35%] [mask-image:linear-gradient(to_bottom,black_60%,transparent)] sm:inset-0 sm:h-full sm:object-center sm:[mask-image:none]"
          />
        </picture>

        {/* phones: heading, card, steps. desktop: heading and steps on the left, the card beside them */}
        <main className="relative mx-auto grid max-w-[1180px] gap-x-20 gap-y-10 rounded-[22px] bg-white px-5 pt-10 pb-16 [grid-template-areas:'head'_'card'_'steps'] sm:px-8 lg:grid-cols-[1fr_400px] lg:rounded-[30px] lg:px-14 lg:pt-16 lg:[grid-template-areas:'head_card'_'steps_card']">
          <div className="[grid-area:head]">
            <h1 className="font-serif text-[52px] leading-[54px] tracking-[-1px] sm:text-[76px] sm:leading-[78px] sm:tracking-[-1.5px]">
              <BlurText text={copy.title} />{' '}
              <span className="italic text-[#007782]">
                <BlurText text={`${copy.titleAccent}.`} delay={200} />
              </span>
            </h1>
            <p className="mt-4 max-w-[520px] text-[17px] leading-[27px] text-[#4c5b73] sm:text-[19px] sm:leading-[30px]">{copy.subtitle}</p>
          </div>

          <div className="max-w-[620px] [grid-area:steps]">
            {booked ? (
              <div className="contact-step" aria-live="polite">
                <h2 className="font-serif text-[40px] leading-[44px] tracking-[-1px]">{copy.done.title}</h2>
                <p className="mt-3 text-[18px] leading-[28px] text-[#4c5b73]">
                  {channel && when && copy.done.body(channel.card, when.card, time === null ? null : clock(time))}
                </p>
                {byEmail && (
                  <p className="mt-3 text-[15px] leading-6 text-[#4c5b73]">
                    {copy.done.noMailApp}{' '}
                    <a
                      href={`mailto:${copy.teamEmail}`}
                      className="font-medium text-[#007782] underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                    >
                      {copy.teamEmail}
                    </a>
                    .
                  </p>
                )}
                <Button variant="outline" className="mt-8 h-14 px-8" onClick={restart}>
                  {copy.done.again}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  {Array.from({ length: TOTAL }, (_, index) => (
                    <span
                      key={index}
                      className={cn(
                        'h-1.5 rounded-full transition-all duration-500',
                        index <= step ? 'w-8 bg-[#0b0f19]' : 'w-4 bg-[#dce2eb]',
                      )}
                    />
                  ))}
                  <span className="ml-1 text-[14px] text-[#617088]">{copy.stepOf(step + 1, TOTAL)}</span>
                </div>

                {/* each step blurs in as the last one hands over */}
                <div key={step} className="contact-step mt-6">
                  {current ? (
                    <>
                      <h2 className="font-head text-[24px] leading-8 font-semibold sm:text-[28px] sm:leading-9">
                        {copy.steps[current].question}
                      </h2>
                      <div className="mt-6">
                        <Choices
                          step={current}
                          selected={answers[current]}
                          // too late in the day for a call today
                          hidden={current === 'when' && wantsTime && todayFrom > LAST ? ['today'] : []}
                          onPick={(id) => choose(current, id)}
                        />
                      </div>
                      {current === 'when' && wantsTime && (
                        <div className="contact-step mt-8">
                          <div className="flex max-w-[360px] items-center justify-between gap-4 rounded-[16px] border border-[#dce2eb] bg-white px-5 py-4">
                            <span className="font-head text-[17px] font-semibold text-[#0b0f19]">{copy.steps.when.time}</span>
                            <AdaptiveStepper
                              label={copy.steps.when.time}
                              value={shownTime}
                              min={minTime}
                              max={LAST}
                              step={30}
                              format={clock}
                              valueWidth={112}
                              onChange={setTime}
                            />
                          </div>
                          <Button className="mt-8 h-14 px-10 text-[16px]" disabled={!answers.when} onClick={() => setStep(step + 1)}>
                            {copy.steps.when.next}
                          </Button>
                        </div>
                      )}
                    </>
                  ) : (
                    <form onSubmit={book} noValidate>
                      <h2 className="font-head text-[24px] leading-8 font-semibold sm:text-[28px] sm:leading-9">
                        {copy.steps.details.question}
                      </h2>
                      <div className="mt-6 flex flex-col gap-4">
                        <FloatingInput
                          label={copy.steps.details.name}
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                          autoComplete="name"
                          autoFocus
                        />
                        <FloatingInput
                          label={byEmail ? copy.steps.details.email : copy.steps.details.phone}
                          value={reach}
                          onChange={(event) => setReach(event.target.value)}
                          type={byEmail ? 'email' : 'tel'}
                          inputMode={byEmail ? 'email' : 'tel'}
                          autoComplete={byEmail ? 'email' : 'tel'}
                        />
                      </div>
                      <Button type="submit" disabled={!canBook} className="mt-8 h-14 px-10 text-[16px]">
                        {copy.steps.details.confirm}
                      </Button>
                    </form>
                  )}
                </div>

                {step > 0 && <StepBack onClick={() => setStep(step - 1)} />}
              </>
            )}
          </div>

          <div className="flex justify-center [grid-area:card] lg:sticky lg:top-28 lg:self-start lg:pt-10">
            <ChatCard answers={answers} time={wantsTime ? time : null} name={name} booked={booked} />
          </div>
        </main>
      </section>

      {/* the same questions as the landing page; "Talk to us" there brings you back up to the booking */}
      <div style={{ zoom }}>
        <FaqSection onTalkToUs={toTop} />
        <div className="mt-2.5">
          <LaunchFooter />
        </div>
      </div>
      <ProgressiveBlur />
    </div>
  );
}
