import { useToast } from '@/components/ui/Toast';
import { shareCopy } from '@/data/shareCopy';
import { bookingUrl, shownLink } from '@/lib/bookingLink';
import { qrPng } from '@/lib/qrCode';
import { saveFile } from '@/lib/saveFile';
import { useIsDesktop } from '@/lib/useMediaQuery';

/** copying the link, the phone's own share sheet and downloading the QR code */
export function useShareActions(slug: string) {
  const toast = useToast();
  const desktop = useIsDesktop();
  const copy = shareCopy.share;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(bookingUrl(slug));
      // M-17.9a: the hint is on desktop only
      toast({ title: copy.copied, description: desktop ? copy.copiedBody : undefined, topic: 'link-copied' });
    } catch {
      toast({ tone: 'error', title: copy.copyFailed, description: copy.copyFailedBody });
    }
  }

  /** for customers passing the page on. copies where there's no share sheet */
  async function sharePage(title: string) {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({ title, url: bookingUrl(slug) });
    } catch {
      // closed without sharing
    }
  }

  async function downloadQr() {
    try {
      saveFile(await qrPng(bookingUrl(slug), shareCopy.qr.fileName(slug)));
    } catch {
      toast({ tone: 'error', title: shareCopy.qr.failed });
    }
  }

  return { link: shownLink(slug), copyLink, sharePage, downloadQr, openPage: () => void window.open(bookingUrl(slug), '_blank', 'noopener') };
}
