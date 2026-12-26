// The search query shared by the character list and the map. It is never saved and never changes a role.
import { searchRole, typeWords } from '../model/search.js';
import { createSuggestions } from './suggestions.js';

const DEBOUNCE_ABOVE = 500; // characters; larger roles wait for the typing to stop
const DEBOUNCE_MS = 200;

// Query state shared by the views; results are cached per role revision.
export function createSearch(store) {
  let query = '';
  let roleId = store.getState().activeId;
  let cache = null; // { role, revision, types, query, result }
  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());

  function result() {
    if (query === '') return null;
    const role = store.activeRole();
    const revision = store.revisionOf(role.id);
    if (!cache || cache.role !== role || cache.revision !== revision) cache = { role, revision, types: typeWords(role) };
    if (cache.query !== query) {
      cache.query = query;
      cache.result = searchRole(role, query, cache.types);
    }
    return cache.result;
  }

  // Subscribed first, so later subscribers of the store already see the reset query.
  store.subscribe(() => {
    if (store.getState().activeId === roleId) return;
    roleId = store.getState().activeId;
    clear();
  });

  // Notifies even with an empty query, so typing that has not been applied yet is dropped too.
  function clear() {
    query = '';
    notify();
  }

  return {
    set(text) {
      if (text === query) return;
      query = text;
      notify();
    },
    clear,
    get: () => query,
    ids: () => result()?.ids ?? null,
    relations: () => result()?.relations ?? null,
    count: () => result()?.ids.size ?? 0,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// The search box, its suggestions and its match counter.
export function mountSearch(el, store, search, { onNext }) {
  const input = document.createElement('input');
  input.type = 'search';
  input.placeholder = 'Buscar nombre, propiedad o relación…';
  input.setAttribute('aria-label', 'Buscar personajes y relaciones');
  const counter = document.createElement('p');
  counter.className = 'counter search-count';
  counter.setAttribute('role', 'status');
  const suggestions = createSuggestions(input, store, {
    choose({ text, opens }) {
      input.value = opens ? `${text} ` : text;
      apply();
      if (opens) suggestions.open(); // its values
      else suggestions.close();
    },
  });
  el.replaceChildren(input, suggestions.el, counter);

  let timer = 0;
  const apply = () => {
    clearTimeout(timer);
    timer = 0;
    search.set(input.value);
  };
  input.addEventListener('input', () => {
    suggestions.open();
    clearTimeout(timer);
    if (input.value !== '' && store.activeRole().characters.length > DEBOUNCE_ABOVE) timer = setTimeout(apply, DEBOUNCE_MS);
    else apply();
  });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (suggestions.key(e)) {
      e.preventDefault();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      input.value = '';
      apply();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (timer) apply();
      suggestions.close();
      onNext();
    }
  });

  function render() {
    const count = search.ids() && search.count();
    counter.textContent = count === null ? '' : count === 0 ? 'Sin resultados' : `${count} de ${store.activeRole().characters.length}`;
  }
  search.subscribe(() => {
    // Cleared from outside (role switch, new character): drop any pending input too.
    if (search.get() === '' && input.value !== '') {
      clearTimeout(timer);
      input.value = '';
      suggestions.close();
    }
    render();
  });
  store.subscribe(render);
  render();
}
