// goo filters leave streaks behind moving shapes in WebKit (Safari and all iOS browsers)
export const GOO_SUPPORTED =
  typeof navigator === 'undefined' ||
  !(/AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Edg\/|OPR\//.test(navigator.userAgent));
