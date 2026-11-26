// Hosted image URLs (Cloudinary).
//
// The hero images already contain the glyfa logo, heading and subtext, so the
// layout shows them as they are and adds no text on top. While a URL is empty,
// the hero falls back to a gradient with the logo and text drawn in code.
//
// f_auto picks WebP/AVIF per browser, q_auto compresses, w_1400 caps the width.

/** Sign up and sign in: "Keep proof of your work". */
export const AUTH_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795705528/Desktop_hero_panel.png';

/** Recovery: "Your records stay yours". */
export const AUTH_HERO_RECOVERY_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795706780/Desktopheropanel.jpg';

/**
 * Phone header strip (about 390×230). A crop from the top of the same file
 * (g_north), so the baked-in logo shows at the top-left as in the mobile design
 * and the heading at the bottom is left out.
 */
export const AUTH_HERO_MOBILE_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,g_north,w_780,h_460,f_auto,q_auto/v1795705528/Desktop_hero_panel.png';
