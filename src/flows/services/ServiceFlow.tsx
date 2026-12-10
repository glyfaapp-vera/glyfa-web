import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Callout } from '@/components/ui/Callout';
import { ActionRow, ListRow } from '@/components/ui/ListRow';
import { PagedRows } from '@/components/ui/PagedList';
import { SearchField } from '@/components/ui/SearchField';
import { ListRowsSkeleton, useSkeletonTiming } from '@/components/ui/Skeleton';
import { TextField } from '@/components/ui/TextField';
import { TextLink } from '@/components/ui/TextLink';
import { SERVICES_HERO_IMAGE_URL } from '@/data/assets';
import { searchCopy } from '@/data/listCopy';
import { serviceCopy, servicesHeroCopy } from '@/data/serviceCopy';
import { useClientList } from '@/hooks/usePagedList';
import { usePersistentState } from '@/hooks/usePersistentState';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { formatDayTime } from '@/lib/time';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AuthApiError } from '@/services/authTypes';
import {
  mockServiceControls,
  serviceApi,
  type DepositKind,
  type DepositMode,
  type Service,
  type ServiceChangeCheck,
  type ServiceDraft,
  type ServiceSaved,
} from '@/services/serviceApi';
import { formatBookingDay, formatBookingTime } from '../home/homeRules';
import { TickIllustration } from '../security/SecurityIcons';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { useFlowStep } from '../useFlowStep';
import { ChipGroup } from './ChipGroup';
import {
  amountKept,
  basicsMissing,
  BUFFER_OPTIONS,
  depositLabel,
  DURATION_OPTIONS,
  formatNaira,
  marginPercent,
  MAX_PRICE,
  PRICE_STEP,
  serviceSummary,
} from './serviceRules';
import { StepperRow } from './StepperRow';

type ServiceStep = 'list' | 'basics' | 'deposit' | 'costs' | 'review' | 'added' | 'edit' | 'updated' | 'overlap';

const SLUGS: Record<ServiceStep, string> = {
  list: '',
  basics: 'add',
  deposit: 'deposit',
  costs: 'costs',
  review: 'review',
  added: 'added',
  edit: 'edit',
  updated: 'updated',
  overlap: 'overlap',
};

const EMPTY_DRAFT: ServiceDraft = {
  name: '',
  price: 0,
  minutes: 0,
  depositMode: 'required',
  depositKind: 'percent',
  // start at 0 so the first + plays the minus animation
  depositValue: 0,
  materials: 0,
  commissionPercent: 0,
  bufferMinutes: 10,
};

const DRAFT_KEY = 'glyfa.service.draft';

type Load = { status: 'loading' } | { status: 'failed' } | { status: 'forbidden' } | { status: 'ready'; services: Service[] };

interface Editing {
  service: Service;
  price: number;
  minutes: number;
}

