// The search on screen: its result, and when it is worked out again or cleared.
import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/model/store.js';
import { addCharacter, setRelation } from '../src/model/role.js';
import { createSearch } from '../src/ui/search.js';

function setup() {
  const store = createStore();
  let ana;
  let bea;
  store.commit((r) => {
    ana = addCharacter(r, { name: 'Ana', properties: [{ key: 'edad', value: '30' }] }).id;
    bea = addCharacter(r, { name: 'Bea' }).id;
    setRelation(r, ana, bea, { value: 5, type: 'amigas' });
  });
  return { store, search: createSearch(store), ana, bea };
}

describe('createSearch', () => {
  it('has no filter for an empty query', () => {
    const { search } = setup();
    expect(search.ids()).toBeNull();
    expect(search.relations()).toBeNull();
    expect(search.count()).toBe(0);
  });

  it('gives the matching characters and relations', () => {
    const { search, ana, bea } = setup();
    search.set('edad 30');
    expect([...search.ids()]).toEqual([ana]);
    expect(search.count()).toBe(1);
    search.set('amigos');
    expect([...search.relations()]).toEqual([`${ana}|${bea}`]);
    expect(search.count()).toBe(2);
  });

  it('keeps the result until the query or the role changes', () => {
    const { store, search } = setup();
    search.set('a');
    const first = search.ids();
    expect(search.ids()).toBe(first);
    store.commit((r) => addCharacter(r, { name: 'Carla' }));
    expect(search.ids()).not.toBe(first);
    expect(search.count()).toBe(3);
  });

  it('notifies when the query changes, and unsubscribes', () => {
    const { search } = setup();
    const listener = vi.fn();
    const stop = search.subscribe(listener);
    search.set('ana');
    search.set('ana');
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    search.set('bea');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('resets when another role becomes active', () => {
    const { store, search } = setup();
    const listener = vi.fn();
    search.subscribe(listener);
    search.set('ana');
    store.addRole('Otro');
    expect(search.get()).toBe('');
    expect(search.ids()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

describe('createSearch clearing', () => {
  it('notifies on clear and on a role switch even with an empty query, so pending typing is dropped', () => {
    const { store, search } = setup();
    const listener = vi.fn();
    search.subscribe(listener);
    search.clear();
    expect(listener).toHaveBeenCalledTimes(1);
    store.addRole('Otro');
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
