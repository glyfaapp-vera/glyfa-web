// looks on top of <Button variant="outline">, so they keep its cursor fill. icons flip with the text

/** the design's dark button */
export const darkButtonClass =
  'border-[#070b19] bg-[#070b19] text-white hover:text-[#070b19] disabled:border-0 disabled:bg-[#eef1f5] disabled:text-[#667085] [&_img]:invert [&_img]:transition hover:[&_img]:invert-0 disabled:[&_img]:invert-0';

/** for actions that take something away */
export const dangerButtonClass = 'border-[#bf2626] bg-[#bf2626] text-white hover:text-[#070b19] [&_img]:invert [&_img]:transition hover:[&_img]:invert-0';
