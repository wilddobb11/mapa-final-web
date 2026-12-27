// Turns a PNG chosen by the user into a layer background: reduced, and kept as PNG or WebP, whichever
// weighs less.
const MB = 1024 * 1024;
const MAX_BYTES = 20 * MB;
const MAX_SIDE = 4096;
const WEBP_QUALITY = 0.9;

// Error message for a background file, or null when accepted.
export function checkImageFile({ type, size }, max = MAX_BYTES) {
  if (type !== 'image/png') return 'El fondo debe ser una imagen PNG.';
  if (size > max) return `La imagen supera los ${max / MB} MB.`;
  return null;
}

// Size reduced to fit within `max` pixels per side.
export function fitSize(width, height, max = MAX_SIDE) {
  const ratio = Math.min(1, max / Math.max(width, height));
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
}

// A browser that cannot write WebP returns a PNG instead, so only a real WebP can replace the PNG.
export function smallerImage(png, webp) {
  return webp.startsWith('data:image/webp') && webp.length < png.length ? webp : png;
}

// Any image drawn at a size, as the lightest data address.
export function encodeImage(source, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(source, 0, 0, width, height);
  return smallerImage(canvas.toDataURL('image/png'), canvas.toDataURL('image/webp', WEBP_QUALITY));
}

// Reads and resizes a background image.
export async function readBackground(file) {
  const bitmap = await createImageBitmap(file);
  const [width, height] = fitSize(bitmap.width, bitmap.height);
  const dataUrl = encodeImage(bitmap, width, height);
  bitmap.close();
  return { dataUrl, width, height };
}
