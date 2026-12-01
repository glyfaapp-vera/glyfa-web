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

// business profile (M-02). same art as the auth panels, each with its own headline baked in.
// empty = gradient fallback with the text drawn in code

// "Your business, on record"
export const BUSINESS_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162601/Businessonrecord.jpg';

// "Profile saved"
export const PROFILE_SAVED_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162603/profilesaved.png';

// "Owner-only settings" (staff opening the profile)
export const OWNER_ONLY_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162602/owneronlysettings.png';

// illustrations above the heading shown about 120px tall. empty = drawn icon fallback.
// h_240 = sharp on retina screens, c_limit = never upscaled past the uploaded size
export const PROFILE_SAVED_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,h_240,c_limit/v1796163239/profileillustration.png';
export const OWNER_ONLY_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,h_240,c_limit/v1796163252/Illustration.png';
