// Sending the roles of an account to the cloud and bringing them, against a false server that keeps the
// rules of the real one, a false clock and connections cut at any point.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createSync } from '../src/cloud/sync.js';
import { toCloud } from '../src/cloud/roleContent.js';
import { createStore } from '../src/model/store.js';
import { addCharacter } from '../src/model/role.js';
import { addMap, addImage, contentOf, setBackground } from '../src/model/maps.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const PLAN = { max_roles: 10, max_characters: 150, max_scenes: 60, max_maps: 8, max_role_bytes: 3145728, max_image_bytes: 2097152, max_text_bytes: 10485760, max_account_bytes: 26214400 };
const fail = (code) => Object.assign(new Error(code), { code });

// The cloud, shared by several computers. `cut(name)` runs before and after each call and may throw.
function cloud() {
  const roles = new Map();
  const files = new Map();
  const log = [];
  let cut = () => {};
  const call = (name, work) => async (...args) => {
    log.push(name);
    cut(`before ${name}`);
    const answer = work(...args);
    cut(`after ${name}`);
    return structuredClone(answer);
  };
  const server = {
    list: call('list', () => [...roles.values()].map(({ content, ...row }) => row)),
    usage: call('usage', () => ({ plan: PLAN, bytes: 0, roles: roles.size })),
    read: call('read', (id) => roles.get(id) ?? null),
    allow: call('allow', (role, id) => !files.has(`${role}/${id}`)),
    upload: call('upload', (role, id, image) => void files.set(`${role}/${id}`, image)),
    download: call('download', (role, id) => {
      if (!files.has(`${role}/${id}`)) throw fail('missing_image');
      return files.get(`${role}/${id}`);
    }),
    save: call('save', (id, text, revision) => {
      const old = roles.get(id);
      const data = JSON.parse(text);
      if (!old && revision > 0) throw fail('not_found');
      if (!old && roles.size >= PLAN.max_roles) throw fail('limit_roles');
      if (old && old.revision !== revision) throw fail('conflict');
      if (data.personajes.length > PLAN.max_characters) throw fail('limit_characters');
      if (data.imagenes.some((i) => !files.has(`${id}/${i.id}`))) throw fail('missing_image');
      const row = { id, name: data.nombre, characters: data.personajes.length, maps: data.mapas.length, scenes: data.escenas.length, bytes: text.length, revision: (old?.revision ?? 0) + 1, modifiedAt: 1000, content: text };
      roles.set(id, row);
      return { revision: row.revision, modifiedAt: 1000 };
    }),
    remove: call('remove', (id) => {
      if (!roles.delete(id)) throw fail('not_found');
    }),
    clean: call('clean', () => {}),
  };
  return { server, roles, files, log, cut: (fn) => (cut = fn), calls: (name) => log.filter((x) => x === name).length };
}

const computers = [];
// A computer with the account open; `disk` is what survives turning it off.
function computer(net, { disk = { roles: [], dirtyIds: [], cache: {} }, answers = [], ...options } = {}) {
  const store = createStore({ roles: disk.roles, dirtyIds: disk.dirtyIds }, { account: true, now: () => 1 });
  let stored = 'saved';
  const flush = async () => {
    if (stored === 'saved') {
      disk.roles = structuredClone(store.getState().roles);
      disk.dirtyIds = disk.roles.map((r) => r.id).filter((id) => store.isDirty(id));
    }
    return stored;
  };
  const cache = { read: () => structuredClone(disk.cache), write: (data) => (disk.cache = structuredClone(data)) };
  const c = { store, disk, asked: [], told: [], left: 0, gone: 0, user: true, openId: null, free: true, store_: (x) => (stored = x) };
  c.sync = createSync(store, {
    server: net.server,
    autosave: { flush },
    signedIn: () => c.user,
    ask: async (kind, name) => {
      c.asked.push(`${kind} ${name}`);
      return answers.shift() ?? null;
    },
    tell: (text) => c.told.push(text),
    openId: () => c.openId,
    free: () => c.free,
    onLeave: (why) => {
      if (why === 'replaced') return;
      c.left++;
      c.openId = null;
    },
    gone: () => c.gone++,
    fit: async (image) => image,
    cache,
    ...options,
  });
  c.open = async (id) => {
    const answer = await c.sync.open(id);
    if (answer.ok) {
      store.setActive(id);
      c.openId = id;
    }
    return answer;
  };
  c.edit = (name) => store.commit((r) => addCharacter(r, { name }));
  c.names = (id = c.openId) => store.getState().roles.find((r) => r.id === id)?.characters.map((x) => x.name).join();
  computers.push(c);
  return c;
}
const wait = (seconds) => vi.advanceTimersByTimeAsync(seconds * 1000);
const inCloud = (net, id) => JSON.parse(net.roles.get(id).content).personajes.map((p) => p.nombre).join();

