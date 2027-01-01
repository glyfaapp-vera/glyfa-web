import type { ReactNode } from 'react';
import bellIcon from '@/assets/icons/solar-bell.svg';
import checkIcon from '@/assets/icons/solar-check-circle.svg';
import linkIcon from '@/assets/icons/solar-link.svg';
import walletIcon from '@/assets/launch/wallet.svg';
import whyBookings from '@/assets/launch/why-bookings.webp';
import whyCustomers from '@/assets/launch/why-customers.webp';
import whyDeposit from '@/assets/launch/why-deposit.webp';
import whyProfit from '@/assets/launch/why-profit.webp';
import whyProof from '@/assets/launch/why-proof.webp';
import { launchCopy } from '@/data/launchCopy';
import { cn } from '@/lib/cn';
import { LockIcon } from './LockIcon';
import { BlurHeading, Reveal } from './Reveal';

const copy = launchCopy.why;

// "Why choose wrap": navy panel, five photo tiles with a small app card on each, and a strip

/** an icon in the teal of the text beside it */
function TealIcon({ src, className }: { src: string; className: string }) {
  return <span aria-hidden="true" className={cn('inline-block shrink-0 bg-[#007782]', className)} style={{ mask: `url("${src}") center / contain no-repeat` }} />;
}

function Tile({ photo, title, body, note, card, cardClass, className, photoClass, wait }: {
  photo: string;
  title: string;
  body: string;
  note?: string;
  card: ReactNode;
  cardClass: string;
  className: string;
  photoClass?: string;
  wait?: number;
}) {
  return (
    <Reveal wait={wait} className={cn('relative overflow-hidden rounded-[24px] lg:rounded-[28px]', className)}>
      <img src={photo} alt="" loading="lazy" className={cn('absolute inset-0 size-full object-cover', photoClass)} />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,11,25,0)_30%,rgba(7,11,25,0.6)_60%,rgba(7,11,25,0.95)_100%)] lg:bg-[linear-gradient(180deg,rgba(7,11,25,0)_30%,rgba(7,11,25,0.55)_62%,rgba(7,11,25,0.94)_100%)]" />
      {/* a picture of the app, described by the text under it */}
      <div aria-hidden="true" className={cn('absolute rounded-[16px] bg-white p-3.5 text-[#070b19] shadow-[0_14px_32px_rgba(7,11,25,0.28)] lg:rounded-[18px] lg:p-4 lg:shadow-[0_16px_40px_rgba(7,11,25,0.28)]', cardClass)}>
        {card}
      </div>
      <div className="absolute inset-x-[22px] bottom-[22px] text-white lg:inset-x-7 lg:bottom-7">
        <h3 className="text-[21px] leading-[27px] font-semibold lg:text-[24px] lg:leading-[31px]">{title}</h3>
        <p className="mt-2 max-w-[560px] text-[14px] leading-[21px] text-white/78 lg:mt-2.5 lg:text-[15px] lg:leading-[23px]">{body}</p>
        {note && <p className="mt-2 max-w-[560px] text-[11px] leading-4 text-white/70 lg:mt-2.5 lg:text-[12px] lg:leading-[18px]">{note}</p>}
      </div>
    </Reveal>
  );
}

const Chip = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={cn('rounded-full px-[9px] py-1 text-[11px] leading-[13px] font-semibold lg:px-2.5 lg:py-[5px]', className)}>{children}</span>
);

const ProofCard = () => (
  <>
    <div className="flex items-center justify-between">
      <span className="text-[13px] font-semibold lg:text-[14px]">{copy.proof.card}</span>
      <Chip className="bg-[#e5f3f4] text-[#007782]">{copy.proof.count}</Chip>
    </div>
    <ul className="mt-2.5 flex flex-col gap-2.5 lg:mt-3 lg:gap-3">
      {copy.proof.jobs.map((job, index) => (
        <li key={job.title} className={cn('launch-item flex items-center gap-2 lg:gap-2.5', index === 2 && 'max-lg:hidden')} style={{ ['--wait' as string]: `${500 + index * 260}ms` }}>
          <TealIcon src={checkIcon} className="size-[18px] lg:size-5" />
          <span>
            <span className="block text-[12px] leading-[15px] font-semibold">{job.title}</span>
            <span className="mt-0.5 block text-[11px] leading-[13px] text-[#4c5b73]">{job.line}</span>
          </span>
        </li>
      ))}
    </ul>
  </>
);