// editing never touches existing bookings. a longer time that clashes needs a choice
export function ServiceFlow() {
  const navigate = useNavigate();
  const { step, goTo } = useFlowStep('/app/services', SLUGS);
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  // the add-a-service draft survives a refresh (sessionStorage, this tab only)
  const [draft, setDraft, clearDraft] = usePersistentState<ServiceDraft>(DRAFT_KEY, EMPTY_DRAFT);
  const [saved, setSaved] = useState<ServiceSaved | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [check, setCheck] = useState<ServiceChangeCheck | null>(null);
  const [updated, setUpdated] = useState<(ServiceSaved & { upcomingKept: number; before: Service }) | null>(null);
  const { showSkeleton } = useSkeletonTiming(load.status === 'loading');

  const fetchServices = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', services: await serviceApi.listServices() });
    } catch (error) {
      setLoad({ status: error instanceof AuthApiError && error.code === 'forbidden' ? 'forbidden' : 'failed' });
    }
  }, []);

  useEffect(() => {
    void fetchServices();
  }, [fetchServices]);

  // clear after navigating, otherwise the redirects below fire on the way out
  useEffect(() => {
    if (step === 'added') clearDraft();
    if (step === 'list' || step === 'updated') {
      setEditing(null);
      setCheck(null);
    }
    // clearDraft is stable for a given key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === null) return <NotFoundPage />;
  // staff get the owner-only notice until there's a staff view of services
  if (load.status === 'forbidden') return <Navigate to="/app/locked" replace />;

  // steps that need something done this visit
  if (['deposit', 'costs', 'review'].includes(step) && basicsMissing(draft)) return <Navigate to="/app/services/add" replace />;
  if (step === 'added' && !saved) return <Navigate to="/app/services" replace />;
  if ((step === 'edit' || step === 'overlap') && !editing) return <Navigate to="/app/services" replace />;
  if (step === 'overlap' && !check?.overlaps.length) return <Navigate to="/app/services/edit" replace />;
  if (step === 'updated' && !updated) return <Navigate to="/app/services" replace />;

  const update = (patch: Partial<ServiceDraft>) => setDraft((previous) => ({ ...previous, ...patch }));
  const cancelAdd = () => {
    clearDraft();
    goTo('list');
  };

  async function saveEdit(current: Editing) {
    const result = await serviceApi.updateService(current.service.id, { price: current.price, minutes: current.minutes });
    setUpdated({ ...result, before: current.service });
    void fetchServices();
    goTo('updated', { replace: true });
  }

  let content;
  switch (step) {
    case 'list':
      content = (
        <ListStep
          load={load}
          showSkeleton={showSkeleton}
          onRetry={() => void fetchServices()}
          onAdd={() => {
            clearDraft();
            goTo('basics');
          }}
          onOpen={(service) => {
            setEditing({ service, price: service.price, minutes: service.minutes });
            setCheck(null);
            goTo('edit');
          }}
          onDevFill={
            mockServiceControls
              ? () => {
                  mockServiceControls?.fillWithSamples();
                  void fetchServices();
                }
              : undefined
          }
        />
      );
      break;
    case 'basics':
      content = <BasicsStep draft={draft} onChange={update} onNext={() => goTo('deposit')} onCancel={cancelAdd} />;
      break;
    case 'deposit':
      content = <DepositStep draft={draft} onChange={update} onNext={() => goTo('costs')} onCancel={cancelAdd} />;
      break;
    case 'costs':
      content = <CostsStep draft={draft} onChange={update} onNext={() => goTo('review')} onCancel={cancelAdd} />;
      break;
    case 'review':
      content = (
        <ReviewStep
          draft={draft}
          onKeepEditing={() => goTo('basics')}
          onSaved={(result) => {
            setSaved(result);
            void fetchServices();
            goTo('added', { replace: true });
          }}
        />
      );
      break;
    case 'added':
      content = (
        <div className={`${stepRootClass} text-center`}>
          <TickIllustration />
          <AuthHeading title={serviceCopy.added.title} description={serviceCopy.added.description(saved!.service.name)} />
          <Callout tone="success" title={serviceCopy.added.savedBy} className="text-left">
            {serviceCopy.added.savedLine(saved!.actorName, saved!.actorRole, formatDayTime(saved!.savedAt))}
          </Callout>
          <StepActions>
            <Button fullWidth onClick={() => goTo('list', { replace: true })}>
              {serviceCopy.added.back}
            </Button>
            <Button
              variant="outline"
              fullWidth
              onClick={() => {
                clearDraft();
                goTo('basics', { replace: true });
              }}
            >
              {serviceCopy.added.another}
            </Button>
          </StepActions>
        </div>
      );
      break;
    case 'edit':
      content = (
        <EditStep
          editing={editing!}
          onChange={(patch) => setEditing((previous) => (previous ? { ...previous, ...patch } : previous))}
          onCancel={() => goTo('list')}
          onSave={async () => {
            const result = await serviceApi.checkChange(editing!.service.id, { price: editing!.price, minutes: editing!.minutes });
            if (result.overlaps.length > 0) {
              setCheck(result);
              goTo('overlap');
              return;
            }
            await saveEdit(editing!);
          }}
        />
      );
      break;
    case 'overlap':
      content = (
        <OverlapStep
          editing={editing!}
          check={check!}
          onKeep={() => saveEdit(editing!)}
          onReview={() => navigate('/app/review-bookings')}
          onCancel={() => goTo('edit', { replace: true })}
        />
      );
      break;
    case 'updated': {
      const result = updated!;
      const priceChanged = result.service.price !== result.before.price;
      content = (
        <div className={`${stepRootClass} text-center`}>
          <TickIllustration />
          <AuthHeading
            title={priceChanged ? serviceCopy.updated.priceTitle : serviceCopy.updated.timeTitle}
            description={
              priceChanged
                ? serviceCopy.updated.priceDescription(formatNaira(result.service.price))
                : serviceCopy.updated.timeDescription(result.service.minutes)
            }
          />
          <Callout tone="success" title={serviceCopy.updated.keptTitle} className="text-left">
            {serviceCopy.updated.keptBody(result.upcomingKept, formatNaira(result.before.price))}
          </Callout>
          <StepActions>
            <Button fullWidth onClick={() => goTo('list', { replace: true })}>
              {serviceCopy.updated.back}
            </Button>
          </StepActions>
        </div>
      );
      break;
    }
    default: {
      const unhandled: never = step;
      content = unhandled;
    }
  }

  const BACK: Partial<Record<ServiceStep, () => void>> = {
    list: () => navigate('/app/more'),
    basics: cancelAdd,
    deposit: () => goTo('basics'),
    costs: () => goTo('deposit'),
    review: () => goTo('costs'),
    edit: () => goTo('list'),
    overlap: () => goTo('edit'),
  };

  return (
    <AuthLayout
      hero={{ ...servicesHeroCopy, imageUrl: SERVICES_HERO_IMAGE_URL }}
      onBack={BACK[step]}
      spacing={step === 'added' || step === 'updated' ? 'centered' : 'compact'}
      pinActions
    >
      <div key={step} className="animate-step max-lg:flex max-lg:flex-1 max-lg:flex-col">
        {content}
      </div>
    </AuthLayout>
  );
}

const NO_SERVICES: Service[] = [];

// search and pages run here: the backend sends every service in one go
function ListStep({
  load,
  showSkeleton,
  onRetry,
  onAdd,
  onOpen,
  onDevFill,
}: {
  load: Load;
  showSkeleton: boolean;
  onRetry: () => void;
  onAdd: () => void;
  onOpen: (service: Service) => void;
  onDevFill?: () => void;
}) {
  const copy = serviceCopy.list;
  const services = load.status === 'ready' ? load.services : NO_SERVICES;
  const list = useClientList(services, (service) => [service.name]);
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      {services.length > 0 && <SearchField value={list.query} onChange={list.setQuery} label={searchCopy.services} className="mb-4" />}
      {load.status === 'failed' && (
        <>
          <Callout tone="error" live>
            {copy.loadFailed}
          </Callout>
          <Button variant="outline" fullWidth className="mt-4" onClick={onRetry}>
            {copy.retry}
          </Button>
        </>
      )}
      {load.status === 'loading' && showSkeleton && <ListRowsSkeleton rows={4} withPill={false} />}
      {load.status === 'ready' && (
        <PagedRows
          page={list.page}
          search={list.query}
          empty={copy.empty}
          getKey={(service) => service.id}
          renderItem={(service) => (
            <ActionRow title={service.name} description={serviceSummary(service)} onClick={() => onOpen(service)} />
          )}
          onPage={list.goToPage}
          listRef={list.listRef}
        />
      )}
      <StepActions>
        <Button fullWidth onClick={onAdd}>
          {copy.add}
        </Button>
        {onDevFill && load.status === 'ready' && load.services.length === 0 && (
          <TextLink className="mt-1" onClick={onDevFill}>
            {copy.devFill}
          </TextLink>
        )}
      </StepActions>
    </div>
  );
}