let net;
beforeEach(() => {
  vi.useFakeTimers();
  net = cloud();
});
afterEach(() => {
  for (const c of computers.splice(0)) c.sync.stop();
  vi.useRealTimers();
});

// A computer with a role already in the cloud and open.
async function started(options) {
  const c = computer(net, options);
  const role = c.store.addRole('Campaña');
  c.openId = role.id;
  await c.sync.refresh();
  net.log.length = 0;
  return { c, id: role.id };
}

describe('when it is sent', () => {
  it('10 s after the last change, and 30 s after the first at most', async () => {
    const { c, id } = await started();
    c.edit('Ana');
    expect(c.sync.state(id).kind).toBe('saving');
    await wait(9);
    expect(net.calls('save')).toBe(0);
    await wait(1);
    expect(inCloud(net, id)).toBe('Ana');
    expect(c.sync.state(id).kind).toBe('saved');
    for (let i = 0; i < 6; i++) {
      c.edit(`P${i}`);
      await wait(5);
    }
    expect(net.calls('save')).toBe(2);
    expect(c.store.isDirty()).toBe(false);
  });

  it('nothing without changes, nor the same content twice', async () => {
    const { c } = await started();
    c.edit('Ana');
    c.store.undo();
    await c.sync.sendNow();
    c.store.setActive(c.openId);
    await wait(60);
    expect(net.calls('save')).toBe(0);
    expect(c.store.isDirty()).toBe(false);
  });

  it('what changes while it is being sent goes in the next one', async () => {
    const { c, id } = await started();
    c.edit('Ana');
    net.cut((at) => at === 'after save' && !c.names().includes('Beto') && c.edit('Beto'));
    await c.sync.sendNow();
    expect(c.store.isDirty(id)).toBe(true);
    await wait(10);
    expect(inCloud(net, id)).toBe('Ana,Beto');
  });

  it('is first on this computer; if another tab has it, nothing is sent', async () => {
    const { c, id } = await started();
    c.edit('Ana');
    c.store_('conflict');
    await c.sync.sendNow();
    expect(net.calls('save')).toBe(0);
    expect(c.sync.state(id).kind).toBe('refused');
    c.store_('failed'); // no room on the computer: the cloud is all the more needed
    await c.sync.sendNow();
    expect(inCloud(net, id)).toBe('Ana');
  });
});

describe('images', () => {
  const withImage = (store) =>
    store.commit((r) => {
      const map = r.maps[0] ?? addMap(r, 'Mapa');
      setBackground(r, map.id, contentOf(r, map.id).layers[0].id, addImage(r, { dataUrl: PNG, width: 4, height: 4 }));
    });

  it('go before the role and only once, and are kept after the first download', async () => {
    const { c, id } = await started();
    withImage(c.store);
    await c.sync.sendNow();
    expect(net.log.filter((x) => ['allow', 'upload', 'save'].includes(x))).toEqual(['allow', 'upload', 'save']);
    c.edit('Ana');
    await c.sync.sendNow();
    expect(net.calls('upload')).toBe(1);
    const other = computer(net);
    await other.sync.refresh();
    expect((await other.open(id)).ok).toBe(true);
    expect(toCloud(other.store.activeRole())).toEqual(toCloud(c.store.activeRole()));
    c.edit('Beto');
    await c.sync.sendNow();
    await other.sync.refresh();
    expect(other.names()).toBe('Ana,Beto');
    expect(net.calls('download')).toBe(1);
  });

  it('one that the server removed meanwhile is sent again', async () => {
    const { c, id } = await started();
    withImage(c.store);
    await c.sync.sendNow();
    net.files.clear();
    c.edit('Ana');
    await c.sync.sendNow();
    expect(net.files.size).toBe(1);
    expect(inCloud(net, id)).toBe('Ana');
  });
});

