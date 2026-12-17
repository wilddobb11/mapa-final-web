export function sanitizeFileName(name) {
  const clean = name
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/(\.png\s*)+$/i, '')
    .trim();
  return clean || 'mapa';
}

// Asks for a file name and downloads the canvas as a PNG. `canvas` is null when no map is drawn;
// its size and background are the caller's.
export function exportPng(canvas, suggestedName) {
  if (!canvas) {
    window.alert('No hay mapa que exportar. Pulsa «Generar mapa» primero.');
    return;
  }
  const name = window.prompt('Nombre del archivo PNG:', suggestedName);
  if (name === null) return;
  canvas.toBlob((blob) => {
    if (!blob) {
      window.alert('No se ha podido crear la imagen PNG.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFileName(name)}.png`;
    link.click();
    // Revoked later: some browsers read the URL after click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }, 'image/png');
}
