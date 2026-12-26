// Turns a PNG chosen by the user into a layer background: reduced, and kept as PNG or WebP, whichever
// weighs less.
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 4096;
const WEBP_QUALITY = 0.9;

// Error message for a background file, or null when accepted.
export function checkImageFile({ type, size }) {
  if (type !== 'image/png') return 'El fondo debe ser una imagen PNG.';
  if (size > MAX_BYTES) return 'La imagen supera los 20 MB.';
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

// Reads and resizes a background image.
export async function readBackground(file) {
  const bitmap = await createImageBitmap(file);
  const [width, height] = fitSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const dataUrl = smallerImage(canvas.toDataURL('image/png'), canvas.toDataURL('image/webp', WEBP_QUALITY));
  return { dataUrl, width, height };
}
