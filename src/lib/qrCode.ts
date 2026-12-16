import { encode } from 'uqr';

/** quiet space scanners need around the code, in modules */
const MARGIN = 4;
/** print-ready: at least this many pixels across */
const PNG_SIZE = 1200;

/** the code as one SVG path. `size` is its width and height in modules, the margin included */
export function qrPath(text: string): { path: string; size: number } {
  const { data, size } = encode(text, { ecc: 'M', border: MARGIN });
  const path = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join('');
  return { path, size };
}

export async function qrPng(text: string, fileName: string): Promise<File> {
  const { path, size } = qrPath(text);
  // whole pixels per module keep the edges sharp
  const scale = Math.ceil(PNG_SIZE / size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * scale;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  context.fillStyle = '#070b19';
  context.fill(new Path2D(path));
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No image');
  return new File([blob], fileName, { type: 'image/png' });
}