const DepositCard = () => (
  <>
    <p className="text-[11px] leading-[13px] font-medium text-[#4c5b73]">{copy.deposit.card}</p>
    <p className="font-body mt-1 text-[26px] leading-[31px] font-semibold tracking-[-0.02em] lg:mt-2 lg:text-[30px] lg:leading-9">{copy.deposit.amount}</p>
    <p className="mt-1 text-[11px] leading-[13px] whitespace-nowrap text-[#4c5b73] lg:mt-2">{copy.deposit.line}</p>
    <p className="mt-2.5 flex items-center gap-1.5 text-[12px] leading-[15px] font-semibold text-[#007782] lg:mt-2 lg:border-t lg:border-[#e6e9ef] lg:pt-2">
      <TealIcon src={walletIcon} className="size-[15px] lg:size-4" />
      {copy.deposit.paid}
    </p>
  </>
);

const ProfitCard = () => (
  <>
    <p className="text-[13px] leading-4 font-semibold">{copy.profit.card}</p>
    {copy.profit.rows.map((row) => (
      <p key={row.label} className="mt-2.5 flex justify-between text-[12px] leading-[15px] text-[#4c5b73]">
        <span>{row.label}</span>
        <span className="font-body font-medium">{row.value}</span>
      </p>
    ))}
    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e6e9ef]">
      <div className="launch-bar h-full w-[71%] rounded-full bg-[#007782]" />
    </div>
    <div className="mt-2.5 flex items-center justify-between">
      <span className="flex items-center gap-1.5 text-[12px] font-medium">
        {copy.profit.keep}
        <span className="font-body text-[17px] leading-[21px] font-semibold lg:text-[18px]">{copy.profit.kept}</span>
      </span>
      <Chip className="bg-[#eeff00]">{copy.profit.share}</Chip>
    </div>
  </>
);

const BookingsCard = () => (
  <>
    <p className="flex w-fit items-center gap-1.5 rounded-full bg-[#f2f4f7] px-2.5 py-[6px] text-[12px] leading-[15px] font-medium lg:py-[7px]">
      <img src={linkIcon} alt="" className="size-3.5" />
      {copy.bookings.link}
    </p>
    <p className="mt-3 text-[12px] leading-[15px] font-semibold text-[#4c5b73] max-lg:hidden">{copy.bookings.day}</p>
    <p className="mt-2.5 flex gap-1.5 text-[11px] leading-[13px] font-medium whitespace-nowrap lg:mt-3">
      {copy.bookings.times.map((time) => (
        <span key={time} className={cn('rounded-[9px] px-[9px] py-1.5 lg:rounded-[10px] lg:px-2.5 lg:py-[7px]', time === copy.bookings.picked ? 'bg-[#eeff00] font-semibold' : 'bg-[#f2f4f7]')}>
          {time}
        </span>
      ))}
    </p>
    <p className="mt-2.5 flex items-center gap-1.5 text-[11px] leading-[13px] font-medium whitespace-nowrap text-[#007782] lg:mt-3">
      <TealIcon src={bellIcon} className="size-3.5" />
      {copy.bookings.reminder}
    </p>
  </>
);

const CustomersCard = () => (
  <>
    {copy.customers.fields.map((field) => (
      <div key={field.label} className="mb-2 lg:mb-2.5">
        <p className="text-[10px] leading-3 font-medium text-[#4c5b73] lg:text-[11px] lg:leading-[13px]">{field.label}</p>
        <p className="mt-1 rounded-[9px] border border-[#d9dee6] px-[11px] py-2 text-[11px] leading-[13px] font-medium whitespace-nowrap lg:mt-[5px] lg:rounded-[10px] lg:px-3 lg:py-[9px] lg:text-[12px] lg:leading-[15px]">{field.value}</p>
      </div>
    ))}
    <p className="rounded-full bg-[#070b19] py-[9px] text-center text-[11px] leading-[13px] font-semibold text-white lg:py-2.5 lg:text-[12px] lg:leading-[15px]">{copy.customers.button}</p>
    <p className="mt-2 flex items-center gap-1.5 text-[10px] leading-[13px] font-medium text-[#007782] lg:mt-2.5 lg:text-[11px]">
      <TealIcon src={checkIcon} className="size-3.5" />
      {copy.customers.note}
    </p>
  </>
);

