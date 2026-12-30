import { useEffect, useId, useRef, useState } from 'react';
import { AuthHeading } from '@/components/auth/AuthHeading';
import { Button } from '@/components/ui/Button';
import { TextLink } from '@/components/ui/TextLink';
import { serviceCopy } from '@/data/serviceCopy';
import { cn } from '@/lib/cn';
import { shrinkPhoto } from '@/lib/photo';
import { serviceApi, type ServiceDetails } from '@/services/serviceApi';
import { StepActions, stepRootClass } from '../shared/StepActions';
import { ChipGroup } from './ChipGroup';
import addCircle from '@/assets/icons/solar-add-circle.svg';
import checkCircle from '@/assets/icons/solar-check-circle.svg';
import closeCircle from '@/assets/icons/solar-close-circle.svg';
import upload from '@/assets/icons/solar-upload.svg';

const copy = serviceCopy.details;
const support = serviceApi.detailsSupport;
const DESCRIPTION_MAX = 2000;

// M-10.2b: step 2 of adding a service, and the same form from the X-06 menu for a saved one.
// where the backend can't keep something yet (serviceApi.detailsSupport), that part is left out
export function DetailsStep({
  details,
  onChange,
  editing = false,
  primaryLabel,
  busy = false,
  error,
  onPrimary,
  onCancel,
}: {
  details: ServiceDetails;
  onChange: (details: ServiceDetails) => void;
  /** from the menu: no step number */
  editing?: boolean;
  primaryLabel: string;
  busy?: boolean;
  error?: string | null;
  onPrimary: () => void;
  onCancel: () => void;
}) {
  const set = (patch: Partial<ServiceDetails>) => onChange({ ...details, ...patch });
  const descriptionId = useId();

  return (
    <div className={stepRootClass}>
      <AuthHeading title={copy.title} description={editing ? copy.editDescription : copy.description} mobileDescription={editing ? copy.editDescription : copy.mobileDescription} />
      <div className="flex flex-col gap-5">
        <Photos photos={details.photos} onChange={(photos) => set({ photos })} />
        {support.category && <Category value={details.category} onChange={(category) => set({ category })} />}
        <div>
          <label htmlFor={descriptionId} className="font-head mb-2 block text-[15px] font-semibold text-[#0b0f19] lg:mb-1.5 lg:text-[13px]">
            {copy.descriptionLabel}
          </label>
          <textarea
            id={descriptionId}
            rows={3}
            maxLength={DESCRIPTION_MAX}
            placeholder={copy.descriptionPlaceholder}
            value={details.description}
            onChange={(event) => set({ description: event.target.value })}
            className="font-body block min-h-[76px] w-full resize-none rounded-[10px] border border-[#1d2939]/60 bg-white px-3.5 py-3 text-[17px] text-[#101828] transition duration-150 outline-none placeholder:text-[#98a2b3] focus:border-2 focus:border-[#0e7c86] focus:px-[13px] focus:py-[11px] lg:text-[15px]"
          />
        </div>
        {support.included && <Included items={details.included} onChange={(included) => set({ included })} />}
      </div>
      {error && (
        <p role="alert" className="font-body mt-4 text-[13px] text-[#d92d20]">
          {error}
        </p>
      )}
      <StepActions>
        <Button fullWidth loading={busy} onClick={onPrimary}>
          {primaryLabel}
        </Button>
        <TextLink className="mt-1" disabled={busy} onClick={onCancel}>
          {copy.cancel}
        </TextLink>
      </StepActions>
    </div>
  );
}

