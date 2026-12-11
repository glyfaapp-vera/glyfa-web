import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAppData } from '@/components/app/AppShell';
import { BackLink } from '@/components/app/BackLink';
import { PageCard } from '@/components/app/PageCard';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { ButtonIcon } from '@/components/ui/ButtonIcon';
import { Callout } from '@/components/ui/Callout';
import { LinkButton } from '@/components/ui/LinkButton';
import { ListRow, Pill } from '@/components/ui/ListRow';
import { ServerPagedList } from '@/components/ui/PagedList';
import { ListRowsSkeleton, SkeletonReveal, useSkeletonTiming } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { Switch } from '@/components/ui/Switch';
import { useToast } from '@/components/ui/Toast';
import { customerCopy as copy } from '@/data/customerCopy';
import { useServerList } from '@/hooks/usePagedList';
import { downloadCsv, parseCsv } from '@/lib/csv';
import { formatPhoneForDisplay } from '@/lib/phone';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { customerApi, type ConsentEntry, type CustomerStats, type ImportPreview, type ImportResult, type MarketingExport } from '@/services/customerApi';
import { ChipGroup } from '../services/ChipGroup';
import { TickIllustration } from '../security/SecurityIcons';
import { useFlowStep } from '../useFlowStep';
import { CONTACT_FIELDS, IMPORTED_FIELDS, matchColumns, toContacts, type ColumnMatch } from './importRules';

type Step = 'hub' | 'columns' | 'review' | 'done' | 'consent' | 'export';

const SLUGS: Record<Step, string> = {
  hub: '',
  columns: 'columns',
  review: 'review',
  done: 'imported',
  consent: 'consent',
  export: 'export',
};

type Source = 'file' | 'phone' | 'app';
const SOURCES: readonly Source[] = ['file', 'phone', 'app'];

/** the file being imported, kept while the owner moves between its steps */
interface ImportFile {
  fileName: string;
  headers: string[];
  rows: string[][];
  columns: ColumnMatch;
}

// the design's 760px column on desktop; on phones the actions sit at the bottom (no tab bar here)
const columnClass = 'flex flex-col lg:max-w-[760px] max-lg:min-h-[calc(100dvh-7rem)]';
const actionsClass = 'mt-6 flex flex-col gap-2.5 max-lg:mt-auto max-lg:pt-6 lg:flex-row lg:items-center lg:gap-3';
// desktop: the text button sits right after the 280px main button, as in the design
const besidePrimary = 'lg:mx-0 lg:w-[220px]';
const sectionTitleClass = 'font-head mt-4 mb-4 text-[15px] font-semibold text-[#070b19]';

// M-37 (with M-38 consent and M-06's customer count). owner only; staff get the locked page
export function CustomersFlow() {
  const { business } = useAppData();
  const { step, goTo } = useFlowStep<Step>('/app/customers', SLUGS);
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<ImportFile | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  usePageTitle(copy.hub.title);

  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (step === null) return <NotFoundPage />;

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    let table: string[][];
    try {
      table = parseCsv(await picked.text());
    } catch {
      toast({ tone: 'error', ...copy.file.unreadable });
      return;
    }
    const [headers, ...rows] = table;
    if (!headers || headers.length < 2) {
      toast({ tone: 'error', ...copy.file.unreadable });
      return;
    }
    if (rows.length === 0) {
      toast({ tone: 'error', ...copy.file.empty });
      return;
    }
    const trimmed = headers.map((header) => header.trim());
    setFile({ fileName: picked.name, headers: trimmed, rows, columns: matchColumns(trimmed) });
    setResult(null);
    goTo('columns', { replace: step !== 'hub' });
  }

  const chooseFile = () => fileInput.current?.click();

  // a refresh mid-import has nothing to show
  const needsFile = step === 'columns' || step === 'review';
  if (needsFile && !file) return <Navigate to="/app/customers" replace />;
  if (step === 'done' && (!file || !result)) return <Navigate to="/app/customers" replace />;

  let content: ReactNode;
  if (step === 'hub') content = <HubStep onImport={chooseFile} onExport={() => goTo('export')} />;
  else if (step === 'columns') {
    content = (
      <ColumnsStep
        file={file!}
        onBack={() => goTo('hub')}
        onChooseAnother={chooseFile}
        onReview={(columns) => {
          setFile({ ...file!, columns });
          goTo('review');
        }}
      />
    );
  } else if (step === 'review') {
    content = (
      <ReviewStep
        file={file!}
        onBack={() => goTo('columns')}
        onImported={(imported) => {
          setResult(imported);
          goTo('done', { replace: true });
        }}
      />
    );
  } else if (step === 'done') content = <DoneStep file={file!} result={result!} onMarkWhoAgreed={() => goTo('consent')} />;
  else if (step === 'consent') content = <ConsentStep onBack={() => goTo('hub')} onSaved={() => goTo('hub')} />;
  else content = <ExportStep onBack={() => goTo('hub')} />;

  return (
    <>
      <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => void onFile(event)} />
      <div key={step} className="animate-step">
        {content}
      </div>
    </>
  );
}

