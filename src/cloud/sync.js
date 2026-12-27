// Keeps the roles of an account the same on this computer and in the cloud. The store marks what changed
// ("dirty") and the browser keeps it with its mark; this module sends it a little later, brings what is newer
// and asks when both changed. All that is asked to the server goes one thing after another.

import { imageIdsOf, fromCloud, toCloud } from './roleContent.js';
import { isLimit, limitText, overBy } from './limits.js';
import { cloudMessage } from './messages.js';

const QUIET_MS = 10000; // after the last change
const LONGEST_MS = 30000; // after the first one not sent
const RETRY_MS = [10000, 30000, 60000];

const problem = (code, more) => Object.assign(new Error(code), { code, ...more });
const NO_CONNECTION = ['offline', 'signed_out'];
const PASSING = ['server_full', 'too_many_images', 'unknown']; // refusals that may go away by themselves

// A short mark of a text (cyrb53), to recognize one's own save when its answer was lost.
function markOf(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${(b >>> 0).toString(36)}-${(a >>> 0).toString(36)}-${text.length}`;
}

// `server`: src/cloud/server.js. `autosave` writes on this computer, or null if it cannot. `signedIn()`: whether
// the session is still that of this account. `ask(kind, name)` asks the person: 'changed' → 'cloud' or 'copy';
// 'deleted' → 'upload' or 'delete'; null leaves it for later. `tell(text)` lets them know something. `openId()`
// is the role on screen, or null; `free(insist)` whether it can be replaced now, `insist` when the person asked for
// it; `onLeave()` runs before it goes.
// `gone()` runs when the account no longer exists.
// `fit` makes an image fit; `prepare(role)` runs on what is downloaded; `cache` keeps a little data between visits.
export function createSync(store, { server, autosave, signedIn, ask, tell, openId, free, onLeave, gone = () => {}, fit, prepare = () => {}, cache, timers = globalThis }) {
  // rows: the list of the cloud; plan and used: of the account; sent: per role, the mark of what the cloud has
  // at a revision and the marks of the saves with no answer.
  const data = { rows: [], plan: null, used: 0, sent: {}, ...cache.read() };
  const keep = () => cache.write(data);
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());
  const problems = new Map(); // role id -> what the server refused
  const there = new Map(); // role id -> ids of the images known to be in the cloud
  let connection = 'ok'; // or 'offline', 'signed-out'
  let stopped = false;
  let cleaned = false;
  let insist = false; // the person asked for what is being done
  const postponed = new Set(); // roles whose question was left for later: not asked again until insisted
  let timer = null;
  let first = null; // when the oldest change not sent was made
  let seen = ''; // the changes already waiting
  let retries = 0;

  const roleOf = (id) => store.getState().roles.find((r) => r.id === id);
  const rowOf = (id) => data.rows.find((r) => r.id === id);
  const dirtyRoles = () => store.getState().roles.filter((r) => store.isDirty(r.id));

  let queue = Promise.resolve();
  function exclusive(work) {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  }

  function wait(ms) {
    timers.clearTimeout(timer);
    timer = stopped ? null : timers.setTimeout(() => sendNow(), ms);
  }

  const unsubscribe = store.subscribe(() => {
    const now = dirtyRoles().map((r) => `${r.id} ${store.revisionOf(r.id)}`).join();
    if (now !== seen && now) {
      first ??= Date.now();
      // Without connection the next try is already arranged.
      if (connection !== 'offline') wait(Math.max(0, Math.min(QUIET_MS, first + LONGEST_MS - Date.now())));
    }
    seen = now;
    emit();
  });

  // Whatever is asked to the server, with its failure turned into a state.
  async function online(work) {
    if (!signedIn()) {
      connection = 'signed-out';
      throw problem('signed_out');
    }
    try {
      const answer = await work();
      connection = 'ok';
      retries = 0;
      return answer;
    } catch (error) {
      if (error.code === 'offline') connection = 'offline';
      else if (error.code === 'signed_out') connection = 'signed-out';
      else if (error.code) {
        connection = 'ok'; // it answered, though to refuse
        retries = 0;
      }
      throw error;
    }
  }

  function textOf(error, role) {
    const { code } = error;
    if (isLimit(code)) return limitText(code, data.plan, error.over ?? (role && overBy(code, data.plan, role)));
    return cloudMessage(error);
  }

  // The role of a row read from the cloud, with its images: those of this computer or downloaded.
  async function build(cloud) {
    const own = roleOf(cloud.id)?.images ?? {};
    const images = new Map();
    for (const id of imageIdsOf(cloud.content)) images.set(id, own[id]?.dataUrl ?? (await server.download(cloud.id, id)));
    const role = fromCloud(cloud.content, { ...cloud, images });
    await prepare(role);
    return role;
  }

  async function bring(id) {
    for (let again = false; ; again = true) {
      const cloud = await server.read(id);
      if (!cloud) return null;
      try {
        return { cloud, role: await build(cloud) };
      } catch (error) {
        // It was saved again in between, and an image it no longer uses removed.
        if (error.code !== 'missing_image' || again) throw error;
      }
    }
  }

  // The store gets what the cloud has.
  function take({ cloud, role }) {
    if (openId() === role.id) onLeave('replaced');
    store.fromCloud(role);
    confirmed(cloud, markOf(cloud.content), Object.keys(role.images), false);
  }

  // `own`: it was sent from here, not brought.
  function confirmed({ content, ...row }, mark, images, own = true) {
    data.rows = [...data.rows.filter((r) => r.id !== row.id), row];
    data.sent[row.id] = { mark, revision: row.revision, waiting: [], own };
    there.set(row.id, new Set(images));
    problems.delete(row.id);
    postponed.delete(row.id);
    keep();
  }

  function forget(id) {
    data.rows = data.rows.filter((r) => r.id !== id);
    delete data.sent[id];
    there.delete(id);
    problems.delete(id);
    keep();
  }

  async function sendImages(role, images) {
    const known = there.get(role.id) ?? there.set(role.id, new Set()).get(role.id);
    for (const id of images.keys()) {
      if (known.has(id)) continue;
      const image = await fit(role.images[id], data.plan);
      if (await server.allow(role.id, id, image.dataUrl)) await server.upload(role.id, id, image.dataUrl);
      known.add(id);
    }
  }

  // Sends a role as it is now. Throws { code } when it could not be.
  async function sendOne(id, again = false) {
    const role = roleOf(id);
    if (!role) return;
    const revision = store.revisionOf(id);
    const { characters, scenes, maps, name, cloudRevision = 0 } = role;
    const { text, images } = toCloud(role);
    const mark = markOf(text);
    const sent = (data.sent[id] ??= { waiting: [] });
    if (cloudRevision && sent.mark === mark && sent.revision === cloudRevision) return store.sent(id, { revision, cloudRevision });
    const bytes = new TextEncoder().encode(text).length;
    const over = overBy('limit_role_bytes', data.plan, role, bytes);
    if (over && bytes > (rowOf(id)?.bytes ?? 0)) throw problem('limit_role_bytes', { over });
    try {
      await sendImages(role, images);
      if (!sent.waiting.includes(mark)) sent.waiting.push(mark);
      keep(); // before sending: if the answer is lost, it is known to be ours
      const answer = await server.save(id, text, cloudRevision);
      confirmed({ id, name, bytes, characters: characters.length, scenes: scenes.length, maps: maps.length, ...answer }, mark, images.keys());
      store.sent(id, { revision, cloudRevision: answer.revision });
    } catch (error) {
      if (error.code === 'missing_image' && !again) {
        there.delete(id);
        return sendOne(id, true);
      }
      if (error.code === 'conflict') return conflict(id);
      if (error.code === 'not_found' && cloudRevision) return deletedElsewhere(id);
      throw error;
    }
  }

  const mayAsk = (id) => free(insist) && (insist || !postponed.has(id));

  // The cloud has another version than the one this role comes from.
  async function conflict(id) {
    const found = await server.read(id);
    if (!found) return deletedElsewhere(id);
    const { waiting, own, mark } = data.sent[id];
    if (waiting.includes(markOf(found.content)) || (own && mark === markOf(found.content))) {
      // It is our own save, whose answer was lost or could not be stored here: on from there.
      const { images } = toCloud(roleOf(id));
      confirmed(found, markOf(found.content), imageIdsOf(found.content).filter((image) => images.has(image)));
      store.sent(id, { revision: -1, cloudRevision: found.revision });
      return sendOne(id);
    }
    if (!mayAsk(id)) throw problem('conflict');
    const theirs = await bring(id);
    if (!theirs) return deletedElsewhere(id);
    const answer = await ask('changed', roleOf(id).name);
    if (!answer) {
      postponed.add(id);
      throw problem('conflict');
    }
    if (answer === 'copy') {
      const wasOpen = openId() === id;
      const copy = store.duplicateRole(id);
      take(theirs);
      if (wasOpen) store.setActive(copy.id);
    } else take(theirs);
  }

  function noAccount() {
    gone();
    return problem('signed_out');
  }

  async function deletedElsewhere(id) {
    if (!(await server.usage())) throw noAccount(); // not the role: the account
    if (!mayAsk(id)) throw problem('deleted');
    const answer = await ask('deleted', roleOf(id).name);
    if (!answer) {
      postponed.add(id);
      throw problem('deleted');
    }
    forget(id);
    if (answer === 'delete') return drop(id);
    store.sent(id, { revision: -1, cloudRevision: undefined });
    return sendOne(id);
  }

  // Takes a role away from this computer.
  function drop(id) {
    if (openId() === id) onLeave('deleted');
    store.deleteRole(id);
    forget(id);
  }

  async function sendAll() {
    timers.clearTimeout(timer);
    const images = () => [...there.values()].reduce((n, set) => n + set.size, 0);
    const before = images();
    const tried = new Set();
    let failure = null;
    let passing = false;
    // Asked each time: a copy made on the way is one more.
    for (let next; (next = dirtyRoles().find((r) => !tried.has(r.id))); ) {
      tried.add(next.id);
      const stored = (await autosave?.flush()) ?? 'saved';
      if (stored === 'conflict') {
        problems.set(next.id, { text: 'Otra pestaña ha cambiado tus roles: recarga esta.' });
        continue;
      }
      try {
        await online(() => sendOne(next.id));
        problems.delete(next.id);
      } catch (error) {
        if (NO_CONNECTION.includes(error.code)) {
          failure = error;
          break;
        }
        if (!error.code) console.error(error);
        problems.set(next.id, { text: textOf(error, roleOf(next.id)) });
        passing ||= PASSING.includes(error.code);
      }
      emit();
    }
    await autosave?.flush();
    first = null;
    if (failure?.code === 'offline') wait(RETRY_MS[Math.min(retries++, RETRY_MS.length - 1)]);
    else if (dirtyRoles().some((r) => !tried.has(r.id) || !problems.has(r.id))) wait(QUIET_MS); // changed meanwhile
    else if (passing) wait(RETRY_MS.at(-1));
    if (!failure && images() < before) await tidy();
    emit();
  }

  const tidy = () => server.clean().catch(() => {}); // the next one will

  // `asked`: by the person, who may be asked something back.
  function sendNow({ asked = false } = {}) {
    if (stopped || !dirtyRoles().length) return queue;
    return exclusive(async () => {
      insist = asked;
      try {
        await sendAll();
      } finally {
        insist = false;
      }
    });
  }

  // Looks at the cloud: what is newer, what was deleted, the plan. And sends what was waiting.
  const refresh = () =>
    exclusive(async () => {
      if (stopped) return;
      try {
        await online(async () => {
          const usage = await server.usage();
          // Without its account the server answers an empty list: that is not having deleted the roles.
          if (!usage) throw noAccount();
          data.rows = await server.list();
          Object.assign(data, { plan: usage.plan, used: usage.bytes });
          keep();
        });
        for (const role of [...store.getState().roles]) {
          if (!role.cloudRevision || store.isDirty(role.id)) continue;
          const row = rowOf(role.id);
          const open = openId() === role.id;
          if (row && row.revision <= role.cloudRevision) continue;
          if (open && !free()) continue;
          if (!row) {
            drop(role.id);
            if (open) tell(`«${role.name}» se ha eliminado en otro ordenador.`);
          } else if (open) {
            const theirs = await online(() => bring(role.id));
            if (!theirs || store.isDirty(role.id) || !free()) continue;
            take(theirs);
            tell(`«${role.name}» ha cambiado en otro ordenador. Ya estás viendo la última versión.`);
          }
        }
      } catch (error) {
        if (!NO_CONNECTION.includes(error.code)) console.error(error);
      }
      if (connection === 'ok' && !cleaned) {
        cleaned = true;
        await tidy();
      }
      await sendAll();
    });

  // Leaves a role on this computer, in its last version: { ok } or { ok: false, message }.
  async function open(id) {
    const own = roleOf(id);
    const row = rowOf(id);
    if (own && (!row || row.revision <= (own.cloudRevision ?? 0))) return { ok: true };
    if (own && store.isDirty(id)) {
      await sendNow({ asked: true });
      return { ok: Boolean(roleOf(id)), message: '' };
    }
    return exclusive(async () => {
      try {
        const found = await online(() => bring(id));
        if (found) {
          take(found);
          await autosave?.flush();
          return { ok: true };
        }
        if (own) drop(id);
        else forget(id);
        return { ok: false, message: 'Ese rol ya no está en tu cuenta: se eliminó en otro ordenador.' };
      } catch (error) {
        if (!error.code) console.error(error);
        if (own && NO_CONNECTION.includes(error.code)) return { ok: true }; // the last one seen here
        return { ok: false, message: textOf(error) };
      } finally {
        emit();
      }
    });
  }

  // Deletes a role from the cloud and from here.
  function remove(id) {
    return exclusive(async () => {
      const neverSent = !rowOf(id) && !roleOf(id)?.cloudRevision && !data.sent[id]?.waiting.length;
      try {
        if (!neverSent) await online(() => server.remove(id));
      } catch (error) {
        if (error.code !== 'not_found') {
          emit();
          return { ok: false, message: error.code === 'offline' ? 'Para eliminar un rol de tu cuenta hace falta conexión.' : textOf(error) };
        }
      }
      drop(id);
      await autosave?.flush();
      emit();
      return { ok: true };
    });
  }

  // Deletes the account. Afterwards nothing is sent: the page is about to be left.
  function removeAccount() {
    return exclusive(async () => {
      try {
        await online(() => server.removeAccount());
      } catch (error) {
        emit();
        return { ok: false, message: error.code === 'offline' ? 'Para eliminar la cuenta hace falta conexión. Inténtalo otra vez.' : textOf(error) };
      }
      stop();
      return { ok: true };
    });
  }

  function stop() {
    stopped = true;
    timers.clearTimeout(timer);
    unsubscribe();
  }

  // { kind, message } of a role, or of all of them.
  function state(id) {
    const dirty = id ? store.isDirty(id) : store.isDirty();
    if (connection === 'signed-out') return { kind: 'signed-out', message: dirty ? 'Sesión cerrada, con cambios sin enviar: inicia sesión otra vez' : 'Sesión cerrada' };
    if (!dirty) return connection === 'offline' ? { kind: 'offline', message: 'Sin conexión' } : { kind: 'saved', message: 'Guardado' };
    const refused = id ? problems.get(id) : [...problems].find(([key]) => store.isDirty(key))?.[1];
    if (connection === 'offline') return { kind: 'offline', message: 'Sin conexión: guardado en este equipo' };
    if (refused) return { kind: 'refused', message: refused.text };
    return { kind: 'saving', message: 'Guardando…' };
  }

  // What "Mis roles" shows: the roles of this computer and those only in the cloud.
  function cards() {
    const here = store.getState().roles.map((role) => {
      const row = rowOf(role.id);
      const newer = row && !store.isDirty(role.id) && row.revision > (role.cloudRevision ?? 0);
      if (newer) return { ...row, here: true, state: null };
      const { id, name, characters, maps, scenes, modifiedAt } = role;
      return { id, name, characters: characters.length, maps: maps.length, scenes: scenes.length, modifiedAt, here: true, state: store.isDirty(id) ? state(id) : null };
    });
    const ids = new Set(here.map((c) => c.id));
    return [...here, ...data.rows.filter((r) => !ids.has(r.id)).map((row) => ({ ...row, here: false, state: null }))];
  }

  return {
    state,
    cards,
    sendNow,
    refresh,
    open,
    remove,
    removeAccount,
    // { plan, used } of the account; plan is null until the server has answered once.
    account: () => ({ plan: data.plan, used: data.used }),
    pending: () => dirtyRoles().map((r) => r.name),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    stop,
  };
}