function BasicsStep({
  draft,
  onChange,
  onNext,
  onCancel,
}: {
  draft: ServiceDraft;
  onChange: (patch: Partial<ServiceDraft>) => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const copy = serviceCopy.basics;
  const [touched, setTouched] = useState(false);
  const missing = basicsMissing(draft);
  // the empty name only turns red after they've tried to save
  const showErrors = touched && missing;
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <div className="flex flex-col gap-5">
        <TextField
          label={copy.name}
          placeholder={copy.namePlaceholder}
          autoFocus
          maxLength={50}
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          onBlur={() => setTouched(true)}
          hasError={showErrors && !draft.name.trim()}
          helperText={showErrors && !draft.name.trim() ? copy.nameError : undefined}
        />
        <StepperRow
          label={copy.price}
          value={draft.price}
          onChange={(price) => onChange({ price })}
          step={PRICE_STEP}
          max={MAX_PRICE}
          format={formatNaira}
          valueWidth={104}
          editable
        />
        <ChipGroup
          label={copy.duration}
          options={DURATION_OPTIONS}
          value={draft.minutes || null}
          onChange={(minutes) => onChange({ minutes })}
          format={copy.minutes}
        />
      </div>
      {showErrors && (
        <Callout tone="error" live title={copy.missingTitle} className="mt-5">
          {copy.missingBody}
        </Callout>
      )}
      <StepActions>
        {/* the wrapper catches taps on the disabled button, to show what's missing */}
        <div onClickCapture={() => setTouched(true)}>
          <Button fullWidth disabled={missing} onClick={onNext}>
            {copy.next}
          </Button>
        </div>
        <TextLink className="mt-1" onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function DepositStep({
  draft,
  onChange,
  onNext,
  onCancel,
}: {
  draft: ServiceDraft;
  onChange: (patch: Partial<ServiceDraft>) => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const copy = serviceCopy.deposit;
  const percent = draft.depositKind === 'percent';

  // switching kind resets the amount, 20% and ₦2,000 aren't comparable
  function setKind(kind: DepositKind) {
    if (kind === draft.depositKind) return;
    onChange({ depositKind: kind, depositValue: 0 });
  }

  // a required or optional deposit of nothing isn't a deposit
  const needsAmount = draft.depositMode !== 'none' && draft.depositValue <= 0;

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ChipGroup
        label={copy.title}
        hideLabel
        options={['required', 'optional', 'none'] as const}
        value={draft.depositMode}
        onChange={(mode: DepositMode) => onChange({ depositMode: mode })}
        format={(mode) => copy.modes[mode]}
      />
      {draft.depositMode === 'none' ? (
        <Callout tone="notice" title={copy.noneTitle} className="mt-5">
          {copy.noneBody}
        </Callout>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <ChipGroup
            label={copy.amount}
            hideLabel
            options={['percent', 'fixed'] as const}
            value={draft.depositKind}
            onChange={setKind}
            format={(kind) => copy.kinds[kind]}
          />
          <StepperRow
            label={copy.amount}
            value={draft.depositValue}
            onChange={(depositValue) => onChange({ depositValue })}
            max={percent ? 100 : draft.price}
            step={percent ? 5 : PRICE_STEP}
            format={percent ? (value) => `${value}%` : formatNaira}
            valueWidth={percent ? 72 : 104}
            editable={!percent}
          />
          <p className="font-body text-[12.5px] leading-[1.5] text-[#5b6475]">
            {needsAmount ? copy.amountHint : draft.depositMode === 'required' ? copy.requiredHelp : copy.optionalHelp}
          </p>
        </div>
      )}
      <StepActions>
        <Button fullWidth disabled={needsAmount} onClick={onNext}>
          {copy.next}
        </Button>
        <TextLink className="mt-1" onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function CostsStep({
  draft,
  onChange,
  onNext,
  onCancel,
}: {
  draft: ServiceDraft;
  onChange: (patch: Partial<ServiceDraft>) => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const copy = serviceCopy.costs;
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <div className="flex flex-col gap-4">
        <StepperRow
          label={copy.materials}
          value={draft.materials}
          onChange={(materials) => onChange({ materials })}
          step={PRICE_STEP}
          max={draft.price}
          format={formatNaira}
          valueWidth={104}
          editable
        />
        <StepperRow
          label={copy.commission}
          value={draft.commissionPercent}
          onChange={(commissionPercent) => onChange({ commissionPercent })}
          step={5}
          max={100}
          format={(value) => `${value}%`}
          valueWidth={104}
        />
        <ChipGroup
          label={copy.buffer}
          options={BUFFER_OPTIONS}
          value={draft.bufferMinutes}
          onChange={(bufferMinutes) => onChange({ bufferMinutes })}
          format={copy.bufferOption}
        />
      </div>
      <Callout tone="success" title={copy.keepTitle(formatNaira(amountKept(draft)))} className="mt-5">
        {copy.keepBody(marginPercent(draft))}
      </Callout>
      <StepActions>
        <Button fullWidth onClick={onNext}>
          {copy.next}
        </Button>
        <TextLink className="mt-1" onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function ReviewStep({
  draft,
  onKeepEditing,
  onSaved,
}: {
  draft: ServiceDraft;
  onKeepEditing: () => void;
  onSaved: (result: ServiceSaved) => void;
}) {
  const copy = serviceCopy.review;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={copy.description} />
      <ul className="flex flex-col gap-2.5">
        <li>
          <ListRow title={draft.name.trim()} description={copy.customerLine(draft.minutes, formatNaira(draft.price), depositLabel(draft))} />
        </li>
        <li>
          <ListRow title={copy.buffer} description={copy.bufferLine(draft.bufferMinutes)} />
        </li>
        <li>
          <ListRow
            title={copy.onlyYou}
            description={copy.onlyYouLine(formatNaira(draft.materials), draft.commissionPercent, formatNaira(amountKept(draft)))}
          />
        </li>
      </ul>
      {failed && (
        <Callout tone="error" live className="mt-4">
          {failed}
        </Callout>
      )}
      <StepActions>
        <Button
          fullWidth
          loading={saving}
          onClick={async () => {
            setSaving(true);
            setFailed(null);
            try {
              onSaved(await serviceApi.createService(draft));
            } catch (error) {
              setFailed(requestErrorMessage(error));
              setSaving(false);
            }
          }}
        >
          {copy.save}
        </Button>
        <TextLink className="mt-1" disabled={saving} onClick={onKeepEditing}>
          {copy.keepEditing}
        </TextLink>
      </StepActions>
    </div>
  );
}

function EditStep({
  editing,
  onChange,
  onCancel,
  onSave,
}: {
  editing: Editing;
  onChange: (patch: Partial<Pick<Editing, 'price' | 'minutes'>>) => void;
  onCancel: () => void;
  onSave: () => Promise<void>;
}) {
  const copy = serviceCopy.edit;
  const { service } = editing;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const changed = editing.price !== service.price || editing.minutes !== service.minutes;
  return (
    <div className={stepRootClass}>
      <AuthHeading title={service.name} description={copy.subtitle(service.minutes, formatNaira(service.price))} />
      <div className="flex flex-col gap-5">
        <StepperRow
          label={serviceCopy.basics.price}
          value={editing.price}
          onChange={(price) => onChange({ price })}
          min={PRICE_STEP}
          step={PRICE_STEP}
          max={MAX_PRICE}
          format={formatNaira}
          valueWidth={104}
          editable
        />
        <ChipGroup
          label={serviceCopy.basics.duration}
          options={DURATION_OPTIONS}
          value={editing.minutes}
          onChange={(minutes) => onChange({ minutes })}
          format={serviceCopy.basics.minutes}
        />
      </div>
      <Callout tone="notice" title={copy.keepTitle(formatNaira(service.price))} className="mt-5">
        {copy.keepBody}
      </Callout>
      {failed && (
        <Callout tone="error" live className="mt-4">
          {failed}
        </Callout>
      )}
      <StepActions>
        <Button
          fullWidth
          loading={saving}
          disabled={!changed}
          onClick={async () => {
            setSaving(true);
            setFailed(null);
            try {
              await onSave();
            } catch (error) {
              setFailed(requestErrorMessage(error));
              setSaving(false);
            }
          }}
        >
          {copy.save}
        </Button>
        <TextLink className="mt-1" disabled={saving} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

function OverlapStep({
  editing,
  check,
  onKeep,
  onReview,
  onCancel,
}: {
  editing: Editing;
  check: ServiceChangeCheck;
  onKeep: () => Promise<void>;
  onReview: () => void;
  onCancel: () => void;
}) {
  const copy = serviceCopy.overlap;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title(check.overlaps.length)} description={copy.description} />
      <ul className="flex flex-col gap-2.5">
        {check.overlaps.map((overlap) => (
          <li key={overlap.bookingId}>
            <ListRow
              title={copy.row(formatBookingDay(overlap.startsAt), overlap.customerFirstName)}
              description={copy.rowDetail(formatBookingTime(overlap.wouldEndAt), formatBookingTime(overlap.nextStartsAt))}
            />
          </li>
        ))}
      </ul>
      <Callout tone="notice" title={copy.keepTitle(editing.service.minutes)} className="mt-4">
        {copy.keepBody}
      </Callout>
      {failed && (
        <Callout tone="error" live className="mt-4">
          {failed}
        </Callout>
      )}
      {/* never resolve conflicts silently */}
      <StepActions>
        <Button
          fullWidth
          loading={saving}
          onClick={async () => {
            setSaving(true);
            setFailed(null);
            try {
              await onKeep();
            } catch (error) {
              setFailed(requestErrorMessage(error));
              setSaving(false);
            }
          }}
        >
          {copy.keep}
        </Button>
        <Button variant="outline" fullWidth disabled={saving} onClick={onReview}>
          {copy.review}
        </Button>
        <TextLink className="mt-1" disabled={saving} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}
