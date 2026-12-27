// Checks of the server from outside, as anybody with the public key could call it: what each account can reach
// and every limit. Needs the Supabase of this computer: `npm run server`, then `npm run test:server`.

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { localServer, newAccount, sql, visitor } from './server.js';

const MB = 1024 * 1024;
const server = localServer();
if (!server) {
  console.error('The local server is not running: npm run server');
  process.exit(1);
}

const list = (n, make = () => ({})) => Array.from({ length: n }, (_, i) => make(i));
const content = ({ name = 'Rol', characters = 1, scenes = 1, maps = 0, images, extra } = {}) =>
  JSON.stringify({ formato: 'matriz-relaciones', version: 8, nombre: name, personajes: list(characters), escenas: list(scenes), mapas: list(maps), ...(images && { imagenes: images.map((id) => ({ id, ancho: 1, alto: 1, bytes: 100 })) }), ...(extra && { extra }) });
// A role whose text takes exactly `bytes`.
const sized = (bytes) => {
  const base = content({ extra: 'x' }).length - 1;
  return content({ extra: 'x'.repeat(bytes - base) });
};
const save = (who, id, text, revision = 0) => who.client.rpc('save_role', { p_id: id, p_content: text, p_revision: revision });
const png = (bytes) => new Blob([Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(bytes - 8, 1)])], { type: 'image/png' });
const allow = (who, role, id, bytes) => who.client.rpc('allow_image', { p_role: role, p_id: id, p_bytes: bytes });
const upload = (who, path, file, options) => who.client.storage.from('images').upload(path, file, { contentType: 'image/png', ...options });

function expect(condition, message) {
  if (!condition) throw new Error(message);
}
const ok = (result, what) => {
  expect(!result.error, `${what}: ${result.error?.message}`);
  return result.data;
};
const refused = (result, code, what = '') => expect(result.error?.message === code, `${what} expected ${code}, got ${result.error?.message ?? 'accepted'}`);
const denied = (result, what) => expect(result.error || result.data === null || result.data.length === 0, `${what}: accepted`);
async function withRole(text = content()) {
  const a = await newAccount(server);
  const id = randomUUID();
  ok(await save(a, id, text), 'first save');
  return { a, id };
}

