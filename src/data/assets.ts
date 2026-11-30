// Cloudinary hero images. logo, heading and subtext are baked in, so nothing goes on top.
// empty URL = gradient fallback with the text drawn in code
// f_auto = WebP/AVIF per browser, q_auto = compression, w_1400 = max width

// sign up + sign in: "Keep proof of your work"
export const AUTH_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795705528/Desktop_hero_panel.png';

// recovery: "Your records stay yours"
export const AUTH_HERO_RECOVERY_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795706780/Desktopheropanel.jpg';

// phone header (~390x230), g_north crop of the desktop image so the logo stays top-left and the heading is cut
export const AUTH_HERO_MOBILE_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,g_north,w_780,h_460,f_auto,q_auto/v1795705528/Desktop_hero_panel.png';