/** up to 5 (1 where the backend keeps just one), the first is the cover */
function Photos({ photos, onChange }: { photos: string[]; onChange: (photos: string[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const room = support.photos - photos.length;

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setFailed(false);
    setAdding(true);
    try {
      const added = await Promise.all([...files].slice(0, room).map((file) => shrinkPhoto(file)));
      onChange([...photos, ...added]);
    } catch {
      setFailed(true);
    }
    setAdding(false);
    if (input.current) input.current.value = '';
  }

  return (
    <div className="font-body flex flex-col gap-1.5">
      <p className="font-head text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">{copy.photos}</p>
      <ul className="flex flex-wrap gap-2.5">
        {photos.map((photo, index) => (
          // TODO(design): M-10.2b has no way to take a photo off or change the cover
          <li key={photo.slice(-40) + index} className="relative h-[84px] w-[84px] motion-safe:animate-dialog-pop">
            <img src={photo} alt="" className="h-full w-full rounded-[14px] object-cover" />
            {index === 0 && <span className="absolute top-2 left-2 rounded-full bg-white px-2 py-[3px] text-[11px] leading-[13px] font-semibold text-[#070b19]">{copy.cover}</span>}
          </li>
        ))}
        {room > 0 && (
          <li>
            <button
              type="button"
              aria-label={copy.addPhoto}
              disabled={adding}
              onClick={() => input.current?.click()}
              className={cn(
                'flex h-[84px] w-[84px] flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.2px] border-[#99a1ad] bg-white text-[12px] font-semibold text-[#070b19] transition-colors hover:border-[#070b19] focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none',
                adding && 'animate-pulse',
              )}
            >
              <img src={upload} alt="" aria-hidden="true" className="h-[22px] w-[22px]" />
              {copy.add}
            </button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={room > 1} hidden onChange={(event) => void pick(event.target.files)} />
          </li>
        )}
      </ul>
      {failed ? <p className="text-[12px] text-[#d92d20]">{copy.photoFailed}</p> : support.photos > 1 && <p className="text-[12px] text-[#666666] italic">{copy.photosHint}</p>}
    </div>
  );
}

/** the business's categories as chips, with "+ New" to type another */
function Category({ value, onChange }: { value: string | null; onChange: (category: string) => void }) {
  const [known, setKnown] = useState<string[]>([]);
  const [typing, setTyping] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    let current = true;
    serviceApi.listCategories().then(
      (list) => current && setKnown(list),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, []);

  const options = value && !known.includes(value) ? [...known, value] : known;
  function addNew() {
    const clean = name.trim();
    if (clean) onChange(clean);
    setName('');
    setTyping(false);
  }

  return (
    <ChipGroup
      label={copy.category}
      options={options}
      value={value}
      onChange={onChange}
      trailing={
        typing ? (
          <input
            autoFocus
            aria-label={copy.newCategoryLabel}
            placeholder={copy.newCategoryPlaceholder}
            maxLength={30}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={addNew}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addNew();
              }
              if (event.key === 'Escape') setTyping(false);
            }}
            className="font-head w-[140px] rounded-full border-[1.5px] border-[#0b0f19] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#0b0f19] outline-none placeholder:font-medium placeholder:text-[#98a2b3] motion-safe:animate-dialog-pop"
          />
        ) : (
          <button
            type="button"
            onClick={() => setTyping(true)}
            className="font-head rounded-full border-[1.5px] border-[#d0d5dd] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#344054] transition-colors hover:border-[#0b0f19] focus-visible:ring-2 focus-visible:ring-[#0b0f19] focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            {copy.newCategory}
          </button>
        )
      }
    />
  );
}

/** one line per thing, with Add item to type another */
function Included({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');

  function add(keepTyping: boolean) {
    const clean = text.trim();
    if (clean) onChange([...items, clean]);
    setText('');
    setTyping(keepTyping && Boolean(clean));
  }

  return (
    <div className="font-body flex flex-col gap-2.5">
      <p className="font-head text-[15px] font-semibold text-[#0b0f19] lg:text-[13px]">{copy.included}</p>
      {items.length > 0 && (
        <ul className="flex flex-col gap-2.5">
          {items.map((item, index) => (
            <li key={`${item}-${index}`} className="flex items-center gap-2.5 motion-safe:animate-step">
              <img src={checkCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />
              <span className="min-w-0 flex-1 text-[14px] text-[#070b19]">{item}</span>
              <button
                type="button"
                aria-label={copy.removeItem(item)}
                onClick={() => onChange(items.filter((_, at) => at !== index))}
                className="rounded-full p-0.5 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none"
              >
                <img src={closeCircle} alt="" aria-hidden="true" className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {typing ? (
        <input
          autoFocus
          aria-label={copy.itemLabel}
          placeholder={copy.itemPlaceholder}
          maxLength={80}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => add(false)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              add(true);
            }
            if (event.key === 'Escape') setTyping(false);
          }}
          className="h-11 w-full rounded-[10px] border-2 border-[#0e7c86] bg-white px-3 text-[15px] text-[#101828] outline-none placeholder:text-[#98a2b3]"
        />
      ) : (
        <button type="button" onClick={() => setTyping(true)} className="flex items-center gap-2 self-start rounded text-[14px] font-semibold text-[#007782] hover:underline focus-visible:ring-2 focus-visible:ring-[#070b19] focus-visible:outline-none">
          <img src={addCircle} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
          {copy.addItem}
        </button>
      )}
    </div>
  );
}
