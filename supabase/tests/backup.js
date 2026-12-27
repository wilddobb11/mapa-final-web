// Checks that a backup can be put back: accounts with roles and images, saved, emptied and restored on the
// Supabase of this computer. `npm run test:backup`, with `npm run server`. It empties that server, so with any
// account that is not of the tests it does not start.

import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { PASSWORD, localServer, newAccount, sql, visitor } from './server.js';

const server = localServer();
if (!server) throw new Error('The local server is not running: npm run server');
if (sql("select count(*) from auth.users where email not like '%@example.test'") !== '0') throw new Error('The local server has accounts that are not of the tests.');

function expect(condition, message) {
  if (!condition) throw new Error(message);
}
const ok = ({ data, error }, what) => {
  expect(!error, `${what}: ${error?.message}`);
  return data;
};
const folder = mkdtempSync(join(tmpdir(), 'friends-backup-'));
const run = (...args) => execFileSync('node', ['tools/backup.js', ...args], { encoding: 'utf8', env: { ...process.env, BACKUP_FOLDER: folder }, stdio: ['ignore', 'pipe', 'pipe'] });
const refusal = (...args) => {
  try {
    run(...args);
  } catch (error) {
    return error.stderr;
  }
  throw new Error('it was accepted');
};
const files = createClient(server.url, server.secret, { auth: { persistSession: false } }).storage.from('images');
async function empty() {
  const names = sql("select name from storage.objects where bucket_id = 'images'").split('\n').filter(Boolean);
  if (names.length) ok(await files.remove(names), 'emptying');
  sql('delete from auth.users');
}

try {
  await empty();
  const image = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(5000, 7)]);
  const people = [await newAccount(server), await newAccount(server)];
  for (const [i, p] of people.entries()) {
    p.role = randomUUID();
    const text = (images) => JSON.stringify({ formato: 'matriz-relaciones', version: 8, nombre: `Campaña ñ ${i} \\ "x"\t💫`, personajes: [{}], escenas: [{}], mapas: [], imagenes: images });
    ok(await p.client.rpc('save_role', { p_id: p.role, p_content: text([]), p_revision: 0 }), 'save');
    ok(await p.client.rpc('allow_image', { p_role: p.role, p_id: 'fondo', p_bytes: image.length }), 'allow');
    ok(await p.client.storage.from('images').upload(`${p.id}/${p.role}/fondo`, new Blob([image], { type: 'image/png' }), { contentType: 'image/png' }), 'upload');
    ok(await p.client.rpc('save_role', { p_id: p.role, p_content: text([{ id: 'fondo', ancho: 1, alto: 1, bytes: image.length }]), p_revision: 1 }), 'save with image');
    [p.before] = ok(await p.client.from('roles').select('*'), 'read');
  }
  sql("update public.plans set max_roles = 11 where id = 'free'"); // changed by hand: it comes back too

  const old = join(folder, '2020-01-01_00-00-00 local');
  mkdirSync(old);
  mkdirSync(join(folder, 'other things'));
  run();
  expect(readdirSync(folder).length === 2 && readdirSync(folder).includes('other things'), `old backups: ${readdirSync(folder)}`);
  const made = join(folder, readdirSync(folder).find((f) => f.endsWith(' local')));

  expect(refusal('restore', made).includes('not empty'), 'it writes over what there is');
  expect(refusal('restore', made, 'another-project').includes('another-project'), 'it takes any project');
  await empty();
  sql("update public.plans set max_roles = 10 where id = 'free'");
  run('restore', made);

  expect(sql("select max_roles from public.plans where id = 'free'") === '11', 'the plans are not back');
  for (const p of people) {
    const again = visitor(server);
    ok(await again.auth.signInWithPassword({ email: p.email, password: PASSWORD }), 'logging in');
    expect(JSON.stringify(ok(await again.from('roles').select('*'), 'read')) === JSON.stringify([p.before]), 'the role differs');
    const file = ok(await again.storage.from('images').download(`${p.id}/${p.role}/fondo`), 'image');
    expect(file.type === 'image/png' && Buffer.from(await file.arrayBuffer()).equals(image), 'the image differs');
    ok(await again.rpc('save_role', { p_id: p.role, p_content: p.before.content, p_revision: 2 }), 'saving afterwards');
  }
  ok(await newAccount(server).then(({ client }) => client.rpc('my_usage')), 'a new account afterwards');
  console.log('ok   a backup put back on an empty server gives the same accounts, roles and images');
} finally {
  sql("update public.plans set max_roles = 10 where id = 'free'");
  await empty();
  rmSync(folder, { recursive: true, force: true });
}
