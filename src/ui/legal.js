// The links to the terms and the privacy page (pages/), which are published beside the page.

import { RETURN_TO } from '../cloud/config.js';
import { make } from './dom.js';

// `before` is what goes in front of the first one.
export function legalLinks(before = '') {
  const link = (name) => make('a', { href: new URL(`${name}.html`, RETURN_TO).href, target: '_blank', rel: 'noopener', textContent: name });
  return make('p', { className: 'hint legal' }, before, link('condiciones'), before ? ' y la ' : ' · ', link('privacidad'));
}
