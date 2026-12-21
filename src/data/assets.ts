// hero images have their text baked in. an empty url falls back to a gradient + text in code

export const AUTH_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795705528/Desktop_hero_panel.png';

export const AUTH_HERO_RECOVERY_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1795706780/Desktopheropanel.jpg';

// the first crop cuts off the baked-in logo; the phone header draws its own next to the language picker
export const AUTH_HERO_MOBILE_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_crop,g_north,y_70,w_725,h_814/c_fill,g_north,w_780,h_460,f_auto,q_auto/v1795705528/Desktop_hero_panel.png';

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
// staff sign-in (M-32): the Sprint 2 file uses the account-ready art for its hero panel. that art is
// 16:9, so it's cropped to the panel's shape here; the ripple effect stretches whatever it's given
export const STAFF_SIGNIN_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,ar_725:884,g_center,h_864,f_auto,q_auto/v1796225105/accountreadyhero.png';

// step-up
export const STEP_UP_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796231889/check.jpg';
// 3x, shown at 92px
export const CLOCK_ILLUSTRATION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796231895/clock.png';

// services
export const SERVICES_HERO_IMAGE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1400/v1796235245/servicesandprices.jpg';

/** a srcset of the same Cloudinary image at each width, so screens that don't need the 2x copy take a smaller one */
export function cloudinarySrcSet(url: string, widths: number[]) {
  return widths
    .map((w) => `${url.replace(/\/upload\/([^/]+)\//, (_, t: string) => `/upload/${t.replace(/,?w_\d+/, '')},w_${w}/`)} ${w}w`)
    .join(', ');
}

// landing page. phone is a 3x export shown 324px wide; the srcset lets 1x screens take a smaller copy
export const LANDING_HERO_PHONE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_648/v1796655105/hero-phone.png';
export const LANDING_HERO_PHONE_SRCSET = cloudinarySrcSet(LANDING_HERO_PHONE_URL, [324, 486, 648]);
// shown 228x157
export const LANDING_VERIFIED_PHOTO_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_456,h_314,f_auto,q_auto/v1796655108/hero-verified-business.png';
export const LANDING_VERIFIED_PHOTO_SRCSET = [
  [228, 157],
  [342, 236],
  [456, 314],
]
  .map(
    ([w, h]) =>
      `https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_${w},h_${h},f_auto,q_auto/v1796655108/hero-verified-business.png ${w}w`,
  )
  .join(', ');
// "what glyfa brings": 2x tile exports, shown 650x500
export const LANDING_BRINGS_IDENTITY_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796657054/brings-identity.png';
export const LANDING_BRINGS_PROOF_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto/v1796657055/brings-proof.png';
export const LANDING_BRINGS_TILE_WIDTHS = [650, 975, 1300];
// tile 3's hand and phone, a cut-out from the .fig; the deposit card is drawn on top in code. shown 674 wide
export const LANDING_BRINGS_HAND_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1348/v1796666403/brings-hand.png';
export const LANDING_BRINGS_HAND_SRCSET = cloudinarySrcSet(LANDING_BRINGS_HAND_URL, [674, 1011, 1348]);
// "what glyfa gives you" trade cards. c_fill at 2x the slot each sits in
export const LANDING_TRADE_BEAUTY_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_556,h_448,f_auto,q_auto/v1796657614/trade-beauty.png';
export const LANDING_TRADE_VEHICLE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_556,h_481,f_auto,q_auto/v1796657616/trade-vehicle.png';
export const LANDING_TRADE_FASHION_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_556,h_448,f_auto,q_auto/v1796657618/trade-fashion.png';
export const LANDING_TRADE_BUILDING_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_556,h_481,f_auto,q_auto/v1796657620/trade-building.png';
// "one clearer picture": the avatar in the app screen inside the tablet, shown at 26px
export const LANDING_APP_AVATAR_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/c_fill,w_64,h_64,f_auto,q_auto/v1796665743/landing-app-avatar.jpg';

// landing pricing: the glass glyfa star, exported already black and white and darkened.
// drawn 1678px wide, so 3400 keeps it sharp on 2x screens
export const PRICING_BACKDROP_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_3400/v1797157968/acwtanyikjlneaidebnr.jpg';

// phones draw it about 400px wide, so 1200 covers 3x screens at a fraction of the download
export const PRICING_BACKDROP_MOBILE_URL =
  'https://res.cloudinary.com/mypgafm9/image/upload/f_auto,q_auto,w_1200/v1797157968/acwtanyikjlneaidebnr.jpg';