describe('the connection', () => {
  const steps = ['allow', 'upload', 'save'].flatMap((name) => [`before ${name}`, `after ${name}`]);
  it.each(steps)('cut %s: nothing is lost, asked nor doubled, also turning the computer off', async (step) => {
    for (const off of [false, true]) {
      net = cloud();
      const { c, id } = await started();
      let cuts = 0;
      net.cut((at) => {
        if (at !== step || cuts++) return;
        throw fail('offline');
      });
      c.store.commit((r) => {
        const map = addMap(r, 'Mapa');
        setBackground(r, map.id, contentOf(r, map.id).layers[0].id, addImage(r, { dataUrl: PNG, width: 4, height: 4 }));
      });
      c.edit('Ana');
      await c.sync.sendNow();
      expect(cuts).toBe(1);
      expect(c.sync.state(id).kind).toBe('offline');
      let now = c;
      if (off) {
        c.sync.stop();
        now = computer(net, { disk: c.disk });
        now.store.setActive(id);
        now.openId = id;
      }
      now.edit('Beto');
      if (off) await now.sync.refresh();
      else await wait(60);
      expect(inCloud(net, id)).toBe('Ana,Beto');
      expect(now.sync.state(id).kind).toBe('saved');
      expect(now.asked).toEqual([]);
      expect(net.roles.size).toBe(1);
    }
  });

  it('a first save whose answer is lost does not make two roles', async () => {
    const c = computer(net);
    const role = c.store.addRole('Uno');
    let cuts = 0;
    net.cut((at) => {
      if (at === 'after save' && !cuts++) throw fail('offline');
    });
    await c.sync.sendNow();
    await wait(10);
    expect([net.roles.size, c.asked.length, c.store.isDirty(role.id)]).toEqual([1, 0, false]);
  });

  it('is tried again after 10, 30 and 60 s, and at once when it comes back', async () => {
    const { c, id } = await started();
    c.edit('Ana');
    net.cut(() => {
      throw fail('offline');
    });
    await c.sync.sendNow();
    const tries = net.calls('save') + net.calls('allow');
    await wait(9);
    expect(net.calls('save')).toBe(tries);
    await wait(1);
    expect(net.calls('save')).toBe(2);
    await wait(30);
    expect(net.calls('save')).toBe(3);
    await wait(60);
    expect(net.calls('save')).toBe(4);
    net.cut(() => {});
    await c.sync.refresh();
    expect(inCloud(net, id)).toBe('Ana');
  });

  it('without it, the roles of this computer open and the others say why not', async () => {
    const { c, id } = await started();
    const other = computer(net);
    await other.sync.refresh();
    net.cut(() => {
      throw fail('offline');
    });
    expect((await c.open(id)).ok).toBe(true);
    const later = computer(net, { disk: other.disk });
    expect(later.sync.cards()).toMatchObject([{ id, name: 'Campaña', here: false }]);
    expect(await later.open(id)).toEqual({ ok: false, message: expect.stringContaining('conexión') });
  });
});

describe('what the review found', () => {
  it('a refusal after a cut is said, and what is corrected is sent by itself', async () => {
    const { c, id } = await started();
    c.store.commit((r) => {
      for (let i = 0; i < 151; i++) addCharacter(r, { name: `P${i}` });
    });
    net.cut(() => {
      throw fail('offline');
    });
    await c.sync.sendNow();
    net.cut(() => {});
    await wait(10);
    expect(c.sync.state(id)).toEqual({ kind: 'refused', message: expect.stringContaining('sobran 1') });
    c.store.commit((r) => (r.characters.length = 150));
    await wait(10);
    expect(c.sync.state(id).kind).toBe('saved');
  });

  it('its own save, not noted on the computer before a cut, is not taken for another one', async () => {
    const { c, id } = await started();
    const disk = { roles: structuredClone(c.disk.roles), dirtyIds: [id] };
    c.edit('Ana');
    await c.sync.sendNow();
    c.sync.stop();
    const now = computer(net, { disk: { ...disk, cache: c.disk.cache } });
    now.store.setActive(id);
    now.openId = id;
    now.edit('Beto');
    await now.sync.sendNow();
    expect(now.asked).toEqual([]);
    expect(inCloud(net, id)).toBe('Beto');
  });

  it('but one brought from another computer is', async () => {
    const { c, id } = await started({ answers: ['cloud'] });
    const disk = { roles: structuredClone(c.disk.roles), dirtyIds: [id] };
    const other = computer(net);
    await other.sync.refresh();
    await other.open(id);
    other.edit('Suya');
    await other.sync.sendNow();
    c.edit('Mía');
    await c.sync.sendNow(); // takes theirs, and the computer goes off before storing it
    c.sync.stop();
    const now = computer(net, { disk: { ...disk, cache: c.disk.cache } });
    now.store.setActive(id);
    now.openId = id;
    now.edit('Otra');
    await now.sync.sendNow();
    expect(now.asked).toEqual(['changed Campaña']);
    expect(inCloud(net, id)).toBe('Suya');
  });

  it('a server without the account does not empty the computer', async () => {
    const { c } = await started();
    net.server.usage = async () => null;
    net.roles.clear();
    await c.sync.refresh();
    expect(c.store.getState().roles).toHaveLength(1);
  });

  it('without its account, a role with changes does not ask to be saved again', async () => {
    const { c, id } = await started();
    net.server.usage = async () => null;
    net.roles.clear();
    c.edit('Ana');
    await c.sync.sendNow({ asked: true });
    expect([c.asked, c.gone, c.sync.state(id).kind]).toEqual([[], 1, 'signed-out']);
    expect(c.names()).toBe('Ana');
  });

  it('the account is deleted once it has no files, and nothing is sent afterwards', async () => {
    const { c, id } = await started();
    net.server.removeAccount = async () => void net.roles.clear();
    c.edit('Ana');
    expect(await c.sync.removeAccount()).toEqual({ ok: true });
    await wait(60);
    expect(net.roles.has(id)).toBe(false);
  });

  it('if it cannot be deleted it says so, and goes on', async () => {
    const { c, id } = await started();
    net.server.removeAccount = async () => {
      throw fail('offline');
    };
    expect(await c.sync.removeAccount()).toEqual({ ok: false, message: expect.stringContaining('hace falta conexión') });
    c.edit('Ana');
    await c.sync.sendNow();
    expect(inCloud(net, id)).toBe('Ana');
  });

  it('a full server is tried again by itself', async () => {
    const { c, id } = await started();
    c.edit('Ana');
    net.cut((at) => {
      if (at === 'before save') throw fail('server_full');
    });
    await c.sync.sendNow();
    expect(c.sync.state(id).kind).toBe('refused');
    net.cut(() => {});
    await wait(60);
    expect(inCloud(net, id)).toBe('Ana');
  });
});

