// Helpers for Cloudinary image URLs:
//   https://res.cloudinary.com/<cloud>/image/upload/<transformations>/v123/<file>

const TRANSFORMATION_SEGMENT = /^[a-z]{1,3}_[^/,]+(,[a-z]{1,3}_[^/,]+)*$/;

/** True for Cloudinary delivery URLs we can rewrite. */
export function isCloudinaryUrl(url: string) {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url);
}

/**
 * Same image with different transformations, e.g. withTransformations(url, 'w_32,e_blur:300').
 * Any transformations already in the URL are replaced, not chained.
 */
export function withTransformations(url: string, transformations: string): string {
  if (!isCloudinaryUrl(url)) return url;
  const [base, rest = ''] = url.split('/upload/');
  const parts = rest.split('/');
  while (parts.length > 1 && TRANSFORMATION_SEGMENT.test(parts[0] ?? '')) parts.shift();
  return `${base}/upload/${transformations}/${parts.join('/')}`;
}

/**
 * Tiny, heavily blurred version (a few hundred bytes) to show while the real image loads.
 * The blur is added AFTER any crop already in the URL, so the placeholder has the same
 * framing as the real image. Returns null for non-Cloudinary URLs.
 */
export function cloudinaryPlaceholder(url: string): string | null {
  if (!isCloudinaryUrl(url)) return null;
  const [base, rest = ''] = url.split('/upload/');
  const parts = rest.split('/');
  let index = 0;
  while (index < parts.length - 1 && TRANSFORMATION_SEGMENT.test(parts[index] ?? '')) index += 1;
  parts.splice(index, 0, 'w_40,q_30,e_blur:300,f_auto');
  return `${base}/upload/${parts.join('/')}`;
}
