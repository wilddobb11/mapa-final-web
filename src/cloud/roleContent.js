// A role as the cloud keeps it: the text of the exported file with its images apart, each one named by its
// id. Everything else the file leaves out is made again on reading.

import { FileFormatError, VERSION, parseRole, serializeRole } from '../model/fileFormat.js';

const problem = (code, cause) => Object.assign(new Error(code, { cause }), { code });

// { text, images }: the images it names, as id -> data address.
export function toCloud(role) {
  const images = new Map();
  const data = serializeRole(role, (id, { dataUrl, width, height }) => {
    images.set(id, dataUrl);
    return { id, ancho: width, alto: height };
  });
  return { text: JSON.stringify(data), images };
}

function read(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw problem('unreadable', error);
  }
  if (data?.version > VERSION) throw problem('newer_version');
  return data;
}

// The ids of the images a text names.
export const imageIdsOf = (text) => (read(text)?.imagenes ?? []).map((image) => image.id);

// The role of a text, given all its images. Throws { code }: 'newer_version', 'unreadable' or 'missing_image'.
export function fromCloud(text, { id, revision, modifiedAt, images }) {
  const data = read(text);
  let role;
  try {
    for (const image of data.imagenes ?? []) {
      if (!images.has(image.id)) throw problem('missing_image');
      image.datos = images.get(image.id);
    }
    role = parseRole(data);
  } catch (error) {
    if (error.code === 'missing_image') throw error;
    if (!(error instanceof FileFormatError || error instanceof TypeError)) throw error;
    throw problem('unreadable', error);
  }
  return Object.assign(role, { id, cloudRevision: revision, modifiedAt });
}