const checks = {
  'a role is saved, read and its card data come from the content': async () => {
    const { a, id } = await withRole(content({ name: 'Campaña ñ', characters: 3, scenes: 2, maps: 1 }));
    const [row] = ok(await a.client.from('roles').select('*'), 'read');
    expect(row.id === id && row.name === 'Campaña ñ' && [row.characters, row.scenes, row.maps, row.revision].join() === '3,2,1,1', JSON.stringify(row));
    expect(row.bytes === Buffer.byteLength(row.content), 'bytes');
    const usage = ok(await a.client.rpc('my_usage'), 'usage');
    expect(usage.plan.id === 'free' && usage.roles === 1 && usage.bytes === row.bytes, JSON.stringify(usage));
  },
  'nobody without an account reaches anything': async () => {
    const { a, id } = await withRole();
    const nobody = { client: visitor(server) };
    for (const table of ['plans', 'accounts', 'roles', 'images', 'settings']) denied(await nobody.client.from(table).select('*'), table);
    expect((await save(nobody, id, content())).error, 'save');
    expect((await nobody.client.rpc('delete_role', { p_id: id })).error, 'delete');
    expect((await allow(nobody, id, 'x', 10)).error, 'allow');
    expect((await nobody.client.rpc('my_usage')).error, 'usage');
    expect((await upload(nobody, `${a.id}/${id}/x`, png(100))).error, 'upload');
    expect(ok(await nobody.client.rpc('registration_open'), 'open') === true, 'registration');
  },
  'an account does not reach the other one': async () => {
    const { a, id } = await withRole(content({ name: 'Secreto' }));
    ok(await allow(a, id, 'fondo', 100), 'allow');
    const path = `${a.id}/${id}/fondo`;
    ok(await upload(a, path, png(100)), 'upload');
    const b = await newAccount(server);
    for (const table of ['roles', 'images']) denied(await b.client.from(table).select('*'), table);
    expect(ok(await b.client.from('accounts').select('*'), 'accounts').length === 1, 'accounts');
    denied(await b.client.from('settings').select('*'), 'settings');
    // The same id in another account is another role: a copy of the guest's can go to two accounts.
    ok(await save(b, id, content({ name: 'Mío' })), 'same id');
    ok(await b.client.rpc('delete_role', { p_id: id }), 'delete own');
    refused(await b.client.rpc('delete_role', { p_id: id }), 'not_found');
    const files = b.client.storage.from('images');
    expect((await files.download(path)).error, 'download');
    denied(await files.list(`${a.id}/${id}`), 'list');
    denied(await files.remove([path]), 'remove');
    expect((await upload(b, `${a.id}/${id}/otra`, png(100))).error, 'upload');
    expect((await upload(b, path, png(100), { upsert: true })).error, 'replace');
    expect((await files.createSignedUrl(path, 60)).error, 'signed address');
    const mine = ok(await a.client.from('roles').select('name,revision'), 'read');
    expect(mine.length === 1 && mine[0].name === 'Secreto' && mine[0].revision === 1, 'changed');
    ok(await a.client.storage.from('images').download(path), 'own image');
  },
  'the tables cannot be written directly': async () => {
    const { a, id } = await withRole();
    const rows = {
      roles: { owner: a.id, id: randomUUID(), name: 'x', characters: 1, maps: 0, scenes: 1, bytes: 1, revision: 1, content: '{}' },
      images: { owner: a.id, role_id: id, id: 'x', bytes: 1 },
      accounts: { user_id: a.id, plan_id: 'free' },
      plans: { id: 'mine', name: 'x' },
      settings: { max_accounts: 9999 },
    };
    for (const [table, row] of Object.entries(rows)) {
      expect((await a.client.from(table).insert(row)).error, `insert ${table}`);
      expect((await a.client.from(table).upsert(row)).error, `upsert ${table}`);
      const [column] = Object.keys(row);
      expect((await a.client.from(table).update(row).not(column, 'is', null)).error, `update ${table}`);
      expect((await a.client.from(table).delete().not(column, 'is', null)).error, `delete ${table}`);
    }
  },
  'only the functions of the app can be called': async () => {
    const names = sql(`select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')`);
    expect(names === 'allow_image,delete_account,delete_my_roles,delete_role,image_allowed,image_unused,my_usage,registration_open,save_role,unused_files', names);
    const open = sql(`select string_agg(p.proname, ',') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`);
    expect(open === 'registration_open', open);
    expect(sql(`select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`) === '0', 'a table is open');
  },
  'characters, scenes, maps and size: the limit passes and one more does not': async () => {
    const a = await newAccount(server);
    const id = randomUUID();
    ok(await save(a, id, content({ characters: 150, scenes: 60, maps: 8 })), 'at the limit');
    refused(await save(a, id, content({ characters: 151 }), 1), 'limit_characters');
    refused(await save(a, id, content({ scenes: 61 }), 1), 'limit_scenes');
    refused(await save(a, id, content({ maps: 9 }), 1), 'limit_maps');
    refused(await save(a, id, sized(3 * MB + 1), 1), 'limit_role_bytes');
    ok(await save(a, id, sized(3 * MB), 1), '3 MB');
  },
  'ten roles, also with ten saves at once': async () => {
    const a = await newAccount(server);
    for (let i = 0; i < 9; i++) ok(await save(a, randomUUID(), content()), `role ${i}`);
    const ids = list(10, () => randomUUID());
    const results = await Promise.all(ids.map((id) => save(a, id, content())));
    expect(results.filter((r) => !r.error).length === 1, 'more than one passed');
    results.filter((r) => r.error).forEach((r) => refused(r, 'limit_roles'));
    ok(await save(a, ids[results.findIndex((r) => !r.error)], content({ characters: 2 }), 1), 'changing one with ten');
  },
  'over the limits only what adds is refused': async () => {
    const { a, id } = await withRole(content({ name: 'Un rol', characters: 100, maps: 5 }));
    sql(`insert into public.plans select 'tiny-${a.id}', 'Tiny', 1, 50, 60, 2, 400, 100, 500, 500 on conflict do nothing;
      update public.accounts set plan_id = 'tiny-${a.id}' where user_id = '${a.id}'`);
    refused(await save(a, id, content({ name: 'R', characters: 101, maps: 5 }), 1), 'limit_characters');
    ok(await save(a, id, content({ name: 'Un rol', characters: 99, maps: 5 }), 1), 'smaller');
    ok(await save(a, id, content({ characters: 99, maps: 5, name: 'Un ros' }), 2), 'same size');
    refused(await save(a, id, content({ characters: 99, maps: 5, name: 'Un nombre largo' }), 3), 'limit_role_bytes');
    refused(await save(a, randomUUID(), content()), 'limit_roles');
    ok(await a.client.rpc('delete_role', { p_id: id }), 'delete');
  },
  'a save from an old revision changes nothing': async () => {
    const { a, id } = await withRole();
    expect(ok(await save(a, id, content({ name: 'Dos' }), 1), 'second').revision === 2, 'revision');
    refused(await save(a, id, content({ name: 'Vieja' }), 1), 'conflict');
    refused(await save(a, id, content({ name: 'Nueva' }), 0), 'conflict');
    refused(await save(a, randomUUID(), content(), 4), 'not_found', 'deleted elsewhere:');
    const both = await Promise.all([save(a, id, content({ name: 'A' }), 2), save(a, id, content({ name: 'B' }), 2)]);
    expect(both.filter((r) => !r.error).length === 1, 'two saves from the same revision');
  },
  'what is not a role is refused': async () => {
    const a = await newAccount(server);
    const bad = ['', 'x', '1', 'null', '[]', '{}', content().replace('matriz-relaciones', 'otra'), content().replace('"version":8', '"version":"8"'),
      content().replace('"nombre":"Rol"', '"nombre":5'), content().replace('"nombre":"Rol"', '"nombre":" "'), content({ scenes: 0 }), content().replace('[{}]', '{}'),
      content().replace('"mapas":[]', '"mapas":7'), '['.repeat(20000)];
    for (const text of bad) refused(await save(a, randomUUID(), text), 'bad_role', text.slice(0, 60));
    refused(await save(a, randomUUID(), content(), -1), 'bad_role');
    refused(await save(a, randomUUID(), content(), null), 'bad_role');
  },
  'images: only with permission, of the size and type said, never replaced': async () => {
    const { a, id } = await withRole();
    const path = (name) => `${a.id}/${id}/${name}`;
    expect((await upload(a, path('sin'), png(100))).error, 'without permission');
    ok(await allow(a, id, 'uno', 100), 'allow');
    expect((await upload(a, `${a.id}/uno`, png(100))).error, 'another folder');
    expect((await upload(a, `${path('uno')}/x`, png(100))).error, 'below it');
    expect((await upload(a, path('uno'), new Blob(['<script>'], { type: 'text/html' }), { contentType: 'text/html' })).error, 'another type');
    expect((await upload(a, path('uno'), png(2 * MB + 1))).error, 'over 2 MB');
    ok(await upload(a, path('uno'), png(100)), 'upload');
    expect((await upload(a, path('uno'), png(90))).error, 'twice');
    expect((await upload(a, path('uno'), png(90), { upsert: true })).error, 'replaced');
    expect((await a.client.storage.from('images').move(path('uno'), path('dos'))).error, 'moved');
    expect((await a.client.storage.from('images').copy(path('uno'), path('dos'))).error, 'copied');
    refused(await allow(a, id, 'grande', 2 * MB + 1), 'limit_image_bytes');
    for (const size of [0, -5, null]) refused(await allow(a, id, 'mal', size), 'bad_image');
    for (const name of ['', '../x', 'a/b', 'x'.repeat(65), null]) refused(await allow(a, id, name, 100), 'bad_image');
    expect(ok(await allow(a, id, 'uno', 100), 'asking again') === false, 'it asks for one already there');
    expect(ok(await allow(a, id, 'foto', 100), 'WebP') === true, 'it does not ask for a new one');
    ok(await upload(a, path('foto'), new Blob(['RIFF'], { type: 'image/webp' }), { contentType: 'image/webp' }), 'WebP');
    ok(await allow(a, id, 'gif', 100), 'allow');
    expect((await upload(a, path('gif'), new Blob(['GIF89a'], { type: 'image/gif' }), { contentType: 'image/gif' })).error, 'GIF');
    ok(await upload(a, path('dos'), png(2 * MB)).then(async (r) => (r.error ? (ok(await allow(a, id, 'dos', 2 * MB), 'allow'), upload(a, path('dos'), png(2 * MB))) : r)), '2 MB');
  },
  'the space of the account counts the real size of the images': async () => {
    const { a, id } = await withRole();
    const path = (name) => `${a.id}/${id}/${name}`;
    const usage = async () => ok(await a.client.rpc('my_usage'), 'usage').bytes;
    const start = await usage();
    ok(await allow(a, id, 'falsa', 1), 'allow');
    ok(await upload(a, path('falsa'), png(MB)), 'a false size');
    expect((await usage()) === start + MB, `counted ${(await usage()) - start}`);
    for (let i = 0; i < 11; i++) {
      ok(await allow(a, id, `i${i}`, 2 * MB), `allow ${i}`);
      ok(await upload(a, path(`i${i}`), png(2 * MB)), `upload ${i}`);
    }
    refused(await allow(a, id, 'mas', 2 * MB), 'limit_account_bytes', 'images:');
    refused(await save(a, randomUUID(), sized(3 * MB)), 'limit_account_bytes', 'role:');
    ok(await allow(a, id, 'cabe', MB), 'what fits');
    // Deleting the role does not hide files that were left behind.
    const paths = ok(await a.client.rpc('delete_role', { p_id: id }), 'delete');
    expect(paths.length === 12 && (await usage()) >= 23 * MB, `left ${paths.length}`);
    ok(await a.client.storage.from('images').remove(paths), 'remove');
    expect((await usage()) === 0, `after removing: ${await usage()}`);
  },
  'images go before the role that names them, and a role cannot name one that is not there': async () => {
    const a = await newAccount(server);
    const id = randomUUID();
    refused(await save(a, id, content({ images: ['mapa'] })), 'missing_image');
    ok(await allow(a, id, 'mapa', 100), 'allow, without role');
    refused(await save(a, id, content({ images: ['mapa'] })), 'missing_image', 'not uploaded yet:');
    ok(await upload(a, `${a.id}/${id}/mapa`, png(100)), 'upload');
    ok(await save(a, id, content({ images: ['mapa'] })), 'save');
    const b = await newAccount(server);
    refused(await save(b, id, content({ images: ['mapa'] })), 'missing_image', 'of another account:');
  },
  'only files that nothing uses are given to remove, and only those can be removed': async () => {
    const a = await newAccount(server);
    const b = await newAccount(server);
    const id = randomUUID();
    const path = (name) => `${a.id}/${id}/${name}`;
    const unused = async (who = a) => ok(await who.client.rpc('unused_files'), 'unused').map((x) => x.split('/')[2]).sort().join();
    const remove = (...names) => a.client.storage.from('images').remove(names.map(path));
    const old = () => sql(`update public.images set created_at = now() - interval '2 hours' where owner = '${a.id}'`);
    for (const name of ['usada', 'vieja']) {
      ok(await allow(a, id, name, 100), 'allow');
      ok(await upload(a, path(name), png(100)), 'upload');
    }
    expect((await unused()) === '', 'being uploaded, before the role');
    ok(await save(a, id, content({ images: ['usada', 'vieja'] })), 'save');
    old();
    expect((await unused()) === '', 'in use');
    denied(await remove('usada'), 'removing one in use');
    ok(await save(a, id, content({ images: ['usada'] }), 1), 'one less');
    ok(await allow(a, id, 'nueva', 100), 'allow');
    ok(await upload(a, path('nueva'), png(100)), 'upload');
    expect((await unused()) === 'vieja', await unused());
    expect((await unused(b)) === '', 'those of another account');
    denied(await b.client.storage.from('images').remove([path('vieja')]), 'removed by another account');
    expect(ok(await remove('vieja', 'usada', 'nueva'), 'remove').length === 1, 'it removed more');
    // Back with undo: it is asked for again.
    refused(await save(a, id, content({ images: ['usada', 'vieja'] }), 2), 'missing_image');
    expect(ok(await allow(a, id, 'vieja', 100), 'allow') === true, 'it says it is there');
    const paths = ok(await a.client.rpc('delete_role', { p_id: id }), 'delete');
    expect(paths.length === 2 && (await unused()) === 'nueva,usada', 'of a deleted role, at once');
    ok(await a.client.storage.from('images').remove(paths), 'remove');
    expect((await unused()) === '' && ok(await a.client.rpc('my_usage'), 'usage').bytes === 0, 'something was left');
  },
  'an address to upload later, which would skip the rules, is not given': async () => {
    const { a, id } = await withRole();
    ok(await allow(a, id, 'luego', 1), 'allow');
    expect((await a.client.storage.from('images').createSignedUploadUrl(`${a.id}/${id}/luego`)).error, 'given');
  },
  'the text of the roles has its own total, and the name a maximum': async () => {
    const a = await newAccount(server);
    for (let i = 0; i < 3; i++) ok(await save(a, randomUUID(), sized(3 * MB)), `role ${i}`);
    refused(await save(a, randomUUID(), sized(MB + 1)), 'limit_text_bytes');
    const id = randomUUID();
    ok(await save(a, id, sized(MB)), 'up to 10 MB');
    ok(await save(a, id, sized(MB - 1), 1), 'smaller');
    ok(await save(a, id, content({ name: 'ñ'.repeat(200) }), 2), 'a name of 200');
    refused(await save(a, id, content({ name: 'x'.repeat(201) }), 3), 'limit_name');
  },
  'permissions waiting have a bound and expire': async () => {
    const { a, id } = await withRole();
    const results = await Promise.all(list(14, (i) => allow(a, id, `w${i}`, 1)));
    expect(results.filter((r) => !r.error).length === 10, `${results.filter((r) => !r.error).length} waiting`);
    refused(results.find((r) => r.error), 'too_many_images');
    sql(`update public.images set created_at = now() - interval '2 hours' where owner = '${a.id}'`);
    expect((await upload(a, `${a.id}/${id}/w0`, png(10))).error, 'an expired permission');
    ok(await allow(a, id, 'nueva', 1), 'after they expire');
  },
  'signing up again does not tell that the email has an account': async () => {
    const { email } = await newAccount(server);
    const answers = [];
    for (const who of [email, `nuevo-${randomUUID()}@example.test`]) {
      const { data, error } = await visitor(server).auth.signUp({ email: who, password: 'una-clave-larga' });
      answers.push(JSON.stringify([error?.code, data.session, Boolean(data.user)]));
    }
    expect(answers[0] === answers[1], answers.join(' / '));
  },
  'an account deletes itself: first its roles and files, then the user': async () => {
    const [{ a, id }, other] = [await withRole(), await withRole()];
    ok(await allow(a, id, 'fondo', 100), 'allow');
    ok(await upload(a, `${a.id}/${id}/fondo`, png(100)), 'upload');
    ok(await save(a, id, content({ images: ['fondo'] }), 1), 'save with image');
    ok(await allow(a, id, 'espera', 100), 'a permission waiting');
    denied(await visitor(server).rpc('delete_my_roles'), 'roles, without an account');
    denied(await visitor(server).rpc('delete_account'), 'account, without an account');
    refused(await a.client.rpc('delete_account'), 'files_left');
    expect(ok(await a.client.from('roles').select('id'), 'roles').length === 1, 'the refusal deleted something');
    const paths = ok(await a.client.rpc('delete_my_roles'), 'roles');
    expect(paths.join() === `${a.id}/${id}/fondo`, paths.join());
    expect((await upload(a, `${a.id}/${id}/espera`, png(100))).error, 'an old permission still serves');
    refused(await a.client.rpc('delete_account'), 'files_left');
    ok(await a.client.storage.from('images').remove(paths), 'remove');
    expect(ok(await a.client.rpc('delete_my_roles'), 'again').length === 0, 'files left');
    ok(await a.client.rpc('delete_account'), 'account');
    expect(sql(`select (select count(*) from auth.users where id = '${a.id}') + (select count(*) from public.accounts where user_id = '${a.id}')
      + (select count(*) from public.roles where owner = '${a.id}') + (select count(*) from public.images where owner = '${a.id}')
      + (select count(*) from storage.objects where name like '${a.id}/%')`) === '0', 'something was left');
    refused(await save(a, randomUUID(), content()), 'not_found', 'its old session, save:');
    refused(await allow(a, randomUUID(), 'x', 10), 'not_found', 'its old session, image:');
    expect((await visitor(server).auth.signInWithPassword({ email: a.email, password: 'una-clave-larga' })).error, 'it still logs in');
    expect(ok(await other.a.client.from('roles').select('id'), 'the other').length === 1, 'it touched the other account');
  },
  'deleting the account deletes what is its own': async () => {
    const { a } = await withRole();
    const admin = createClient(server.url, server.secret, { auth: { persistSession: false } });
    ok(await admin.auth.admin.deleteUser(a.id), 'delete');
    expect(sql(`select (select count(*) from public.accounts where user_id = '${a.id}') + (select count(*) from public.roles where owner = '${a.id}')`) === '0', 'something was left');
    expect((await save(a, randomUUID(), content())).error, 'its old session still saves');
  },
};

