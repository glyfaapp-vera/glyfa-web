import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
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
import { ListRowsSkeleton, SkeletonReveal } from '@/components/ui/Skeleton';
import { StatTile } from '@/components/ui/StatTile';
import { useToast } from '@/components/ui/Toast';
import { customerCopy as copy } from '@/data/customerCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { usePageTitle } from '@/pages/app/usePageTitle';
import { AuthApiError } from '@/services/authTypes';
import { customerApi, type CustomerStats, type ImportAnalysis, type ImportColumns, type ImportResult } from '@/services/customerApi';
import { ChipGroup } from '../services/ChipGroup';
import { TickIllustration } from '../security/SecurityIcons';
import { useFlowStep } from '../useFlowStep';
import { CustomerList } from './CustomerList';
import { LoadFailed } from './LoadFailed';
import { MarketingList } from './MarketingList';
import { useLoad } from './useLoad';

type Step = 'list' | 'import' | 'columns' | 'review' | 'done' | 'export';

const SLUGS: Record<Step, string> = {
  list: '',
  import: 'import',
  columns: 'columns',
  review: 'review',
  done: 'imported',
  export: 'export',
};

type Source = 'file' | 'phone' | 'app';
const SOURCES: readonly Source[] = ['file', 'phone', 'app'];

/** the file being imported and the backend's check of it, kept while the owner moves between its steps */
interface ImportFile {
  file: File;
  analysis: ImportAnalysis;
  /** the phone column the owner picked, when the backend found none */
  phoneColumn: number | null;
}

/** the rows of M-37.2, in the design's order. notes are shown but never brought in */
const COLUMN_FIELDS: readonly (keyof ImportColumns)[] = ['name', 'phone', 'email', 'notes'];

// the design's 760px column on desktop; on phones the actions sit at the bottom (no tab bar here)
const columnClass = 'flex flex-col lg:max-w-[760px] max-lg:min-h-[calc(100dvh-7rem)]';
const actionsClass = 'mt-6 flex flex-col gap-2.5 max-lg:mt-auto max-lg:pt-6 lg:flex-row lg:items-center lg:gap-3';
// desktop: the text button sits right after the 280px main button, as in the design
const besidePrimary = 'lg:mx-0 lg:w-[220px]';
const sectionTitleClass = 'font-head mt-4 mb-4 text-[15px] font-semibold text-[#070b19]';

// M-38's customer list and marketing list, with M-37's import. owner only; staff get the locked page
export function CustomersFlow() {
  const { business } = useAppData();
  const { step, goTo } = useFlowStep<Step>('/app/customers', SLUGS);
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<ImportFile | null>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const navigate = useNavigate();
  usePageTitle(copy.list.title);

  if (business.viewer.role === 'staff') return <Navigate to="/app/locked" replace />;
  if (step === null) return <NotFoundPage />;

  // the backend reads the file and matches its columns
  async function analyze(picked: File, phoneColumn: number | null = null): Promise<ImportFile | null> {
    setReading(true);
    try {
      let analysis = await customerApi.analyzeImport(picked);
      if (phoneColumn !== null) analysis = await customerApi.setImportPhoneColumn(analysis.id, phoneColumn);
      return { file: picked, analysis, phoneColumn };
    } catch (error) {
      toast({ tone: 'error', title: copy.file.unreadable.title, description: requestErrorMessage(error) });
      return null;
    } finally {
      setReading(false);
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    const next = await analyze(picked);
    if (!next) return;
    setFile(next);
    setResult(null);
    goTo('columns', { replace: step !== 'import' });
  }

  /** the check ran out or customers changed: the same file and column, checked again */
  async function checkAgain() {
    if (!file) return;
    const next = await analyze(file.file, file.phoneColumn);
    if (next) setFile(next);
  }

  const chooseFile = () => fileInput.current?.click();

  // a refresh mid-import has nothing to show
  const needsFile = step === 'columns' || step === 'review';
  if (needsFile && !file) return <Navigate to="/app/customers" replace />;
  if (step === 'done' && (!file || !result)) return <Navigate to="/app/customers" replace />;

  let content: ReactNode;
  if (step === 'list') content = <CustomerList onImport={() => goTo('import')} onMarketingList={() => goTo('export')} />;
  else if (step === 'import') content = <ImportStep reading={reading} onBack={() => goTo('list')} onImport={chooseFile} onExport={() => goTo('export')} />;
  else if (step === 'columns') {
    content = (
      <ColumnsStep
        file={file!}
        reading={reading}
        onBack={() => goTo('import')}
        onChooseAnother={chooseFile}
        onPicked={(next) => setFile(next)}
        onReview={() => goTo('review')}
      />
    );
  } else if (step === 'review') {
    content = (
      <ReviewStep
        file={file!}
        reading={reading}
        onCheckAgain={() => void checkAgain()}
        onBack={() => goTo('columns')}
        onImported={(imported) => {
          setResult(imported);
          goTo('done', { replace: true });
        }}
      />
    );
  } else if (step === 'done') {
    // M-38.6: a yes is recorded per person, with how they said it
    content = <DoneStep file={file!} result={result!} onMarkWhoAgreed={() => navigate('/app/customers?show=imported')} />;
  }
  else content = <MarketingList onBack={() => goTo('list')} />;

  return (
    <>
      <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => void onFile(event)} />
      <div key={step} className="animate-step">
        {content}
      </div>
    </>
  );
}