/** loads one thing with the usual skeleton timing, error and retry */
function useLoad<T>(fetch: () => Promise<T>) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'failed' } | { status: 'ready'; data: T }>({ status: 'loading' });
  const fetchRef = useRef(fetch);
  useEffect(() => {
    fetchRef.current = fetch;
  });

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    setState({ status: 'loading' });
    try {
      const data = await fetchRef.current();
      if (!isCancelled()) setState({ status: 'ready', data });
    } catch {
      if (!isCancelled()) setState({ status: 'failed' });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  const timing = useSkeletonTiming(state.status === 'loading');
  return { state, retry: () => void load(), ...timing };
}

function LoadFailed({ message, retryLabel, onRetry }: { message: string; retryLabel: string; onRetry: () => void }) {
  return (
    <>
      <Callout tone="error" live>
        {message}
      </Callout>
      <Button variant="outline" fullWidth className="mt-4 lg:w-auto lg:self-start" onClick={onRetry}>
        {retryLabel}
      </Button>
    </>
  );
}

// M-37.1
function HubStep({ onImport, onExport }: { onImport: () => void; onExport: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [source, setSource] = useState<Source>('file');
  const { state, retry, showSkeleton, showContent } = useLoad<CustomerStats>(() => customerApi.getStats());
  const hub = copy.hub;

  function startImport() {
    if (source === 'phone') {
      toast({ tone: 'info', ...hub.phoneNotYet });
      return;
    }
    // another booking app means the file it exported
    onImport();
  }

  let body: ReactNode;
  if (state.status === 'failed') body = <LoadFailed message={hub.loadFailed} retryLabel={hub.retry} onRetry={retry} />;
  else if (state.status === 'loading' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={2} withPill={false} /> : null;
  else {
    body = (
      <SkeletonReveal>
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile value={state.data.customers} label={hub.customers} />
          <StatTile value={state.data.agreedToMarketing} label={hub.agreed} />
        </div>
      </SkeletonReveal>
    );
  }

  return (
    <div className={columnClass}>
      <BackLink label={hub.back} onClick={() => navigate('/app/more')} />
      <AuthHeading title={hub.title} description={hub.subtitle} />
      <PageCard className="max-lg:flex-1">
        {body}
        <ChipGroup
          label={hub.sourceLabel}
          options={SOURCES}
          value={source}
          onChange={setSource}
          format={(value) => hub.sources[value]}
          className="mt-4 [&_legend]:mb-4 [&_legend]:text-[15px]"
        />
        <div className={actionsClass}>
          <Button fullWidth className="lg:w-[280px]" onClick={startImport}>
            <ButtonIcon name="upload" />
            {hub.import}
          </Button>
          <Button variant="outline" fullWidth className="lg:w-[280px]" onClick={onExport}>
            <ButtonIcon name="download" />
            {hub.export}
          </Button>
        </div>
      </PageCard>
    </div>
  );
}

// M-37.2 and, when no phone column matched, M-37.2a
function ColumnsStep({
  file,
  onBack,
  onChooseAnother,
  onReview,
}: {
  file: ImportFile;
  onBack: () => void;
  onChooseAnother: () => void;
  onReview: (columns: ColumnMatch) => void;
}) {
  const matched = matchColumns(file.headers);
  const [phoneColumn, setPhoneColumn] = useState<number | null>(null);
  const cols = copy.columns;

  if (matched.phone === null) {
    const none = copy.noPhone;
    return (
      <div className={columnClass}>
        <BackLink label={cols.back} onClick={onBack} />
        <AuthHeading title={none.title} description={none.subtitle(file.fileName, file.rows.length)} />
        <PageCard className="max-lg:flex-1">
          <Callout tone="error" title={none.errorTitle}>
            {none.errorBody}
          </Callout>
          <ChipGroup
            label={none.pick}
            options={file.headers.map((_, index) => index)}
            value={phoneColumn}
            onChange={setPhoneColumn}
            format={(index) => file.headers[index] || `Column ${index + 1}`}
            className="mt-4 [&_legend]:mb-4 [&_legend]:text-[15px]"
          />
          <div className={actionsClass}>
            <Button
              fullWidth
              className="lg:w-[280px]"
              disabled={phoneColumn === null}
              onClick={() => onReview({ ...matched, phone: phoneColumn, name: matched.name === phoneColumn ? null : matched.name })}
            >
              <ButtonIcon name="arrow-right" />
              {cols.review}
            </Button>
            <LinkButton icon="refresh-link" onClick={onChooseAnother} className={besidePrimary}>
              {cols.chooseAnother}
            </LinkButton>
          </div>
        </PageCard>
      </div>
    );
  }

  return (
    <div className={columnClass}>
      <BackLink label={cols.back} onClick={onBack} />
      <AuthHeading title={cols.title} description={cols.subtitle(file.fileName, file.rows.length)} />
      <PageCard className="max-lg:flex-1">
        <ul className="flex flex-col gap-2">
          {CONTACT_FIELDS.map((field) => {
            const column = matched[field];
            const imported = column !== null && IMPORTED_FIELDS.includes(field);
            return (
              <li key={field}>
                <ListRow
                  title={cols.fields[field]}
                  description={column === null ? cols.notInFile : cols.from(file.headers[column]!)}
                  trailing={imported ? <Pill tone="success">{cols.matched}</Pill> : <Pill>{cols.skip}</Pill>}
                />
              </li>
            );
          })}
        </ul>
        <Callout tone="info" title={cols.tidiedTitle} className="mt-4">
          {cols.tidiedBody}
        </Callout>
        <div className={actionsClass}>
          <Button fullWidth className="lg:w-[280px]" onClick={() => onReview(matched)}>
            <ButtonIcon name="arrow-right" />
            {cols.review}
          </Button>
          <LinkButton icon="refresh-link" onClick={onChooseAnother} className={besidePrimary}>
            {cols.chooseAnother}
          </LinkButton>
        </div>
      </PageCard>
    </div>
  );
}

// M-37.3
function ReviewStep({ file, onBack, onImported }: { file: ImportFile; onBack: () => void; onImported: (result: ImportResult) => void }) {
  const toast = useToast();
  const [contacts] = useState(() => toContacts(file.rows, file.columns));
  const { state, retry, showSkeleton, showContent } = useLoad<ImportPreview>(() => customerApi.previewImport(contacts));
  const [importing, setImporting] = useState(false);
  const review = copy.review;

  async function confirm() {
    setImporting(true);
    try {
      onImported(await customerApi.importContacts(contacts));
    } catch (error) {
      toast({ tone: 'error', title: review.failed, description: requestErrorMessage(error) });
      setImporting(false);
    }
  }

  let body: ReactNode;
  if (state.status === 'failed') body = <LoadFailed message={review.loadFailed} retryLabel={review.retry} onRetry={retry} />;
  else if (state.status === 'loading' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={3} /> : null;
  else {
    const preview = state.data;
    const count = preview.newCount + preview.merges.length;
    body = (
      <SkeletonReveal className="flex flex-1 flex-col">
        <div className="grid grid-cols-3 gap-2.5">
          <StatTile value={preview.newCount} label={review.new} />
          <StatTile value={preview.merges.length} label={review.merged} />
          <StatTile value={preview.skips.length} label={review.skipped} />
        </div>
        {preview.merges.length > 0 && (
          <>
            <h2 className={sectionTitleClass}>{review.mergesTitle}</h2>
            <ul className="flex flex-col gap-2">
              {preview.merges.map((merge) => (
                <li key={merge.line}>
                  <ListRow title={merge.name} description={review.mergeReason[merge.reason]} trailing={<Pill tone="success">{review.merge}</Pill>} />
                </li>
              ))}
            </ul>
          </>
        )}
        {preview.skips.length > 0 && (
          <>
            <h2 className={sectionTitleClass}>{review.skipsTitle}</h2>
            <ul className="flex flex-col gap-2">
              {preview.skips.map((skip) => (
                <li key={skip.line}>
                  <ListRow title={review.row(skip.line, skip.name)} description={review.skipReason[skip.reason]} trailing={<Pill>{review.skip}</Pill>} />
                </li>
              ))}
            </ul>
          </>
        )}
        <div className={actionsClass}>
          <Button fullWidth className="lg:w-[280px]" loading={importing} disabled={count === 0} onClick={() => void confirm()}>
            <ButtonIcon name="upload" />
            {review.import(count)}
          </Button>
          <LinkButton icon="arrow-left-link" onClick={onBack} disabled={importing} className={besidePrimary}>
            {review.backToColumns}
          </LinkButton>
        </div>
      </SkeletonReveal>
    );
  }

  return (
    <div className={columnClass}>
      <BackLink label={copy.columns.back} onClick={onBack} />
      <AuthHeading title={review.title} description={review.subtitle(contacts.length)} />
      <PageCard className="max-lg:flex-1">{body}</PageCard>
    </div>
  );
}

// M-37.4. TODO(design): the second, text button is still labelled "Button" in the design; left out until it's named
function DoneStep({ file, result, onMarkWhoAgreed }: { file: ImportFile; result: ImportResult; onMarkWhoAgreed: () => void }) {
  const done = copy.done;
  const rows = [
    { title: done.added, description: done.addedSub, value: result.added, tone: 'success' as const },
    { title: done.merged, description: done.mergedSub, value: result.merged, tone: 'success' as const },
    { title: done.skipped, description: done.skippedSub, value: result.skipped, tone: 'neutral' as const },
  ];

  return (
    // desktop: a 600px card in the middle of the page
    <div className="flex flex-col max-lg:min-h-[calc(100dvh-7rem)] lg:min-h-[calc(100vh-180px)] lg:items-center lg:justify-center">
      <PageCard className="max-lg:flex-1 lg:w-full lg:max-w-[600px]">
        <div className="text-center">
          <TickIllustration />
          <AuthHeading title={done.title} description={done.subtitle(result.rows, file.fileName)} />
        </div>
        <ul className="flex flex-col gap-1.5">
          {rows.map((row) => (
            <li key={row.title}>
              <ListRow title={row.title} description={row.description} trailing={<Pill tone={row.tone}>{row.value}</Pill>} />
            </li>
          ))}
        </ul>
        <Callout tone="notice" title={done.noticeTitle} className="mt-3">
          {done.noticeBody}
        </Callout>
        <div className="mt-6 flex flex-col max-lg:mt-auto max-lg:pt-6">
          <Button fullWidth onClick={onMarkWhoAgreed}>
            <ButtonIcon name="check" />
            {done.markWhoAgreed}
          </Button>
        </div>
      </PageCard>
    </div>
  );
}

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// M-37.5 (M-38)
function ConsentStep({ onBack, onSaved }: { onBack: () => void; onSaved: () => void }) {
  const toast = useToast();
  const list = useServerList<ConsentEntry>((input) => customerApi.listConsent(input));
  // only what the owner changed, by customer
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const consent = copy.consent;
  const changed = Object.keys(changes).length > 0;

  function flip(entry: ConsentEntry, agreed: boolean) {
    setChanges((previous) => {
      const next = { ...previous };
      if (agreed === (entry.consent !== null)) delete next[entry.id];
      else next[entry.id] = agreed;
      return next;
    });
  }

  async function save() {
    setSaving(true);
    try {
      await customerApi.saveConsent(Object.entries(changes).map(([id, agreed]) => ({ id, agreed })));
      toast(consent.saved);
      onSaved();
    } catch (error) {
      toast({ tone: 'error', title: consent.failed, description: requestErrorMessage(error) });
      setSaving(false);
    }
  }

  return (
    <div className={columnClass}>
      <BackLink label={consent.back} onClick={onBack} />
      <AuthHeading title={consent.title} description={consent.subtitle} />
      <PageCard className="max-lg:flex-1">
        <ServerPagedList
          list={list}
          empty={consent.empty}
          getKey={(entry) => entry.id}
          renderItem={(entry) => {
            const on = changes[entry.id] ?? entry.consent !== null;
            return (
              <ListRow
                title={entry.name}
                description={entry.consent ? consent.agreed(dayMonth(entry.consent.agreedAt), entry.consent.method) : consent.notAsked[entry.source]}
                trailing={<Switch size="lg" checked={on} disabled={saving} label={consent.toggle(entry.name)} onChange={(next) => flip(entry, next)} />}
              />
            );
          }}
        />
        <Callout tone="info" title={consent.noticeTitle} className="mt-4">
          {consent.noticeBody}
        </Callout>
        <div className={actionsClass}>
          <Button fullWidth className="lg:w-[280px]" loading={saving} disabled={!changed} onClick={() => void save()}>
            <ButtonIcon name="check" />
            {consent.save}
          </Button>
        </div>
      </PageCard>
    </div>
  );
}

const PREVIEW_ROWS = 3;

// M-37.6. the file keeps +234 numbers so other tools can read them; the screen shows them the local way
function ExportStep({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const { state, retry, showSkeleton, showContent } = useLoad<MarketingExport>(() => customerApi.getMarketingExport());
  const exp = copy.export;

  function download(data: MarketingExport) {
    downloadCsv([[...exp.header], ...data.included.map((contact) => [contact.name, contact.phone, contact.email])], exp.fileName);
    toast(exp.done(data.included.length));
  }

  let body: ReactNode;
  if (state.status === 'failed') body = <LoadFailed message={exp.loadFailed} retryLabel={exp.retry} onRetry={retry} />;
  else if (state.status === 'loading' || !showContent) body = showSkeleton ? <ListRowsSkeleton rows={3} /> : null;
  else {
    const data = state.data;
    body = (
      <SkeletonReveal className="flex flex-1 flex-col">
        <div className="grid grid-cols-2 gap-2.5">
          <StatTile value={data.included.length} label={exp.included} />
          <StatTile value={data.leftOut} label={exp.leftOut} />
        </div>
        {data.included.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {data.included.slice(0, PREVIEW_ROWS).map((contact) => (
              <li key={contact.id}>
                <ListRow title={contact.name} description={formatPhoneForDisplay(contact.phone)} trailing={<Pill tone="success">{exp.agreed}</Pill>} />
              </li>
            ))}
          </ul>
        )}
        {data.leftOut > 0 && (
          <Callout tone="notice" title={exp.leftOutTitle(data.leftOut)} className="mt-4">
            {exp.leftOutBody}
          </Callout>
        )}
        <div className={actionsClass}>
          <Button fullWidth className="lg:w-[280px]" disabled={data.included.length === 0} onClick={() => download(data)}>
            <ButtonIcon name="download" />
            {exp.button(data.included.length)}
          </Button>
        </div>
      </SkeletonReveal>
    );
  }

  return (
    <div className={columnClass}>
      <BackLink label={exp.back} onClick={onBack} />
      <AuthHeading title={exp.title} description={exp.subtitle} />
      <PageCard className="max-lg:flex-1">{body}</PageCard>
    </div>
  );
}