// A second service of accounts beside the usual one, on the same data, with the check against robots on. The
// secret is the public one of Cloudflare for tests: it takes only their pass for tests. Needs Internet. It also
// asks for the present password to change it, which the tool of this computer cannot turn on.
async function withRobotCheck(work) {
  const usual = 'supabase_auth_mapa-final-web';
  const name = `${usual}-check`;
  const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const { Config, NetworkSettings } = JSON.parse(docker('inspect', usual))[0];
  const env = [...Config.Env, 'GOTRUE_SECURITY_CAPTCHA_ENABLED=true', 'GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD=true', 'GOTRUE_SECURITY_CAPTCHA_PROVIDER=turnstile', 'GOTRUE_SECURITY_CAPTCHA_SECRET=1x0000000000000000000000000000000AA'];
  docker('run', '-d', '--rm', '--name', name, '--network', Object.keys(NetworkSettings.Networks)[0], '-p', '127.0.0.1:55329:9999', ...env.flatMap((e) => ['-e', e]), Config.Image);
  const url = 'http://127.0.0.1:55329';
  try {
    for (let i = 0; i < 50 && !(await fetch(`${url}/health`).catch(() => null))?.ok; i++) await new Promise((r) => setTimeout(r, 200));
    await work(async (path, body, pass, { method = 'POST', token } = {}) => {
      const answer = await fetch(url + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify({ ...body, gotrue_meta_security: { captcha_token: pass } }),
      });
      return { status: answer.status, ...(await answer.json()) };
    });
  } finally {
    docker('stop', '-t', '1', name);
  }
}

