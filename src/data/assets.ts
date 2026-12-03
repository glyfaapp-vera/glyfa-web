// hero images have their text baked in. an empty url falls back to a gradient + text in code

export const AUTH_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795705528/Desktop_hero_panel.png';

export const AUTH_HERO_RECOVERY_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795706780/Desktopheropanel.jpg';

// g_north crop keeps the logo in the phone header
export const AUTH_HERO_MOBILE_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,g_north,w_780,h_460,f_auto,q_auto/v1795705528/Desktop_hero_panel.png';

// business profile
export const BUSINESS_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162601/Businessonrecord.jpg';

export const PROFILE_SAVED_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162603/profilesaved.png';

export const OWNER_ONLY_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796162602/owneronlysettings.png';

// shown ~120px tall, h_240 for retina. c_limit avoids upscaling
export const PROFILE_SAVED_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,h_240,c_limit/v1796163239/profileillustration.png';
export const OWNER_ONLY_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,h_240,c_limit/v1796163252/Illustration.png';

// home and navigation

// e_trim strips the padding so the header height is the logo itself
// just the star from the wordmark, for when WebGL isn't available
export const GLYFA_MARK_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_crop,x_0,y_0,w_0.29,h_1.0/e_trim/w_400/f_auto,q_auto/v1796222892/glfalogo.png';

export const GLYFA_WORDMARK_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/e_trim/f_auto,q_auto/v1796222892/glfalogo.png';

// greeting text is drawn on top in code
// TODO(design): mobile banner is only 1x (350x105), needs a 3x export
export const GREETING_BANNER_DESKTOP_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1600/v1796225105/accountreadyhero.png';
export const GREETING_BANNER_MOBILE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796225143/mobileheroimage.png';

// 3x, shown at 43px
export const QUICK_ACTION_ICON_URLS = {
  logJob: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222653/logjob.png',
  addBooking: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222668/addbooking.png',
  shareLink: 'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796222637/sharelink.png',
} as const;

// passkey unlock
export const SECURITY_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796226468/biometric.jpg';

// FaceIdGlyph draws the animated version, these are for static use
export const FACE_SCAN_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796226407/faceid.png';
export const FACE_FAIL_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796226401/faceidnotmatch.png';

// owner and staff roles
export const TEAM_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796229301/teamrules.jpg';
export const STAFF_BOOKINGS_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796229293/bookings.jpg';

// step-up
export const STEP_UP_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796231889/check.jpg';
// 3x, shown at 92px
export const CLOCK_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796231895/clock.png';

// services
export const SERVICES_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796235245/servicesandprices.jpg';