// M-37.1. TODO(design): "Add customer" opens this until adding one by hand is designed
function ImportStep({ reading, onBack, onImport, onExport }: { reading: boolean; onBack: () => void; onImport: () => void; onExport: () => void }) {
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
      <BackLink label={hub.back} onClick={onBack} />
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
          <Button fullWidth className="lg:w-[280px]" loading={reading} onClick={startImport}>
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
  reading,
  onBack,
  onChooseAnother,
  onPicked,
  onReview,
}: {
  file: ImportFile;
  reading: boolean;
  onBack: () => void;
  onChooseAnother: () => void;
  onPicked: (file: ImportFile) => void;
  onReview: () => void;
}) {
  const toast = useToast();
  const { analysis } = file;
  const { headers, columns: matched } = analysis;
  const [phoneColumn, setPhoneColumn] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const cols = copy.columns;

  // the backend checks the file again with that column as the phone numbers
  async function choosePhoneColumn(column: number) {
    setPicking(true);
    try {
      onPicked({ ...file, analysis: await customerApi.setImportPhoneColumn(analysis.id, column), phoneColumn: column });
      onReview();
    } catch (error) {
      toast({ tone: 'error', title: copy.review.loadFailed, description: requestErrorMessage(error) });
      setPicking(false);
    }
  }

  if (matched.phone === null) {
    const none = copy.noPhone;
    return (
      <div className={columnClass}>
        <BackLink label={cols.back} onClick={onBack} />
        <AuthHeading title={none.title} description={none.subtitle(file.file.name, analysis.rows)} />
        <PageCard className="max-lg:flex-1">
          <Callout tone="error" title={none.errorTitle}>
            {none.errorBody}
          </Callout>
          <ChipGroup
            label={none.pick}
            options={headers.map((_, index) => index)}
            value={phoneColumn}
            onChange={setPhoneColumn}
            format={(index) => headers[index] || `Column ${index + 1}`}
            className="mt-4 [&_legend]:mb-4 [&_legend]:text-[15px]"
          />
          <div className={actionsClass}>
            <Button
              fullWidth
              className="lg:w-[280px]"
              loading={picking}
              disabled={phoneColumn === null || reading}
              onClick={() => phoneColumn !== null && void choosePhoneColumn(phoneColumn)}
            >
              <ButtonIcon name="arrow-right" />
              {cols.review}
            </Button>
            <LinkButton icon="refresh-link" onClick={onChooseAnother} disabled={picking || reading} className={besidePrimary}>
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
      <AuthHeading title={cols.title} description={cols.subtitle(file.file.name, analysis.rows)} />
      <PageCard className="max-lg:flex-1">
        <ul className="flex flex-col gap-2">
          {COLUMN_FIELDS.map((field) => {
            const column = matched[field];
            const imported = column !== null && field !== 'notes';
            return (
              <li key={field}>
                <ListRow
                  title={cols.fields[field]}
                  description={column === null ? cols.notInFile : cols.from(headers[column] ?? '')}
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
          <Button fullWidth className="lg:w-[280px]" disabled={reading} onClick={onReview}>
            <ButtonIcon name="arrow-right" />
            {cols.review}
          </Button>
          <LinkButton icon="refresh-link" onClick={onChooseAnother} disabled={reading} className={besidePrimary}>
            {cols.chooseAnother}
          </LinkButton>
        </div>
      </PageCard>
    </div>
  );
}

// M-37.3, from the backend's check
function ReviewStep({
  file,
  reading,
  onCheckAgain,
  onBack,
  onImported,
}: {
  file: ImportFile;
  reading: boolean;
  onCheckAgain: () => void;
  onBack: () => void;
  onImported: (result: ImportResult) => void;
}) {
  const toast = useToast();
  const { analysis } = file;
  const [importing, setImporting] = useState(false);
  const review = copy.review;

  async function confirm() {
    setImporting(true);
    try {
      onImported(await customerApi.importContacts(analysis.id));
    } catch (error) {
      toast({ tone: 'error', title: review.failed, description: requestErrorMessage(error) });
      setImporting(false);
      // the check is out of date, so show a fresh one
      if (error instanceof AuthApiError && error.code === 'conflict') onCheckAgain();
    }
  }

  let body: ReactNode;
  // TODO(design): no screen for a file the backend can't take without a name column. it needs choosing again
  if (!analysis.preview) body = <LoadFailed message={review.loadFailed} retryLabel={copy.columns.chooseAnother} onRetry={onBack} />;
  else if (reading) body = <ListRowsSkeleton rows={3} />;
  else {
    const preview = analysis.preview;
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
            {/* not in the design: the backend takes the file's name and email over the saved ones */}
            {preview.merges.some((merge) => merge.reason === 'existing') && <p className="font-body -mt-2.5 mb-4 text-[13px] leading-4 text-[#4c5b73]">{review.replaces}</p>}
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
      <AuthHeading title={review.title} description={review.subtitle(analysis.rows)} />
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
          <AuthHeading title={done.title} description={done.subtitle(result.rows, file.file.name)} />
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