// Alone at the end: it closes the registration for everybody.
const last = {
  'with the check against robots, nobody logs in, registers nor recovers without a pass': async () => {
    const { email } = await newAccount(server);
    const password = 'una-clave-larga';
    await withRobotCheck(async (post) => {
      const asked = [
        ['/token?grant_type=password', { email, password }],
        ['/signup', { email: `robot-${Date.now()}@example.test`, password }],
        ['/recover', { email }],
      ];
      for (const [path, body] of asked) {
        const without = await post(path, body);
        expect(without.error_code === 'captcha_failed', `${path} without a pass: ${JSON.stringify(without)}`);
        const answer = await post(path, body, 'XXXX.DUMMY.TOKEN.XXXX');
        expect(answer.status === 200, `${path} with it: ${JSON.stringify(answer)}`);
      }
      // Somebody with an open session, but without the password, does not keep the account.
      const enter = async (with_ = password) => post('/token?grant_type=password', { email, password: with_ }, 'XXXX.DUMMY.TOKEN.XXXX');
      const [mine, other] = [await enter(), await enter()];
      const change = (body) => post('/user', body, undefined, { method: 'PUT', token: mine.access_token });
      for (const body of [{ password: 'otra-clave-1' }, { password: 'otra-clave-1', current_password: 'no-es' }]) {
        const answer = await change(body);
        expect(answer.status >= 400, `changed with ${JSON.stringify(body)}`);
      }
      const changed = await change({ password: 'otra-clave-1', current_password: password });
      expect(changed.status === 200, `with the present one: ${JSON.stringify(changed)}`);
      const renew = (s) => post('/token?grant_type=refresh_token', { refresh_token: s.refresh_token });
      expect((await renew(mine)).status === 200, 'this computer is out too');
      expect((await renew(other)).status >= 400, 'the other computer is still in');
      expect((await enter()).status >= 400 && (await enter('otra-clave-1')).status === 200, 'the password is not the new one');
    });
  },
  'the registration closes when the accounts are full': async () => {
    const before = sql('select max_accounts from public.settings');
    expect(before === '200', `it was ${before}`);
    try {
      sql('update public.settings set max_accounts = (select count(*) from public.accounts) + 1');
      const email = `sin-confirmar-${Date.now()}@example.test`;
      ok(await visitor(server).auth.signUp({ email, password: 'una-clave-larga' }), 'the last place');
      expect((await newAccount(server).catch((e) => e)) instanceof Error, 'one more entered');
      expect(ok(await visitor(server).rpc('registration_open'), 'open') === false, 'it says open');
      // Who does not confirm the email loses the place after a day.
      sql(`update auth.users set created_at = now() - interval '25 hours' where email = '${email}'`);
      expect(ok(await visitor(server).rpc('registration_open'), 'open') === true, 'the place is not free');
      await newAccount(server);
      expect(sql(`select count(*) from auth.users where email = '${email}'`) === '0', 'it is still there');
    } finally {
      sql(`update public.settings set max_accounts = ${before}`);
    }
  },
  'a full server refuses what adds, and the rest goes on': async () => {
    const { a, id } = await withRole(content({ name: 'Un nombre' }));
    const before = sql("select max_text_bytes || ',' || max_file_bytes from public.settings");
    expect(before === `${300 * MB},${900 * MB}`, before);
    try {
      sql('update public.settings set max_text_bytes = 0, max_file_bytes = 0');
      refused(await save(a, randomUUID(), content()), 'server_full');
      refused(await allow(a, id, 'x', 10), 'server_full');
      ok(await save(a, id, content({ name: 'Corto' }), 1), 'smaller');
    } finally {
      sql(`update public.settings set (max_text_bytes, max_file_bytes) = (${before})`);
    }
  },
  'signing up does not make the others wait': async () => {
    expect(!sql("select prosrc from pg_proc where proname = 'create_account'").includes('lock'), 'it takes a lock');
  },
};

let failed = 0;
async function run([name, check]) {
  try {
    await check();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${name}: ${error.message}`);
  }
}
const started = Date.now();
await Promise.all(Object.entries(checks).map(run));
for (const check of Object.entries(last)) await run(check);
sql(`delete from auth.users where email like '%@example.test'; delete from public.plans where id like 'tiny-%'`);
const total = Object.keys(checks).length + Object.keys(last).length;
console.log(`${total - failed}/${total} checks passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
