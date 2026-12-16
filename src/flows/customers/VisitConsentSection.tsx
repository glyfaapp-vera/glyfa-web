import { useEffect, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { customerCopy } from '@/data/customerCopy';
import { requestErrorMessage } from '@/lib/requestErrorMessage';
import { customerApi, type ConsentMethod, type VisitConsent } from '@/services/customerApi';
import { HowDialog } from './ConsentDialogs';
import { SectionLabel, SwitchRow } from './CustomerParts';
import { shortDay } from './customerRules';
import lock from '@/assets/icons/lock.svg';

const copy = customerCopy.visit;
const person = customerCopy.person;

// M-38.8: staff record a yes during their own visit. withdrawing and the list stay with the owner
export function VisitConsentSection({ bookingId, name, ownerName }: { bookingId: string; name: string; ownerName: string }) {
  const toast = useToast();
  const [state, setState] = useState<VisitConsent | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);

  // the visit still works without it
  useEffect(() => {
    let cancelled = false;
    customerApi
      .getVisitConsent(bookingId)
      .then((next) => !cancelled && setState(next))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [bookingId]);

  if (!state) return null;

  async function run(change: () => Promise<VisitConsent>, done?: string) {
    setSaving(true);
    try {
      const next = await change();
      setState(next);
      setAsking(false);
      const eventId = next.latestEventId;
      if (done && eventId) {
        toast({ title: done, topic: `consent-${bookingId}`, action: { label: person.undo, onClick: () => void run(() => customerApi.undoVisitConsent(bookingId, eventId)) } });
      }
    } catch (error) {
      toast({ tone: 'error', title: person.failed, description: requestErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  const { consent, withdrewAt } = state;
  return (
    <section className="mt-5 flex flex-col gap-3">
      <SectionLabel>{copy.title}</SectionLabel>
      <SwitchRow
        title={copy.switchTitle(name)}
        description={consent ? person.switchOn(consent.method, shortDay(consent.agreedAt)) : withdrewAt ? person.switchWithdrew(shortDay(withdrewAt)) : copy.ask}
        checked={consent !== null}
        disabled={saving || consent !== null}
        onChange={() => setAsking(true)}
      />
      <p className="font-body text-[13px] leading-4 text-[#4c5b73]">{copy.hint(name, ownerName)}</p>
      <div className="font-body flex items-center gap-3 rounded-[14px] bg-white px-4 py-3">
        <img src={lock} alt="" aria-hidden="true" className="h-[18px] w-[18px]" />
        <div>
          <p className="text-[14px] font-semibold leading-[17px] text-[#070b19]">{copy.lockedTitle}</p>
          <p className="mt-0.5 text-[12px] leading-[15px] text-[#4c5b73]">{copy.lockedBody(ownerName)}</p>
        </div>
      </div>
      <HowDialog
        open={asking}
        name={name}
        recordedBy={customerCopy.how.you}
        saving={saving}
        onSave={(method: ConsentMethod) => void run(() => customerApi.recordVisitConsent(bookingId, method), copy.saved(name))}
        onClose={() => setAsking(false)}
      />
    </section>
  );
}
