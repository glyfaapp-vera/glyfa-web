import { Fragment, useLayoutEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { TextLink } from '@/components/ui/TextLink';
import { AUTH_HERO_IMAGE_URL } from '@/data/assets';
import { heroCopy, pageCopy } from '@/data/authCopy';
import { privacyNotice, termsOfService, type LegalBlock } from '@/data/legalDocs';
import { metaCopy } from '@/data/metaCopy';
import { usePageDescription } from '@/lib/pageMeta';

const DOCS = { terms: termsOfService, privacy: privacyNotice } as const;

const LINK = 'font-medium text-[#0e7c86] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e7c86]';

// the contact email and the regulator's site become links; everything else is plain text
function withLinks(text: string): ReactNode {
  return text.split(/(admin@glyfaapp\.com|ndpc\.gov\.ng)/).map((part, index) => {
    if (part === 'admin@glyfaapp.com') {
      return (
        <a key={index} href={`mailto:${part}`} className={LINK}>
          {part}
        </a>
      );
    }
    if (part === 'ndpc.gov.ng') {
      return (
        <a key={index} href="https://ndpc.gov.ng" target="_blank" rel="noreferrer" className={LINK}>
          {part}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

// a real table from tablets up; on phones each row becomes a small card so nothing scrolls sideways
function LegalTable({ head, rows }: Extract<LegalBlock, { kind: 'table' }>) {
  return (
    <>
      <table className="hidden w-full border-collapse text-left text-[14px] leading-[22px] sm:table">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="border border-[#dce2eb] bg-[#070b19] px-3 py-2 font-semibold text-white">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join('|')}>
              {row.map((cell, index) => (
                <td key={index} className="border border-[#dce2eb] px-3 py-2 align-top text-[#34415a]">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col gap-2 sm:hidden">
        {rows.map((row) => (
          <li key={row.join('|')} className="rounded-[14px] border border-[#dce2eb] px-4 py-3 text-[14px] leading-[22px]">
            <p className="font-semibold text-[#070b19]">{row[0]}</p>
            {row.slice(1).map((cell, index) => (
              <p key={index} className="mt-1 text-[#34415a]">
                <span className="text-[#617088]">{head[index + 1]}: </span>
                {cell}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

export function LegalPage({ kind }: { kind: 'terms' | 'privacy' }) {
  const navigate = useNavigate();
  const copy = pageCopy.legal;
  const doc = DOCS[kind];
  usePageDescription(metaCopy[kind].description);
  // linked from the bottom of the landing page, so start reading at the top, not where that page was
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [kind]);

  // opened in a new tab from the sign-up footnote, so there may be no history
  const goBack = () => (window.history.length > 1 ? navigate(-1) : window.close());

  return (
    <AuthLayout hero={{ ...heroCopy.main, imageUrl: AUTH_HERO_IMAGE_URL }} onBack={goBack} spacing="compact">
      <article className="pb-10">
        <AuthHeading title={doc.title} description={copy.effective(doc.effective)} />
        <p className="text-[15px] leading-[24px] text-[#34415a]">{withLinks(doc.intro)}</p>
        {doc.sections.map((section) => (
          <section key={section.heading} className="mt-7">
            <h2 className="font-head text-[17px] leading-[26px] font-semibold text-[#0b0f19]">{section.heading}</h2>
            <div className="mt-2 flex flex-col gap-3">
              {section.blocks.map((block, index) =>
                block.kind === 'p' ? (
                  <p key={index} className="text-[15px] leading-[24px] text-[#34415a]">
                    {withLinks(block.text)}
                  </p>
                ) : (
                  <LegalTable key={index} {...block} />
                ),
              )}
            </div>
          </section>
        ))}
        <TextLink onClick={goBack} className="mt-10">
          {copy.back}
        </TextLink>
      </article>
    </AuthLayout>
  );
}
