// The images of the maps as files, and made to fit the limits of the account.

import { encodeImage, fitSize } from '../ui/imageImport.js';

// The file of an image kept as a data address.
export function toBlob(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const type = dataUrl.slice('data:'.length, dataUrl.indexOf(';'));
  return new Blob([Uint8Array.from(atob(dataUrl.slice(comma + 1)), (c) => c.charCodeAt(0))], { type });
}

export async function toDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  // In parts: a call takes a limited number of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type};base64,${btoa(binary)}`;
}

// The bytes of the file of a data address.
export function fileBytes(dataUrl) {
  const base64 = dataUrl.length - dataUrl.indexOf(',') - 1;
  return (base64 / 4) * 3 - (dataUrl.endsWith('==') ? 2 : dataUrl.endsWith('=') ? 1 : 0);
}

export const MAX_SIDE = 3000;
export const MAX_CHOSEN_BYTES = 10 * 1024 * 1024;

// The image with fewer pixels if it is over `maxSide` or `maxBytes`. Its width and height, which are the
// room it takes on the map, do not change: places and characters stay where they are.
export async function fitImage(image, { maxSide = MAX_SIDE, maxBytes }) {
  if (Math.max(image.width, image.height) <= maxSide && fileBytes(image.dataUrl) <= maxBytes) return image;
  const bitmap = await createImageBitmap(toBlob(image.dataUrl));
  try {
    let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));
    for (;;) {
      const [width, height] = fitSize(bitmap.width, bitmap.height, side);
      const dataUrl = encodeImage(bitmap, width, height);
      const bytes = fileBytes(dataUrl);
      if (bytes <= maxBytes || side <= 1) return { ...image, dataUrl };
      side = Math.max(1, Math.floor(side * Math.min(0.9, Math.sqrt(maxBytes / bytes))));
    }
  } finally {
    bitmap.close();
  }
}
