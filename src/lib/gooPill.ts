// how the gooey highlight moves, shared by the nav and the chips

/** front edge: quick and smooth */
const FRONT = '240ms cubic-bezier(0.25, 0.8, 0.3, 1)';
/** back edge: catches up with a gentle overshoot */
const BACK = '460ms cubic-bezier(0.3, 1.2, 0.5, 1) 40ms';
/** the other axis, for when a label changes the width */
const CROSS = '300ms cubic-bezier(0.25, 0.8, 0.3, 1)';

/** for a pill placed by all four edges, so each edge can move at its own speed */
export function pillTransition(horizontal: boolean, forward: boolean): string {
  const [start, end] = horizontal ? ['left', 'right'] : ['top', 'bottom'];
  const [crossStart, crossEnd] = horizontal ? ['top', 'bottom'] : ['left', 'right'];
  const lead = forward ? end : start;
  const trail = forward ? start : end;
  return `${lead} ${FRONT}, ${trail} ${BACK}, ${crossStart} ${CROSS}, ${crossEnd} ${CROSS}`;
}
