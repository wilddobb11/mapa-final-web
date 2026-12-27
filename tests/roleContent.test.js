// A role as the cloud keeps it: the exported file with its images apart, and back without losing anything.
import { describe, it, expect } from 'vitest';
import { toCloud, fromCloud, imageIdsOf } from '../src/cloud/roleContent.js';
import { toBlob, toDataUrl } from '../src/cloud/images.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { newScene } from '../src/model/timeline.js';
import { addMap, addLayer, addImage, contentOf, setBackground } from '../src/model/maps.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const WEBP = 'data:image/webp;base64,UklGRgAA';
const head = { id: 'c0a80101-0000-4000-8000-000000000001', revision: 7, modifiedAt: 1234 };

// Two images, one of them in two layers, and a third that no scene uses.
function roleWithImages() {
  const role = createRole('Campaña');
  addCharacter(role, { name: 'Ana' });
  const mapId = addMap(role, 'Ciudad').id;
  const first = contentOf(role, mapId).layers[0].id;
  const png = addImage(role, { dataUrl: PNG, width: 4, height: 2 });
  setBackground(role, mapId, first, png);
  setBackground(role, mapId, addLayer(role, mapId, 'Otra').id, png);
  const webp = addImage(role, { dataUrl: WEBP, width: 3, height: 3 });
  setBackground(role, mapId, addLayer(role, mapId, 'Techo').id, webp);
  addImage(role, { dataUrl: PNG, width: 1, height: 1 });
  newScene(role);
  return { role, png, webp };
}

describe('a role in the form of the cloud', () => {
  it('holds each used image once, by its id, and none inside', () => {
    const { role, png, webp } = roleWithImages();
    const { text, images } = toCloud(role);
    expect([...images]).toEqual([[png, PNG], [webp, WEBP]]);
    expect(imageIdsOf(text)).toEqual([png, webp]);
    expect(text).not.toContain('base64');
  });

  it('comes back the same, with the ids of its images', () => {
    const { role } = roleWithImages();
    const { text, images } = toCloud(role);
    const back = fromCloud(text, { ...head, images });
    expect(serializeRole(back)).toEqual(serializeRole(role));
    expect(toCloud(back)).toEqual({ text, images });
    expect(back).toMatchObject({ id: head.id, cloudRevision: 7, modifiedAt: 1234 });
  });

  it('is not opened without one of its images', () => {
    const { text, images } = toCloud(roleWithImages().role);
    images.delete([...images.keys()][0]);
    expect(() => fromCloud(text, { ...head, images })).toThrow(expect.objectContaining({ code: 'missing_image' }));
  });

  it('says when it was saved by a newer version, or cannot be read', () => {
    const { text, images } = toCloud(roleWithImages().role);
    const newer = JSON.stringify({ ...JSON.parse(text), version: 99 });
    expect(() => fromCloud(newer, { ...head, images })).toThrow(expect.objectContaining({ code: 'newer_version' }));
    for (const bad of ['', 'null', '{}', '[1', text.replace('"escenas":[', '"escenas":[7,')]) {
      expect(() => fromCloud(bad, { ...head, images })).toThrow(expect.objectContaining({ code: 'unreadable' }));
    }
  });
});

describe('image files', () => {
  it('go and come back byte by byte, with their type', async () => {
    for (const url of [PNG, WEBP]) {
      const blob = toBlob(url);
      expect(blob.type).toBe(url.slice(5, url.indexOf(';')));
      expect(await toDataUrl(blob)).toBe(url);
    }
    const large = `data:image/png;base64,${Buffer.alloc(200000, 7).toString('base64')}`;
    expect(await toDataUrl(toBlob(large))).toBe(large);
  });
});
