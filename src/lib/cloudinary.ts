// https://res.cloudinary.com/<cloud>/image/upload/<transformations>/v123/<file>

const TRANSFORMATION_SEGMENT = /^[a-z]{1,3}_[^/,]+(,[a-z]{1,3}_[^/,]+)*$/;

export function isCloudinaryUrl(url: string) {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url);
}

/** Replaces any existing transformations, doesn't chain them. */
export function withTransformations(url: string, transformations: string): string {
  if (!isCloudinaryUrl(url)) return url;
  const [base, rest = ''] = url.split('/upload/');
  const parts = rest.split('/');
  while (parts.length > 1 && TRANSFORMATION_SEGMENT.test(parts[0] ?? '')) parts.shift();
  return `${base}/upload/${transformations}/${parts.join('/')}`;
}

/**
 * Tiny blurred placeholder (a few hundred bytes). Blur goes after any existing crop
 * so the framing matches. null for non-Cloudinary URLs.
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
