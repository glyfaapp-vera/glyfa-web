import { describe, expect, it } from 'vitest';
import { cloudinaryPlaceholder, isCloudinaryUrl, withTransformations } from './cloudinary';

const PLAIN = 'https://res.cloudinary.com/mypgafm9/image/upload/v1795705528/Desktop_hero_panel.png';
const CROPPED = 'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,g_north,w_780,h_460/v1795705528/Desktop_hero_panel.png';

describe('isCloudinaryUrl', () => {
  it('recognises Cloudinary image links only', () => {
    expect(isCloudinaryUrl(PLAIN)).toBe(true);
    expect(isCloudinaryUrl('https://example.com/image/upload/a.png')).toBe(false);
    expect(isCloudinaryUrl('/hero.png')).toBe(false);
  });
});

describe('withTransformations', () => {
  it('adds transformations to a plain link', () => {
    expect(withTransformations(PLAIN, 'f_auto,q_auto,w_1400')).toBe(
      'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795705528/Desktop_hero_panel.png',
    );
  });

  it('replaces existing transformations instead of stacking them', () => {
    expect(withTransformations(CROPPED, 'w_100')).toBe(
      'https://res.cloudinary.com/mypgafm9/image/upload/w_100/v1795705528/Desktop_hero_panel.png',
    );
  });

  it('leaves other links alone', () => {
    expect(withTransformations('/hero.png', 'w_100')).toBe('/hero.png');
  });
});

describe('cloudinaryPlaceholder', () => {
  it('asks for a tiny blurred copy', () => {
    expect(cloudinaryPlaceholder(PLAIN)).toBe(
      'https://res.cloudinary.com/mypgafm9/image/upload/w_40,q_30,e_blur:300,f_auto/v1795705528/Desktop_hero_panel.png',
    );
  });

  it('keeps an existing crop first, so the placeholder has the same framing', () => {
    expect(cloudinaryPlaceholder(CROPPED)).toBe(
      'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,g_north,w_780,h_460/w_40,q_30,e_blur:300,f_auto/v1795705528/Desktop_hero_panel.png',
    );
  });

  it('returns null for non-Cloudinary images', () => {
    expect(cloudinaryPlaceholder('/hero.png')).toBeNull();
  });
});