describe('two computers', () => {
  // Both have the role; the second one saves first.
  async function both(options) {
    const { c, id } = await started(options);
    const other = computer(net);
    await other.sync.refresh();
    await other.open(id);
    other.edit('Suya');
    await other.sync.sendNow();
    return { c, id, other };
  }

  it('without changes of its own, the open role is brought up to date and says so', async () => {
    const { c } = await both();
    await c.sync.refresh();
    expect(c.names()).toBe('Suya');
    expect(c.told).toHaveLength(1);
    expect(c.asked).toEqual([]);
  });

  it('in the player view nothing is touched nor asked until it ends', async () => {
    const { c, id } = await both({ answers: ['cloud'] });
    c.free = false;
    await c.sync.refresh();
    expect([c.names(), c.told.length]).toEqual(['', 0]);
    c.edit('Mía');
    await c.sync.sendNow();
    expect([c.names(), c.asked.length, c.sync.state(id).kind]).toEqual(['Mía', 0, 'refused']);
    c.free = true;
    await c.sync.sendNow();
    expect(c.asked).toHaveLength(1);
  });

  it('with changes it asks: the one of the cloud', async () => {
    const { c, id } = await both({ answers: ['cloud'] });
    c.edit('Mía');
    await c.sync.sendNow();
    expect(c.asked).toEqual(['changed Campaña']);
    expect([c.names(), c.store.isDirty()]).toEqual(['Suya', false]);
    c.edit('Más');
    await c.sync.sendNow();
    expect(inCloud(net, id)).toBe('Suya,Más');
  });

  it('or mine as a copy, which stays open and is sent too', async () => {
    const { c, id } = await both({ answers: ['copy'] });
    c.edit('Mía');
    await c.sync.sendNow();
    const copy = c.store.activeRole();
    expect([copy.name, copy.characters.map((x) => x.name).join()]).toEqual(['Campaña (copia)', 'Mía']);
    expect(c.names(id)).toBe('Suya');
    expect([inCloud(net, id), inCloud(net, copy.id)]).toEqual(['Suya', 'Mía']);
  });

  it('a copy that does not fit in the account stays on the computer, and says why', async () => {
    const { c, id } = await both({ answers: ['copy'] });
    for (let i = 0; i < 9; i++) net.roles.set(`x${i}`, { id: `x${i}`, name: 'x', revision: 1 });
    c.edit('Mía');
    await c.sync.sendNow();
    const copy = c.store.activeRole();
    expect(c.sync.state(copy.id)).toMatchObject({ kind: 'refused', message: expect.stringContaining('10 roles') });
    expect(c.disk.roles.map((r) => r.id)).toContain(copy.id);
    expect(c.sync.state(id).kind).toBe('saved');
  });

  it('no answer changes nothing, and it is asked again', async () => {
    const { c, id } = await both({ answers: [null, 'cloud'] });
    c.edit('Mía');
    await c.sync.sendNow();
    expect([c.names(), inCloud(net, id), c.sync.state(id).kind]).toEqual(['Mía', 'Suya', 'refused']);
    await c.sync.sendNow();
    await c.sync.refresh();
    expect(c.asked).toHaveLength(1); // only when the person insists
    await c.sync.sendNow({ asked: true });
    expect(c.names()).toBe('Suya');
  });

  it('deleted on the other one: without changes it goes, with changes it asks', async () => {
    for (const [answer, left] of [[undefined, 0], ['upload', 1], ['delete', 0]]) {
      net = cloud();
      const { c, id } = await started({ answers: [answer] });
      if (answer) c.edit('Mía');
      const other = computer(net);
      await other.sync.refresh();
      expect(await other.sync.remove(id)).toEqual({ ok: true });
      await c.sync.refresh();
      expect(c.asked).toEqual(answer ? ['deleted Campaña'] : []);
      expect([net.roles.size, c.store.getState().roles.length]).toEqual([left, left]);
      expect(c.left).toBe(left ? 0 : 1);
    }
  });

  it('a role not open waits for being opened to be brought', async () => {
    const { c, id } = await both();
    c.openId = null;
    await c.sync.refresh();
    expect(net.calls('read')).toBe(1); // the one of the other computer
    expect(c.sync.cards()).toMatchObject([{ id, characters: 1 }]);
    await c.open(id);
    expect(c.names()).toBe('Suya');
  });
});

