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

// home and navigation

// header wordmark (3x). e_trim cuts the empty space around it (309x120 -> 269x76), so the
// height set in the header is the logo itself
export const GLYFA_WORDMARK_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/e_trim/f_auto,q_auto/v1796222892/glfalogo.png';

// greeting banners, exported from Figma without text. greeting, date and names are drawn on top
// in code. desktop: the full crystal art (1536x864), positioned per screen. phones: Tobi's crop
// (TODO(design): exported at 1x, 350x105, re-export at 3x for sharp phones)
export const GREETING_BANNER_DESKTOP_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1600/v1796225105/accountreadyhero.png';
export const GREETING_BANNER_MOBILE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796225143/mobileheroimage.png';

// quick action icons (3x, 129x129, shown at 43px)
export const QUICK_ACTION_ICON_URLS = {
  logJob: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222653/logjob.png',
  addBooking: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222668/addbooking.png',
  shareLink: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222637/sharelink.png',
} as const;

// biometric or passkey unlock (M-57)

// left panel "Sign in, faster", text baked in like the other auth panels
export const SECURITY_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796226468/biometric.jpg';

// the Face ID glyph is drawn in code (FaceIdGlyph) so it can animate; these are Tobi's exports it
// matches, kept for reference and static use
export const FACE_SCAN_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796226407/faceid.png';
export const FACE_FAIL_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796226401/faceidnotmatch.png';

// owner and staff roles (M-45), left panels with the text baked in
// owner screens: "Your team, your rules"
export const TEAM_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796229301/teamrules.jpg';
// staff screens: "Your own bookings"
export const STAFF_BOOKINGS_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796229293/bookings.jpg';

// step-up authentication (M-59)
// left panel "One more check / Money and access changes need you."
export const STEP_UP_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796231889/check.jpg';
// "Request sent" (3x, 276x276, shown at 92px)
export const CLOCK_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796231895/clock.png';

// service catalogue (M-10): left panel "Your services, your prices / Set them once. Customers book them."
export const SERVICES_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796235245/servicesandprices.jpg';
