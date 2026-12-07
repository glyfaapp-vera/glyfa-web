// the landing page's desktop layout is drawn on a 1440px canvas. on laptops narrower than
// that, the whole page is shrunk with CSS zoom so the design stays intact.
// under zoom, sizes read off the screen (getBoundingClientRect) come back scaled while
// layout sizes (offsetWidth, CSS px) don't. effects that mix the two divide by zoomOf()

export const DESIGN_WIDTH = 1440;
export const DESKTOP_MIN = 1024;

/** how much to shrink the page for this window width; phones and tablets get their own layout */
export const landingZoomFor = (width: number) => (width >= DESKTOP_MIN && width < DESIGN_WIDTH ? width / DESIGN_WIDTH : 1);

/** the zoom an element is drawn at, measured, so it's right in every browser */
export function zoomOf(element: HTMLElement | null | undefined) {
  if (!element?.offsetWidth) return 1;
  return element.getBoundingClientRect().width / element.offsetWidth || 1;
}
