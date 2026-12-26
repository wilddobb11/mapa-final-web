// PNG export of the canvas on screen, and file name and download helpers.

// A safe file name with exactly one extension.
export function sanitizeFileName(name, extension = 'png') {
  const clean = name
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/[.\s]+$/, '') // "mapa.png." must not become "mapa.png..png"
    .replace(new RegExp(`(\\.${extension}[.\\s]*)+$`, 'i'), '')
    .replace(/[.\s]+$/, '')
    .trim();
  return clean || 'mapa';
}

// Saves a blob through a temporary link; returns its address, by which the .exe reports the download.
export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Revoked later: some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return url;
}

// Asks for a file name and downloads the canvas as a PNG. `canvas` is null when no map is drawn;
// its size and background are the caller's.
export function exportPng(canvas, suggestedName, nothing = 'No hay mapa que exportar. Pulsa «Generar mapa» primero.') {
  if (!canvas) {
    window.alert(nothing);
    return;
  }
  const name = window.prompt('Nombre del archivo PNG:', suggestedName);
  if (name === null) return;
  canvas.toBlob((blob) => {
    if (!blob) {
      window.alert('No se ha podido crear la imagen PNG.');
      return;
    }
    downloadBlob(blob, `${sanitizeFileName(name)}.png`);
  }, 'image/png');
}
