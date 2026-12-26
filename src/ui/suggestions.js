// The list under the search box: what the list has when it is empty, and what goes with the text while
// typing. The focus never leaves the box (an ARIA combobox): the arrows only mark a suggestion.
import { parseQuery } from '../model/search.js';
import { suggest, suggestionIndex } from '../model/suggestions.js';
import { make } from './dom.js';

const GAP = 4; // pixels between the box and the list, and to the edge of the window
const LIST_ID = 'search-suggestions';

// `choose(item)` puts a suggestion in the box (see `suggest`).
export function createSuggestions(input, store, { choose }) {
  const el = make('div', { id: LIST_ID, className: 'suggestions', hidden: true });
  el.setAttribute('role', 'listbox');
  el.setAttribute('aria-label', 'Sugerencias');
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', LIST_ID);
  input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off'; // the browser's own list would cover this one

  let options = []; // [{ item, node }] in the order shown
  let marked = -1;
  let cache = null; // { role, revision, index }

  function index() {
    const role = store.activeRole();
    const revision = store.revisionOf(role.id);
    if (cache?.role !== role || cache.revision !== revision) cache = { role, revision, index: suggestionIndex(role) };
    return cache.index;
  }

  function place() {
    const box = input.getBoundingClientRect();
    el.style.left = `${box.left}px`;
    el.style.width = `${box.width}px`;
    el.style.top = `${box.bottom + GAP}px`;
    // Up to half the window: the characters being filtered stay in sight under it.
    el.style.maxHeight = `${Math.max(120, Math.min(window.innerHeight / 2, window.innerHeight - box.bottom - GAP * 2))}px`;
  }

  function mark(to) {
    options[marked]?.node.setAttribute('aria-selected', 'false');
    marked = to;
    const node = options[marked]?.node;
    if (!node) return input.removeAttribute('aria-activedescendant');
    node.setAttribute('aria-selected', 'true');
    node.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', node.id);
  }

  function option(item) {
    const node = make('div', { id: `${LIST_ID}-${options.length}` }, make('span', { textContent: item.label }));
    node.setAttribute('role', 'option');
    node.setAttribute('aria-selected', 'false');
    if (item.count) {
      node.append(make('span', { className: 'suggestion-count', textContent: item.count }));
      node.setAttribute('aria-label', `${item.label}, ${item.count} ${item.count === 1 ? 'personaje' : 'personajes'}`);
    }
    node.addEventListener('click', () => choose(item));
    options.push({ item, node });
    return node;
  }

  function close() {
    if (el.hidden) return;
    el.hidden = true;
    mark(-1);
    options = [];
    el.replaceChildren();
    input.setAttribute('aria-expanded', 'false');
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
  }

  // Shows what goes with the text of the box; closes when there is nothing else to offer than that text.
  function open() {
    const typed = parseQuery(input.value).join(' ');
    const groups = suggest(index(), input.value);
    if (groups.every(({ items }) => items.every((i) => !i.opens && parseQuery(i.text).join(' ') === typed))) return close();
    mark(-1);
    options = [];
    el.replaceChildren(
      ...groups.map(({ title, items, more }, i) => {
        const heading = make('div', { id: `${LIST_ID}-title-${i}`, className: 'suggestion-title', textContent: title });
        const group = make('div', {}, heading, ...items.map(option));
        if (more) group.append(make('div', { className: 'suggestion-more', textContent: `y ${more} más: escribe para acotar` }));
        group.setAttribute('role', 'group');
        group.setAttribute('aria-labelledby', heading.id);
        return group;
      }),
    );
    if (el.hidden) {
      el.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      window.addEventListener('scroll', place, true);
      window.addEventListener('resize', place);
    }
    el.scrollTop = 0;
    place();
  }

  el.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays in the box
  input.addEventListener('blur', close);
  input.addEventListener('click', () => el.hidden && open());
  // An edit made meanwhile: never offer what is gone.
  store.subscribe(() => !el.hidden && open());

  // True when the key was for the list.
  function key(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (el.hidden) open();
      if (!options.length) return false;
      const from = marked < 0 && step < 0 ? 0 : marked;
      mark((from + step + options.length) % options.length);
      return true;
    }
    if (el.hidden) return false;
    if (e.key === 'Enter' && marked >= 0) {
      choose(options[marked].item);
      return true;
    }
    if (e.key === 'Escape') {
      close();
      return true;
    }
    return false;
  }

  return { el, open, close, key };
}
