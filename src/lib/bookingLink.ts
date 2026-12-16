// a business's public link

/**
 * how it's written on screen. TODO(backend): glyfa.link is the design's placeholder until the
 * backend provides the real address. what's copied, sent and put in the QR code is bookingUrl,
 * so it opens. switch both to the backend's address then
 */
export const shownLink = (slug: string) => `glyfa.link/${slug}`;

/** where it really opens: this site */
export const bookingUrl = (slug: string) => `${globalThis.location?.origin ?? ''}${import.meta.env.BASE_URL.replace(/\/$/, '')}/book/${encodeURIComponent(slug)}`;

/** the message as it's sent, with a link that opens */
export const withRealLink = (message: string, slug: string) => message.replaceAll(shownLink(slug), bookingUrl(slug));

/** opens WhatsApp to choose who to send it to */
export const whatsAppShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
