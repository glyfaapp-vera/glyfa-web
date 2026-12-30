// photos picked on the phone or computer, made small enough to keep in the browser and upload:
// the longest side at most 1080px, as a JPEG

const MAX_SIDE = 1080;
const QUALITY = 0.82;

/** a picked image file as a smaller JPEG data URL */
export async function shrinkPhoto(file: File, maxSide = MAX_SIDE): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', QUALITY);
}

export const isDataUrl = (value: string) => value.startsWith('data:');

/** a data URL back to a file, for an upload */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob();
}
