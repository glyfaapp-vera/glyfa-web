// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { bookingUrl, shownLink, whatsAppShareUrl, withRealLink } from './bookingLink';
import { qrPath } from './qrCode';

const SLUG = 'ngozi-s-hair-studio';

describe('booking link', () => {
  it('sends a link that opens, not the placeholder on screen', () => {
    const sent = withRealLink(`Book here: ${shownLink(SLUG)}`, SLUG);
    expect(sent).toBe(`Book here: ${bookingUrl(SLUG)}`);
    expect(bookingUrl(SLUG)).toBe(`${window.location.origin}/book/${SLUG}`);
  });

  it('keeps the whole message in the WhatsApp link', () => {
    const text = 'Hi! 50% off & more?\nBook';
    expect(new URL(whatsAppShareUrl(text)).searchParams.get('text')).toBe(text);
  });

  it('draws a QR code with space around it', () => {
    const { path, size } = qrPath(bookingUrl(SLUG));
    expect(size).toBeGreaterThanOrEqual(21 + 8);
    // the first corner starts after the 4 module margin
    expect(path.startsWith('M4 4h1')).toBe(true);
  });
});