export function WhySection() {
  return (
    <section className="mx-auto max-w-[1440px] px-3 lg:px-10">
      <div className="relative overflow-hidden rounded-[32px] bg-[#070b19] px-4 pt-14 pb-4 sm:px-8 sm:pb-8 lg:rounded-[40px] lg:px-14 lg:pt-24 lg:pb-14">
        <div aria-hidden="true" className="absolute top-[-400px] left-[620px] size-[900px] bg-[radial-gradient(closest-side,rgba(0,119,130,0.5),rgba(0,119,130,0.3)_45%,transparent)] max-lg:hidden" />
        <div className="relative px-2 lg:px-0 lg:text-center">
          <p className="text-[12px] leading-[15px] font-semibold tracking-[0.14em] text-[#eeff00] lg:text-[13px] lg:leading-4">{copy.tag}</p>
          <BlurHeading text={copy.title} className="mt-2.5 text-[44px] leading-none tracking-[-0.01em] text-white lg:mt-3.5 lg:text-[76px] lg:tracking-[-0.015em]" />
        </div>
        <div className="relative mt-7 grid gap-3.5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-[repeat(3,402.67px)] lg:gap-5">
          <Tile photo={whyProof} {...copy.proof} card={<ProofCard />} cardClass="top-5 left-5 w-[250px] lg:top-7 lg:left-7 lg:w-[300px]" className="h-[540px] sm:col-span-2 lg:h-[560px]" />
          <Tile photo={whyDeposit} title={copy.deposit.title} body={copy.deposit.body} card={<DepositCard />} cardClass="top-5 right-5 w-[214px] lg:top-7 lg:right-6 lg:w-[236px]" className="h-[460px] lg:h-[560px]" wait={120} />
          <Tile photo={whyProfit} title={copy.profit.title} body={copy.profit.body} card={<ProfitCard />} cardClass="top-5 left-5 w-[230px] lg:top-6 lg:left-6 lg:w-[250px]" className="h-[460px] lg:h-[480px]" />
          <Tile photo={whyBookings} title={copy.bookings.title} body={copy.bookings.body} card={<BookingsCard />} cardClass="top-5 left-5 lg:top-6 lg:left-6" className="h-[460px] lg:h-[480px]" wait={120} />
          <Tile photo={whyCustomers} title={copy.customers.title} body={copy.customers.body} card={<CustomersCard />} cardClass="top-5 left-5 w-[176px] lg:top-6 lg:left-6 lg:w-[214px]" className="h-[460px] lg:h-[480px]" photoClass="lg:object-[50%_26%]" wait={240} />
          <Reveal className="rounded-[24px] border border-white/8 bg-[#111a2e] px-[22px] py-6 text-white sm:col-span-2 lg:col-span-3 lg:flex lg:items-center lg:rounded-[28px] lg:px-8 lg:py-8">
            <span className="grid size-14 shrink-0 place-items-center rounded-full border-[1.5px] border-[#eeff00] text-[#eeff00] lg:size-[72px]">
              <LockIcon className="size-6 lg:size-7" />
            </span>
            <div className="mt-4 lg:mt-0 lg:ml-7 lg:flex-1">
              <h3 className="text-[21px] leading-[27px] font-semibold lg:text-[24px] lg:leading-[31px]">{copy.yours.title}</h3>
              <p className="mt-2 text-[14px] leading-[21px] text-white/72 lg:text-[15px] lg:leading-[23px]">{copy.yours.body}</p>
            </div>
            <p className="mt-4 flex w-fit items-center gap-2.5 rounded-[14px] bg-white/6 py-2.5 pr-2.5 pl-3.5 text-[12px] font-medium text-white/70 lg:mt-0 lg:mr-2 lg:gap-3 lg:rounded-[16px] lg:py-3 lg:pr-3 lg:pl-4 lg:text-[13px]">
              {copy.yours.label}
              <span className="rounded-full bg-white px-[9px] py-1 text-[11px] leading-[13px] font-semibold text-[#070b19] lg:px-2.5 lg:py-[5px] lg:text-[12px] lg:leading-[15px]">{copy.yours.value}</span>
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
