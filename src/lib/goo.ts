// SVG goo filters (blur + alpha threshold) leave streaks behind moving shapes in WebKit: Safari
// and every browser on iPhone (CriOS, FxiOS are WebKit). goo effects check this and skip the filter
export const GOO_SUPPORTED =
  typeof navigator === 'undefined' ||
  !(/AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Edg\/|OPR\//.test(navigator.userAgent));