describe('the limits and the account', () => {
  it('a refused role says what is too much, stays here, and does not stop the others', async () => {
    const { c, id } = await started();
    c.store.commit((r) => {
      for (let i = 0; i < 153; i++) addCharacter(r, { name: `P${i}` });
    });
    const second = c.store.addRole('Dos');
    await c.sync.sendNow();
    expect(c.sync.state(id)).toEqual({ kind: 'refused', message: expect.stringMatching(/150 personajes.*sobran 3/) });
    expect(net.roles.has(second.id)).toBe(true);
    expect(c.sync.state().kind).toBe('refused');
    c.store.setActive(id);
    c.store.commit((r) => (r.characters.length = 150));
    await c.sync.sendNow();
    expect(c.sync.state().kind).toBe('saved');
  });

  it('a text too large is not even sent', async () => {
    const { c, id } = await started();
    c.store.commit((r) => addCharacter(r, { name: 'Ana', properties: [{ key: 'k', value: 'ñ'.repeat(1.6 * 1024 * 1024) }] }));
    await c.sync.sendNow();
    expect(net.calls('save')).toBe(0);
    expect(c.sync.state(id).message).toMatch(/3 MB.*0,2 MB/);
  });

  it('with the session ended nothing is asked to the server, and all is sent on coming back', async () => {
    const { c, id } = await started();
    c.user = false;
    c.edit('Ana');
    await c.sync.sendNow();
    await c.sync.refresh();
    expect(net.log).toEqual([]);
    expect(c.sync.state(id).kind).toBe('signed-out');
    c.user = true;
    await c.sync.refresh();
    expect(inCloud(net, id)).toBe('Ana');
  });

  it('deleting needs the server, unless the role never got there', async () => {
    const { c, id } = await started();
    const made = c.store.addRole('Dos');
    net.cut(() => {
      throw fail('offline');
    });
    expect(await c.sync.remove(id)).toEqual({ ok: false, message: expect.stringContaining('conexión') });
    expect(await c.sync.remove(made.id)).toEqual({ ok: true });
    net.cut(() => {});
    expect(await c.sync.remove(id)).toEqual({ ok: true });
    expect([net.roles.size, c.store.getState().roles.length, c.disk.roles.length]).toEqual([0, 0, 0]);
  });

  it('a role of a newer version of the app, or unreadable, is not opened nor replaced', async () => {
    const { c, id } = await started();
    const row = net.roles.get(id);
    const good = row.content;
    for (const [content, says] of [[good.replace(/"version":\d+/, '"version":99'), 'más nueva'], ['{"formato":1}', 'no se puede leer']]) {
      net.roles.set(id, { ...row, revision: row.revision + 1, content });
      const other = computer(net);
      await other.sync.refresh();
      expect(await other.open(id)).toEqual({ ok: false, message: expect.stringContaining(says) });
    }
    c.edit('Mía');
    await c.sync.sendNow();
    expect([net.roles.get(id).content, c.names(), c.sync.state(id).kind]).toEqual(['{"formato":1}', 'Mía', 'refused']);
  });
});
